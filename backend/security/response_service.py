"""Local simulation decisions only. Connectivity is rendered by the virtual graph."""
from datetime import datetime, timezone
from typing import Literal
from uuid import uuid4

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field, StrictBool

from . import repository, simulation, schemas as s

router = APIRouter()
Action = Literal["acknowledge","isolate","restrict","review","restore"]


class Decision(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    source: Literal["simulation"]
    incident_id: s.Identifier
    alert_id: s.Identifier
    device_id: s.Identifier
    action: Action
    reason: str = Field(min_length=1,max_length=2000)
    confirmed: StrictBool
    version: int = Field(ge=0,strict=True)


SELECT = """SELECT h.seq version,a.id,a.source,a.timestamp,a.incident_id,h.target device_id,
    h.alert_id,a.action,a.status outcome,h.actor,h.reason,h.previous,h.resulting,
    h.reviewed,h.audit_id FROM security_response_history h
    JOIN security_response_actions a ON a.id=h.action_id WHERE a.source='simulation'"""


def states(db):
    rows = db.execute(SELECT+""" AND h.seq IN
        (SELECT MAX(seq) FROM security_response_history GROUP BY target)""")
    return {r["device_id"]:dict(r) for r in rows}


def targets():
    return {d.device_id:d.device_name for d in simulation.targets()}


def current(db,device):
    row = db.execute(SELECT+" AND h.target=? ORDER BY h.seq DESC LIMIT 1",(device,)).fetchone()
    return dict(row) if row else dict(device_id=device,version=0,resulting="normal",reviewed=0)


@router.get("/devices/{device_id}/response-status")
def status(device_id:s.Identifier):
    """Current virtual state and version required for a confirmed decision."""
    with repository.connection() as db:
        state=current(db,device_id)
        if device_id not in targets() and not state["version"]:
            raise HTTPException(404,"Unknown or unsupported virtual device")
        return state


@router.get("/responses")
def responses(device_id:s.Identifier|None=None,incident_id:s.Identifier|None=None,
              action:Action|None=None,limit:int=Query(25,ge=1,le=100),
              offset:int=Query(0,ge=0,le=9223372036854775807),overview:bool=False):
    """Newest decisions first. Optional overview includes global states and virtual inventory."""
    sql=SELECT
    args=[]
    for column,value in (("h.target",device_id),("a.incident_id",incident_id),("a.action",action)):
        if value:
            sql+=" AND "+column+"=?"
            args.append(value)
    with repository.connection() as db:
        total=db.execute("SELECT COUNT(*) FROM ("+sql+")",args).fetchone()[0]
        rows=db.execute(sql+" ORDER BY h.seq DESC LIMIT ? OFFSET ?",(*args,limit,offset))
        result=dict(items=[dict(r) for r in rows],total=total,limit=limit,offset=offset)
        if overview:
            result.update(states=states(db),eligible=targets())
            if device_id:
                result["choices"]=[dict(r) for r in db.execute("""SELECT a.id alert_id,
                    a.status,i.id incident_id,i.title FROM security_alerts a
                    LEFT JOIN security_case_links l ON l.alert_id=a.id
                    JOIN security_incidents i ON i.id=COALESCE(a.incident_id,l.incident_id)
                    WHERE a.source='simulation' AND i.source='simulation' AND a.device_id=?
                    AND a.status!='resolved' AND i.status!='closed' ORDER BY a.timestamp DESC""",(device_id,))]
        return result


@router.get("/responses/{response_id}")
def response(response_id:s.Identifier):
    """Response decision and corresponding audit reference."""
    with repository.connection() as db:
        row=db.execute(SELECT+" AND a.id=?",(response_id,)).fetchone()
        if not row:
            raise HTTPException(404,"Unknown response")
        return dict(row)


@router.post("/responses",status_code=201)
def decide(request:Decision):
    """Confirm a simulation action. Review keeps the block in force until explicit restore."""
    if not request.confirmed:
        raise HTTPException(422,"Confirmation required")
    device=request.device_id
    action=request.action
    with repository.connection(write=True) as db:
        prior=current(db,device)
        recovery=action in ("review","restore")
        if device not in targets() and not (recovery and prior["version"]):
            raise HTTPException(422,"Select an eligible virtual device")
        link=db.execute("""SELECT i.device_id anchor,i.status case_status,a.status alert_status
            FROM security_alerts a LEFT JOIN security_case_links l ON l.alert_id=a.id
            JOIN security_incidents i ON i.id=COALESCE(a.incident_id,l.incident_id)
            WHERE a.source='simulation' AND i.source='simulation' AND a.id=?
              AND a.device_id=? AND i.id=?""",(request.alert_id,device,request.incident_id)).fetchone()
        if not link:
            raise HTTPException(422,"Alert, device and simulated incident must match")
        before=prior["resulting"]
        if request.version!=prior["version"]:
            raise HTTPException(409,"Stale response. Refresh and review the current state.")
        if not recovery and (link["case_status"]=="closed" or link["alert_status"]=="resolved"):
            raise HTTPException(409,"An active incident and alert are required")
        if before!="normal" and (prior["incident_id"],prior["alert_id"])!=(request.incident_id,request.alert_id):
            raise HTTPException(409,"Use the original containment alert")
        after=before
        reviewed=prior["reviewed"]
        if action=="acknowledge" and link["alert_status"]=="active":
            db.execute("UPDATE security_alerts SET status='acknowledged' WHERE id=?",(request.alert_id,))
        elif action in ("isolate","restrict") and before=="normal":
            after="isolated" if action=="isolate" else "restricted"
        elif action=="review" and before!="normal" and not reviewed:
            reviewed=1
        elif action=="restore" and reviewed and before!="normal":
            after="normal"
            reviewed=0
        else:
            raise HTTPException(409,"Invalid or duplicate response transition")
        key,audit=str(uuid4()),str(uuid4())
        stamp=datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%fZ")
        # Original composite keys require the incident's primary device in both parent rows.
        db.execute("""INSERT INTO security_response_actions
            (id,source,timestamp,device_id,incident_id,action,status)
            VALUES(?,'simulation',?,?,?,?,'completed')""",
            (key,stamp,link["anchor"],request.incident_id,action))
        db.execute("""INSERT INTO security_audit_logs
            (id,source,timestamp,device_id,action_id,operation,status)
            VALUES(?,'simulation',?,?,?,?,'success')""",(audit,stamp,link["anchor"],key,action+" "+key))
        db.execute("""INSERT INTO security_response_history
            (action_id,alert_id,target,reason,actor,previous,resulting,reviewed,audit_id)
            VALUES(?,?,?,?,'Local operator',?,?,?,?)""",
            (key,request.alert_id,device,request.reason,before,after,reviewed,audit))
        return current(db,device)
