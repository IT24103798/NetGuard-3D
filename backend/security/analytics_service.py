"""Read-only UTC cohorts shared by dashboard and CSV projections."""
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import AwareDatetime
import integration
from . import schemas as s, repository, incident_service

router=APIRouter()
PERIODS={"24h":1,"7d":7,"30d":30,"90d":90}


def stamp(dt):
    return dt.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%fZ")


class Scope:
    def __init__(self,source:s.Source="simulation",
                 period:Literal["24h","7d","30d","90d","custom"]="24h",
                 start:AwareDatetime|None=None,end:AwareDatetime|None=None,
                 device_id:s.Identifier|None=None,category:str|None=Query(None,min_length=1,max_length=64),
                 faculty:Literal["Computing","Engineering","Core","Server Room","Unassigned"]|None=None,
                 severity:s.Severity|None=None,status:incident_service.Status|None=None):
        if period=="custom":
            if not start or not end:
                raise HTTPException(422,"Choose both UTC boundaries")
        elif start:
            raise HTTPException(422,"Start requires custom period")
        else:
            end=end or datetime.now(timezone.utc)
            if end.year<2:
                raise HTTPException(422,"Invalid end")
            start=end-timedelta(days=PERIODS[period])
        if not timedelta(0)<end-start<=timedelta(days=366):
            raise HTTPException(422,"Choose a positive range up to 366 days")
        self.filters=dict(source=source,period=period,start=stamp(start),end=stamp(end),
                          device_id=device_id,category=category,faculty=faculty,severity=severity,status=status)


def intervals(db,source):
    # Use explicit transitions only. Notes do not restart an investigation.
    result={}
    rows=db.execute("""SELECT h.incident_id,a.operation,a.timestamp FROM security_case_history h
        JOIN security_audit_logs a ON a.id=h.audit_id WHERE a.source=? AND a.operation LIKE '% → %'
        ORDER BY h.seq""",(source,))
    for key,action,ts in rows:
        dt=datetime.fromisoformat(ts.replace("Z","+00:00"))
        if action.endswith("→ investigating"):
            result[key]=(dt,None)
        elif action.endswith("→ resolved") and key in result:
            result[key]=(result[key][0],dt)
    return result


def inside_case(case,begin):
    return datetime.fromisoformat(case["timestamp"].replace("Z","+00:00"))<=begin


def read(scope):
    f=scope.filters
    source=f["source"]
    inventory={d.device_id:d.zone or "Unassigned" for d in integration.devices() if d.data_source==source}
    if f["device_id"] and f["device_id"] not in inventory:
        raise HTTPException(422,"Device outside selected source")
    with repository.connection() as db:
        categories=[r[0] for r in db.execute("SELECT DISTINCT category FROM security_events WHERE source=? ORDER BY 1 LIMIT 250",(source,))]
        cases={r["id"]:dict(r) for r in db.execute("SELECT id,timestamp,status,severity,device_id FROM ("+
              incident_service.SELECT+") WHERE source=?",(source,))}
        durations=intervals(db,source)
        # Events without a detection remain visible. Each event counts once even with multiple alerts.
        # Candidate IDs use the source/timestamp indexes. Recheck exact microseconds
        # below because older records may omit the fractional part.
        sql="""WITH candidates(id) AS (
            SELECT id FROM security_events WHERE source=? AND timestamp>=? AND timestamp<?
            UNION SELECT event_id FROM security_alerts WHERE source=? AND timestamp>=? AND timestamp<?
            UNION SELECT a.event_id FROM security_case_links l JOIN security_alerts a ON a.id=l.alert_id
              JOIN security_incidents i ON i.id=l.incident_id WHERE i.source=? AND i.timestamp>=? AND i.timestamp<?
            UNION SELECT a.event_id FROM security_alerts a JOIN security_incidents i ON i.id=a.incident_id
              WHERE i.source=? AND i.timestamp>=? AND i.timestamp<?)
            SELECT e.id event_id,e.timestamp event_time,e.device_id,e.category,
            a.id alert_id,a.timestamp alert_time,a.status alert_status,a.rule_id,
            COALESCE(a.incident_id,l.incident_id) incident_id,
            d.outcome,d.rule_version,COALESCE(d.evidence_id,
              (SELECT id FROM security_evidence WHERE event_id=e.id AND source=e.source ORDER BY id LIMIT 1)) evidence_id,r.score,COALESCE(r.severity,'unclassified') severity,
            r.model_version FROM security_events e LEFT JOIN security_alerts a ON a.event_id=e.id
            LEFT JOIN security_case_links l ON l.alert_id=a.id
            LEFT JOIN security_evaluations d ON d.event_id=e.id
            LEFT JOIN security_risk_scores r ON r.alert_id=a.id
            WHERE e.source=? AND e.id IN (SELECT id FROM candidates)"""
        args=[source,f["start"][:19],f["end"][:19]+"Z~"]*4+[source]
        for field in ("device_id","category"):
            if f[field]:
                sql+=" AND e."+field+"=?"
                args.append(f[field])
        events,alerts,related={}, {},defaultdict(set)
        matches=Counter()
        def inside(ts):
            return f["start"]<=stamp(datetime.fromisoformat(ts.replace("Z","+00:00")))<f["end"]
        def allowed(device):
            return (not f["device_id"] or device==f["device_id"]) and (
                not f["faculty"] or inventory.get(device,"Unassigned")==f["faculty"])
        for row in db.execute(sql,args):
            item=dict(row)
            device=item["device_id"]
            case=cases.get(item["incident_id"])
            if not allowed(device) or (f["status"] and (not case or case["status"]!=f["status"])):
                continue
            if f["severity"] and (not item["alert_id"] or item["severity"]!=f["severity"]):
                continue
            item["zone"]=inventory.get(device,"Unassigned")
            if inside(item["event_time"]):
                events[item["event_id"]]=item
            if item["alert_id"]:
                if inside(item["alert_time"]):
                    alerts[item["alert_id"]]=item
                    if item["outcome"]=="matched" and item["rule_id"]:
                        matches[item["rule_id"]]+=1
                if case:
                    related[case["id"]].add(device)
        incidents=[]
        for key,c in cases.items():
            if not inside(c["timestamp"]) or f["status"] and c["status"]!=f["status"]:
                continue
            devices=related[key]
            if not devices:
                if f["category"] or f["severity"] or not allowed(c["device_id"]):
                    continue
                devices={c["device_id"]}
            begin,finish=durations.get(key,(None,None))
            final=c["status"] in ("resolved","closed")
            valid=final and finish and begin<=finish and inside_case(c,begin)
            incidents.append(dict(**c,devices=" | ".join(sorted(devices)),
                resolved_at=stamp(finish) if valid else None,
                investigation_seconds=(finish-begin).total_seconds() if valid else None,
                resolution_seconds=(finish-datetime.fromisoformat(c["timestamp"].replace("Z","+00:00"))).total_seconds() if valid else None))
        actions=[]
        if source=="simulation":
            rows=db.execute("""SELECT x.id,x.timestamp,h.target device_id,x.incident_id,h.alert_id,x.action,
                x.status outcome,h.previous,h.resulting,h.audit_id,e.category,
                COALESCE(r.severity,'unclassified') severity
                FROM security_response_actions x JOIN security_response_history h ON h.action_id=x.id
                JOIN security_alerts a ON a.id=h.alert_id JOIN security_events e ON e.id=a.event_id
                LEFT JOIN security_risk_scores r ON r.alert_id=a.id
                WHERE x.source=? AND x.timestamp>=? AND x.timestamp<? ORDER BY x.timestamp DESC,h.seq DESC""",
                (source,f["start"],f["end"]))
            for row in rows:
                if allowed(row["device_id"]) and all(not f[k] or f[k]==row[k] for k in ("category","severity")) and (
                    not f["status"] or cases[row["incident_id"]]["status"]==f["status"]):
                    actions.append(dict(row))
    return aggregate(f,inventory,categories,list(events.values()),list(alerts.values()),incidents,actions,matches)


def aggregate(f,inventory,categories,events,alerts,incidents,actions,matches):
    start=datetime.fromisoformat(f["start"].replace("Z","+00:00"))
    end=datetime.fromisoformat(f["end"].replace("Z","+00:00"))
    width=timedelta(hours=1) if end-start<=timedelta(days=1) else timedelta(days=1)
    bins=[]
    while start+len(bins)*width<end:
        bins.append(dict(start=stamp(start+len(bins)*width),events=0,alerts=0))
    zones=defaultdict(lambda:dict(events=0,alerts=0))
    devices={}
    for name,rows,field in (("events",events,"event_time"),("alerts",alerts,"alert_time")):
        for item in rows:
            dt=datetime.fromisoformat(item[field].replace("Z","+00:00"))
            bins[(dt-start)//width][name]+=1
            zones[item["zone"]][name]+=1
            if name=="alerts" and item["alert_status"]!="resolved" and item["device_id"]!="com-lab-pcs":
                key=item["device_id"]
                d=devices.setdefault(key,dict(device_id=key,zone=item["zone"],score=None,severity="unclassified",active=0))
                d["active"]+=1
                if item["score"] is not None and (d["score"] is None or item["score"]>d["score"]):
                    d.update(score=item["score"],severity=item["severity"])
    ranked=sorted(devices.values(),key=lambda d:(-(d["score"] if d["score"] is not None else -1),d["device_id"]))
    def mean(field):
        values=[r[field] for r in incidents if r[field] is not None]
        return round(sum(values)/len(values),2) if values else None
    counts=Counter(a["action"] for a in actions)
    summary=dict(events=len(events),alerts=len(alerts),devices=len(ranked),incidents=len(incidents),
                 resolved=sum(r["status"] in ("resolved","closed") for r in incidents),
                 timed_cases=sum(r["investigation_seconds"] is not None for r in incidents),
                 mean_investigation_seconds=mean("investigation_seconds"),mean_resolution_seconds=mean("resolution_seconds"),
                 responses=len(actions) if f["source"]=="simulation" else None,
                 isolations=counts["isolate"] if f["source"]=="simulation" else None,
                 restorations=counts["restore"] if f["source"]=="simulation" else None)
    dashboard=dict(filters=f,summary=summary,activity=bins,zones=zones,devices=ranked,
                   options=dict(devices=sorted(inventory),categories=categories),
                   severity=Counter(a["severity"] for a in alerts),categories=Counter(a["category"] for a in alerts),
                   rules=matches,statuses=Counter(c["status"] for c in incidents),actions=counts,history=actions[:10])
    return dashboard,dict(events=events,alerts=alerts,devices=ranked,incidents=incidents,responses=actions,executive=[summary])


@router.get("/analytics/summary")
def analytics(scope:Scope=Depends()):
    """One snapshot of source-specific UTC cohorts, trends, classifications, durations and actions."""
    return read(scope)[0]
