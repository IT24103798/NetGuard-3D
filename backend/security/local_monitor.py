"""Opt-in observations for the backend host only. No elevated or remote operations."""
from datetime import datetime, timezone, timedelta
import json
import os
from pathlib import Path
import platform
import subprocess
from threading import Lock, Timer
from time import monotonic
from typing import Literal
from uuid import uuid4

from fastapi import APIRouter, HTTPException, Query
import psutil
from pydantic import BaseModel, ConfigDict, Field, ValidationError

import integration
from . import event_service, repository

router=APIRouter(prefix="/local")
HOST="pc-01"
CATEGORY="Local security snapshot"
RULE="LOCAL-FW-01"
EXPLANATION="Windows Firewall reports Domain, Private and Public profiles disabled. Review coverage. No compromise established."
Missing=Literal["restricted","unsupported","unavailable"]


class Strict(BaseModel):
    model_config=ConfigDict(extra="forbid",strict=True,allow_inf_nan=False)


class Firewall(Strict):
    Domain:bool
    Private:bool
    Public:bool


class Defender(Strict):
    enabled:bool
    realtime:bool


class Logons(Strict):
    success:int=Field(ge=0,le=500)
    failure:int=Field(ge=0,le=500)
    capped:bool


class Snapshot(Strict):
    system:str=Field(max_length=100)
    cpu:float|None=Field(None,ge=0,le=100)
    ram:float|None=Field(None,ge=0,le=100)
    sent:int|None=Field(None,ge=0)
    received:int|None=Field(None,ge=0)
    firewall:Firewall|Missing="unavailable"
    antivirus:Defender|Missing="unavailable"
    authentication:Logons|Missing="unavailable"
    updates:int|Missing="unavailable"

    def disabled(self):
        return isinstance(self.firewall,Firewall) and not any(self.firewall.model_dump().values())

    def health(self):
        values=self.model_dump()
        return "partial" if any(v is None or isinstance(v,str) for k,v in values.items() if k!="system") else "available"


def windows():
    shell=Path(os.environ["SystemRoot"])/"System32/WindowsPowerShell/v1.0/powershell.exe"
    script=Path(__file__).with_name("local_checks.ps1").read_text(encoding="utf8")
    try:
        result=subprocess.run([str(shell),"-NoProfile","-NonInteractive","-Command",script],
                              stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,timeout=18,
                              creationflags=subprocess.CREATE_NO_WINDOW)
        output=result.stdout
    except subprocess.TimeoutExpired as exc:
        output=exc.stdout or b""
    for line in reversed(output.splitlines()):
        try:
            result=json.loads(line)
            if isinstance(result,dict):
                return result
        except (ValueError,UnicodeError):
            continue
    return {}


def collect():
    host=integration.telemetry(HOST)
    if host.device.device_id!=HOST or host.device.data_source!="real_local":
        raise ValueError("Invalid host identity")
    system=platform.system()
    fields=dict(system=f"{system} {platform.release()} · {platform.version()}",
                cpu=host.resources.cpu_percent,ram=host.resources.ram_percent)
    try:
        counters=psutil.net_io_counters()
        if counters:
            fields.update(sent=counters.bytes_sent,received=counters.bytes_recv)
    except (OSError,psutil.Error):
        pass
    keys=("firewall","antivirus","authentication","updates")
    if system!="Windows":
        fields.update(dict.fromkeys(keys,"unsupported"))
    else:
        try:
            raw=windows()
        except PermissionError:
            raw=dict.fromkeys(keys,"restricted")
        except (OSError,KeyError):
            raw={}
        for key in keys:
            value=raw.get(key)
            if key=="updates" and isinstance(value,int) and value<0:
                continue
            try:
                Snapshot(system=system,**{key:value})
                fields[key]=value
            except ValidationError:
                continue
    return Snapshot(**fields)


def persist(sample,now):
    message=f"Local observation · {sample.health()} · Windows Firewall review required" if sample.disabled() else (
        f"Local observation · {sample.health()} · informational")
    event=event_service.normalize(dict(device_id=HOST,source="real_local",category=CATEGORY,
        timestamp=now,description=message,evidence=sample.model_dump()))
    with repository.connection(write=True) as db:
        last=db.execute("""SELECT e.id,e.timestamp,v.payload FROM security_events e
            JOIN security_evidence v ON v.event_id=e.id WHERE e.source='real_local'
            AND e.device_id=? AND e.category=? ORDER BY e.timestamp DESC LIMIT 1""",(HOST,CATEGORY)).fetchone()
        if last:
            previous=Snapshot.model_validate_json(last["payload"])
            elapsed=now-datetime.fromisoformat(last["timestamp"].replace("Z","+00:00"))
            changed=any(getattr(previous,k)!=getattr(sample,k) for k in ("firewall","antivirus","updates"))
            if not changed and (elapsed<timedelta(hours=1) or sample==previous):
                return last["id"]
        repository._insert(db,event)
        if sample.disabled():
            advisory(db,event)
        return event.id


def advisory(db,event):
    if db.execute("""SELECT 1 FROM security_alerts WHERE source='real_local' AND device_id=?
        AND rule_id=? AND status!='resolved'""",(HOST,RULE)).fetchone():
        return
    stamp=event.timestamp.strftime("%Y-%m-%dT%H:%M:%S.%fZ")
    db.execute("""INSERT INTO security_rules(id,source,timestamp,name,status)
        VALUES(?,'real_local',?,'Windows Firewall profile review','enabled') ON CONFLICT(id) DO NOTHING""",(RULE,stamp))
    if not db.execute("SELECT 1 FROM security_rules WHERE id=? AND source='real_local' AND status='enabled'",(RULE,)).fetchone():
        return
    db.execute("""INSERT INTO security_rule_definitions VALUES(?,1,?,?) ON CONFLICT(rule_id) DO NOTHING""",
               (RULE,CATEGORY,EXPLANATION))
    key=str(uuid4())
    evidence=db.execute("SELECT id FROM security_evidence WHERE event_id=?",(event.id,)).fetchone()[0]
    db.execute("""INSERT INTO security_alerts(id,source,timestamp,device_id,event_id,rule_id,severity,status)
        VALUES(?,'real_local',?,?,?,?,'low','active')""",(key,stamp,HOST,event.id,RULE))
    db.execute("""INSERT INTO security_evaluations VALUES(?,?,'matched',?,1,?,?,?,?)""",
               (event.id,stamp,RULE,CATEGORY,EXPLANATION,evidence,key))


class Control(Strict):
    action:Literal["enable","disable","refresh","interval"]
    interval:int=Field(300,ge=60,le=3600)


class Monitor:
    def __init__(self):
        self.lock=Lock()
        self.enabled=self.busy=False
        self.timer=None
        self.interval=300
        self.generation=0
        self.last_start=float("-inf")
        self.latest=self.last_success=self.last_attempt=self.event_id=None
        self.health="disabled"

    def schedule(self,delay):
        if self.timer:
            self.timer.cancel()
        self.timer=Timer(delay,self.run,args=(self.generation,))
        self.timer.daemon=True
        self.timer.start()

    def run(self,generation):
        with self.lock:
            if not self.enabled or generation!=self.generation or self.busy:
                return
            self.busy=True
            self.last_start=monotonic()
            self.last_attempt=datetime.now(timezone.utc)
        try:
            sample=collect()
            with self.lock:
                if self.enabled and generation==self.generation:
                    now=datetime.now(timezone.utc)
                    self.event_id=persist(sample,now)
                    self.latest=sample
                    self.last_success=now
                    self.health=sample.health()
        except Exception:
            with self.lock:
                if self.enabled and generation==self.generation:
                    self.health="unavailable"
        finally:
            with self.lock:
                self.busy=False
                if self.enabled:
                    self.schedule(self.interval)

    def control(self,request):
        with self.lock:
            if request.action=="disable":
                self.generation+=1
                self.enabled=False
                self.health="disabled"
                if self.timer:
                    self.timer.cancel()
            elif request.action=="enable":
                if self.enabled or self.busy:
                    raise HTTPException(409,"Collector already active or finishing")
                self.enabled=True
                self.interval=request.interval
                self.health="starting"
                self.schedule(max(0,30-(monotonic()-self.last_start)))
            elif not self.enabled:
                raise HTTPException(409,"Enable monitoring first")
            elif request.action=="refresh":
                if self.busy or monotonic()-self.last_start<30:
                    raise HTTPException(429,"Wait 30 seconds between collections")
                self.schedule(0)
            else:
                self.interval=request.interval
                if not self.busy:
                    self.schedule(self.interval)

    def state(self,details=False):
        with self.lock:
            data=dict(enabled=self.enabled,collecting=self.busy,interval=self.interval,
                      health=self.health,last_success=self.last_success,last_attempt=self.last_attempt,
                      device_id=HOST,source="real_local",event_id=self.event_id)
            if details:
                data["sample"]=self.latest
            return data


class Health(BaseModel):
    enabled:bool
    collecting:bool
    interval:int
    health:Literal["disabled","starting","partial","available","unavailable"]
    last_success:datetime|None
    last_attempt:datetime|None
    device_id:Literal["pc-01"]
    source:Literal["real_local"]
    event_id:str|None


class Status(Health):
    sample:Snapshot|None


class Observation(BaseModel):
    id:str
    timestamp:datetime
    description:str
    device_id:Literal["pc-01"]
    source:Literal["real_local"]
    sample:Snapshot


class History(BaseModel):
    items:list[Observation]
    total:int
    offset:int
    limit:int


monitor=Monitor()


@router.get("/health")
def health() -> Health:
    """Session state, interval, last attempt and last successful snapshot in UTC."""
    return monitor.state()


@router.get("/status")
def status() -> Status:
    """Latest backend-host measurements, retained in memory after disable until restart.

    CPU and RAM are percentages. Sent/received are aggregate bytes. Windows fields
    report active firewall policy flags, Defender state, offline security update
    count and up to 500 recorded logons in one hour. Missing or restricted values
    do not establish security. Reading this endpoint never starts collection.
    """
    return monitor.state(True)


@router.post("/control")
def control(request:Control) -> Status:
    """Explicitly enable, disable, refresh or set a 60–3600 second interval. Off after restart."""
    monitor.control(request)
    return monitor.state(True)


@router.get("/observations")
def observations(limit:int=Query(10,ge=1,le=100),offset:int=Query(0,ge=0,le=2147483647),
                 event_id:str|None=Query(None,min_length=1,max_length=128)) -> History:
    """Stored pc-01 observations only. Evidence is restricted to the validated snapshot schema."""
    with repository.connection() as db:
        sql=""" FROM security_events e JOIN security_evidence v ON v.event_id=e.id
            WHERE e.device_id=? AND e.source='real_local' AND e.category=?"""
        args=[HOST,CATEGORY]
        if event_id:
            sql+=" AND e.id=?"
            args.append(event_id)
        total=db.execute("SELECT COUNT(*)"+sql,args).fetchone()[0]
        rows=db.execute("SELECT e.id,e.timestamp,e.description,e.device_id,e.source,v.payload"+sql+
                        " ORDER BY e.timestamp DESC LIMIT ? OFFSET ?",(*args,limit,offset))
        items=[]
        for row in rows:
            item=dict(row)
            item["sample"]=Snapshot.model_validate_json(item.pop("payload"))
            items.append(item)
        return dict(items=items,total=total,offset=offset,limit=limit)
