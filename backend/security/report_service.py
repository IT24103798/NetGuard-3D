"""Allowlisted CSV fields only. No free-text notes, reasons or evidence payloads."""
import csv
from datetime import datetime,timezone
from io import StringIO
from typing import Literal
from fastapi import APIRouter,Depends,HTTPException,Query,Response
from .analytics_service import Scope,read,stamp

router=APIRouter()
Report=Literal["events","alerts","devices","incidents","responses","executive"]
REPORTS={
    "events":("Security events","Event references, categories and detection outcomes.",
              "event_id event_time device_id zone category outcome evidence_id"),
    "alerts":("Security alerts","Stored alert status, linked evidence, rules and scores.",
              "alert_id alert_time device_id zone category alert_status severity score rule_id rule_version event_id evidence_id incident_id model_version"),
    "devices":("Device risk","Highest outstanding scores for individual identities.",
               "device_id zone active score severity"),
    "incidents":("Incident investigation","Case state, linked devices and measured durations.",
                 "id timestamp status severity devices resolved_at investigation_seconds resolution_seconds"),
    "responses":("Virtual security response","Simulation decisions and audit references.",
                 "id timestamp action device_id incident_id alert_id previous resulting outcome audit_id"),
    "executive":("Executive security summary","Filtered totals and measured duration averages.",
                 "events alerts devices incidents resolved timed_cases mean_investigation_seconds mean_resolution_seconds responses isolations restorations")
}


def safe(value):
    if value is None:
        return ""
    text=str(value)
    if text.lstrip(" \t\r\n\v\f\ufeff\u200b").lstrip().startswith(("=","+","-","@","＝","＋","－","＠")) or text.startswith(("\r","\n","\t")):
        return "'"+text
    return text


@router.get("/reports")
def reports():
    """Available reports, descriptions, columns and maximum export size."""
    return [dict(id=k,title=v[0],description=v[1],fields=v[2].split(),maximum=5000) for k,v in REPORTS.items()]


@router.get("/reports/{report_type}/export",response_class=Response,
            responses={200:{"content":{"text/csv":{}}},413:{"description":"Narrow the filters"}})
def export(report_type:Report,scope:Scope=Depends(),limit:int=Query(5000,ge=1,le=5000)):
    """Download the complete filtered CSV or reject a result larger than the row limit."""
    rows=read(scope)[1][report_type]
    if len(rows)>limit:
        raise HTTPException(413,"Narrow filters to fit the export limit")
    stream=StringIO(newline="")
    writer=csv.writer(stream,quoting=csv.QUOTE_ALL)
    fields=REPORTS[report_type][2].split()
    writer.writerow(["generated_utc",*["filter_"+k for k in scope.filters],*fields])
    generated=stamp(datetime.now(timezone.utc))
    for row in rows:
        writer.writerow([safe(v) for v in [generated,*scope.filters.values(),*(row[k] for k in fields)]])
    return Response("\ufeff"+stream.getvalue(),media_type="text/csv",
        headers={"Content-Disposition":f'attachment; filename="netguard-{report_type}.csv"',
                 "X-Report-Rows":str(len(rows))})
