"""Explicit analyst decisions. Original alerts, scores and evidence are read-only."""
from datetime import datetime, timezone
from typing import Literal
from uuid import uuid4

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field
import integration
from . import repository, schemas as s, overview

router = APIRouter(prefix="/incidents")
Status = Literal["open","investigating","resolved","closed"]
NEXT = {"open":["investigating"], "investigating":["resolved"],
        "resolved":["closed","investigating"], "closed":["investigating"]}
LEVELS = ["unclassified","none","low","medium","high","critical"]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class Links(Input):
    alert_ids: list[s.Identifier] = Field(min_length=1,max_length=50)


class Create(Links):
    title: str = Field(min_length=1,max_length=200)
    description: str = Field(min_length=1,max_length=4000)
    source: s.Source


class Note(Input):
    note: str = Field(min_length=1,max_length=4000)


class Change(Note):
    status: Status


class Case(s.Record):
    title: str
    device_id: s.Identifier
    status: Status
    severity: s.Severity
    updated_at: s.AwareDatetime
    description: str | None


class Entry(BaseModel):
    timestamp: s.AwareDatetime
    operation: str
    status: Status
    note: str
    severity: s.Severity
    source: s.Source
    audit_id: str


class Detail(Case):
    alerts: list[s.Alert]
    events: list[s.Event]
    device_ids: list[str]
    transitions: list[Status]
    timeline: list[Entry]


SELECT = """SELECT i.id,i.title,i.timestamp,i.device_id,i.source,
    COALESCE(h.status,i.status) status,COALESCE(h.severity,'unclassified') severity,
    COALESCE(a.timestamp,i.timestamp) updated_at,
    (SELECT note FROM security_case_history WHERE incident_id=i.id AND seq=(
       SELECT MIN(seq) FROM security_case_history WHERE incident_id=i.id)
       AND audit_id IN (SELECT id FROM security_audit_logs WHERE operation='created')) description
    FROM security_incidents i LEFT JOIN security_case_history h ON h.seq=(
       SELECT MAX(seq) FROM security_case_history WHERE incident_id=i.id)
    LEFT JOIN security_audit_logs a ON a.id=h.audit_id"""


def get(db, key):
    row = db.execute(SELECT+" WHERE i.id=?", (key,)).fetchone()
    if not row:
        raise HTTPException(404,"Unknown incident")
    return dict(row)


def log(db, case, action, note, stamp):
    audit = str(uuid4())
    db.execute("""INSERT INTO security_audit_logs
        (id,source,timestamp,device_id,operation,status) VALUES(?,?,?,?,?,'success')""",
        (audit,case["source"],stamp,case["device_id"],action))
    db.execute("""INSERT INTO security_case_history(incident_id,audit_id,status,severity,note)
        VALUES(?,?,?,?,?)""", (case["id"],audit,case["status"],case["severity"],note))


def now():
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%fZ")


def attach(db, request, key=None):
    case = get(db,key) if key else None
    if case and case["status"] not in ("open","investigating"):
        raise HTTPException(409,"Reopen before linking alerts")
    source = case["source"] if case else request.source
    ids = request.alert_ids
    if len(set(ids)) != len(ids):
        raise HTTPException(409,"Duplicate selection")
    rows = db.execute("""SELECT a.*,l.incident_id linked,COALESCE(r.severity,'unclassified') level
        FROM security_alerts a LEFT JOIN security_case_links l ON a.id=l.alert_id
        LEFT JOIN security_risk_scores r ON a.id=r.alert_id AND a.source='simulation'
        WHERE a.id IN (""" + ",".join("?" for _ in ids)+") ORDER BY a.id",ids).fetchall()
    if len(rows)!=len(ids):
        raise HTTPException(404,"Unknown alert")
    devices = {d.device_id:d.data_source for d in integration.devices()}
    for row in rows:
        if row["source"]!=source or devices.get(row["device_id"])!=source:
            raise HTTPException(422,"Invalid device or inconsistent source")
        if row["incident_id"] or row["linked"]:
            raise HTTPException(409,"An alert already belongs to a case")
    stamp = now()
    if not case:
        key = str(uuid4())
        db.execute("""INSERT INTO security_incidents(id,source,timestamp,device_id,title,status)
            VALUES(?,?,?,?,?,'open')""",(key,source,stamp,rows[0]["device_id"],request.title))
        case = get(db,key)
    elif len(repository.page("alerts",source,51,0,db=db,items_only=True,case_id=key))+len(ids)>50:
        raise HTTPException(409,"Maximum 50 related alerts")
    case["severity"]=max([case["severity"]]+[r["level"] for r in rows],key=LEVELS.index)
    db.executemany("INSERT INTO security_case_links VALUES(?,?)",[(x,key) for x in ids])
    if isinstance(request,Create):
        log(db,case,"created",request.description,stamp)
    for row in rows:
        log(db,case,"linked",row["id"]+" · "+row["device_id"],stamp)
    return get(db,key)


@router.post("",status_code=201)
def create(request: Create) -> Case:
    """Create one case from up to 50 same-source alerts. Each alert may belong to one case."""
    with repository.connection(write=True) as db:
        return attach(db,request)


@router.post("/{incident_id}/alerts")
def link(incident_id:s.Identifier, request:Links) -> Case:
    """Add alerts while open or investigating."""
    with repository.connection(write=True) as db:
        return attach(db,request,incident_id)


@router.post("/{incident_id}/notes")
def note(incident_id:s.Identifier, request:Note) -> Case:
    """Append a timestamped investigation note."""
    with repository.connection(write=True) as db:
        case=get(db,incident_id)
        if case["status"]=="closed":
            raise HTTPException(409,"Reopen before adding notes")
        log(db,case,"note",request.note,now())
        return get(db,incident_id)


@router.patch("/{incident_id}/status")
def transition(incident_id:s.Identifier, request:Change) -> Case:
    """Require a decision note, including the reason for reopening."""
    with repository.connection(write=True) as db:
        case=get(db,incident_id)
        old=case["status"]
        if request.status not in NEXT[old]:
            raise HTTPException(409,"Invalid status transition")
        case["status"]=request.status
        # Legacy consumers count both final states as inactive.
        db.execute("UPDATE security_incidents SET status=? WHERE id=?",
                   ("closed" if request.status=="resolved" else request.status,incident_id))
        log(db,case,old+" → "+request.status,request.note,now())
        return get(db,incident_id)


def history(db,key,limit,offset):
    return [dict(row) for row in db.execute("""SELECT h.audit_id,a.timestamp,a.operation,
        a.source,h.note,h.status,h.severity FROM security_case_history h
        JOIN security_audit_logs a ON a.id=h.audit_id WHERE h.incident_id=?
        ORDER BY h.seq LIMIT ? OFFSET ?""",(key,limit,offset))]


@router.get("/{incident_id}/timeline")
def timeline(incident_id:s.Identifier,limit:int=Query(50,ge=1,le=100),
             offset:int=Query(0,ge=0,le=9223372036854775807)) -> s.Page[Entry]:
    """Chronological audit entries including notes and links."""
    with repository.connection() as db:
        get(db,incident_id)
        total=db.execute("SELECT COUNT(*) FROM security_case_history WHERE incident_id=?",(incident_id,)).fetchone()[0]
        return dict(items=history(db,incident_id,limit,offset),total=total,offset=offset,limit=limit)


@router.get("/{incident_id}")
def detail(incident_id:s.Identifier) -> Detail:
    """Read the case, original events, stored risk factors, evidence references and timeline."""
    with repository.connection() as db:
        case=get(db,incident_id)
        alerts=repository.page("alerts",case["source"],50,0,db=db,items_only=True,case_id=incident_id)
        events=[dict(r) for r in db.execute("""SELECT DISTINCT e.* FROM security_events e
            JOIN security_alerts a ON a.event_id=e.id LEFT JOIN security_case_links l ON l.alert_id=a.id
            WHERE COALESCE(a.incident_id,l.incident_id)=? ORDER BY e.timestamp,e.id""",(incident_id,))]
        return dict(**case,alerts=alerts,events=events,device_ids=sorted({case["device_id"],*(a.device_id for a in alerts)}),
                    transitions=NEXT[case["status"]],timeline=history(db,incident_id,-1,0))


@router.get("")
def listing(source:s.Source|None=None,status:Status|None=None,severity:s.Severity|None=None,
            search:str=Query("",max_length=128),period:s.Period="all",
            sort:Literal["newest","updated","oldest"]="newest",limit:int=Query(25,ge=1,le=100),
            offset:int=Query(0,ge=0,le=9223372036854775807),stats:bool=False):
    """Filter by creation period, text and classification. Optional counts cover matching cases."""
    sql=" FROM ("+SELECT+") WHERE 1=1"
    args=[]
    for field,value in (("source",source),("status",status),("severity",severity)):
        if value:
            sql+=" AND "+field+"=?"
            args.append(value)
    if search:
        sql+=" AND instr(lower(title||' '||id||' '||COALESCE(description,'')),lower(?))>0"
        args.append(search)
    if bounds:=overview.window(period):
        sql+=" AND unixepoch(timestamp)>=? AND unixepoch(timestamp)<?"
        args.extend(bounds)
    order={"updated":"updated_at DESC","oldest":"timestamp","newest":"timestamp DESC"}[sort]
    with repository.connection() as db:
        counts=dict(db.execute("SELECT status,COUNT(*)"+sql+" GROUP BY status",args))
        rows=db.execute("SELECT *"+sql+" ORDER BY "+order+",id LIMIT ? OFFSET ?",(*args,limit,offset))
        result=dict(items=[Case(**dict(r)) for r in rows],total=sum(counts.values()),offset=offset,limit=limit)
        if stats:
            result["counts"]={k:counts.get(k,0) for k in NEXT}
        return result
