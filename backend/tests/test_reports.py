import csv
from io import StringIO
from contextlib import closing
from datetime import datetime, timezone
import pytest
import database
from security import event_service
from test_incidents import cases, BASE, URL

SUMMARY=BASE+"analytics/summary"


def export(client,name,**params):
    result=client.get(BASE+"reports/"+name+"/export",params=params)
    assert result.status_code==200,result.text
    assert "attachment" in result.headers["content-disposition"]
    return list(csv.DictReader(StringIO(result.content.decode("utf-8-sig"))))


def test_filters_and_exports(cases):
    c,p=cases
    event_service.record(dict(device_id="pc-01",source="real_local",timestamp=datetime.now(timezone.utc),
                              description="Do not expose",category=' =SUM(1,2)',evidence={"private":"hidden"}))
    info=c.get(SUMMARY).json()
    assert sum(b["events"] for b in info["activity"])==info["summary"]["events"]==2
    assert info["rules"]=={"NG-002":2}
    assert info["zones"]["Computing"]["alerts"]==1
    assert info["zones"]["Server Room"]["events"]==1
    assert info["summary"]["mean_resolution_seconds"] is None
    assert c.get(SUMMARY,params={"faculty":"Computing"}).json()["devices"][0]["device_id"]=="com-lab-pcs-40"
    real=c.get(SUMMARY,params={"source":"real_local"}).json()
    assert real["summary"]["responses"] is None and real["summary"]["events"]==1
    row=export(c,"events",source="real_local")[0]
    assert row["category"].startswith("'") and "Do not expose" not in str(row) and "hidden" not in str(row)
    for item in c.get(BASE+"reports").json():
        rows=export(c,item["id"])
        assert len(rows)==(1 if item["id"]=="executive" else info["summary"][item["id"]])
    d=info["devices"][0]
    result=export(c,"alerts",device_id=d["device_id"],severity=d["severity"])
    assert len(result)==1 and result[0]["evidence_id"] and result[0]["filter_source"]=="simulation"
    assert c.get(BASE+"reports/events/export?limit=1").status_code==413
    assert c.get(BASE+"reports/bad/export").status_code==422
    assert c.get(BASE+"reports/events/export?limit=0").status_code==422
    assert c.get(SUMMARY,headers={"Origin":"https://example.org"}).status_code==403
    assert c.post(SUMMARY).status_code==405


def test_bounds(cases):
    c,_=cases
    with closing(database.get_connection()) as db,db:
        for idx,time in enumerate(["00:00:00","01:00:00"],1):
            db.execute("UPDATE security_events SET timestamp=? WHERE rowid=?",("2026-01-01T"+time+"Z",idx))
    scope=dict(period="custom",start="2026-01-01T00:00:00Z",end="2026-01-01T01:00:00Z")
    assert c.get(SUMMARY,params=scope).json()["summary"]["events"]==len(export(c,"events",**scope))==1
    for params in [dict(period="custom"),scope|{"end":scope["start"]},dict(period="year"),dict(device_id="pc-01"),
                   dict(source="mixed"),dict(severity="bad"),dict(status="invalid")]:
        assert c.get(SUMMARY,params=params).status_code==422
    for period,n in (("24h",24),("7d",7),("30d",30),("90d",90)):
        assert len(c.get(SUMMARY,params=dict(period=period)).json()["activity"])==n


def test_case_response_metrics(cases):
    c,p=cases
    case=c.post(URL,json=p).json()
    path=URL+"/"+case["id"]
    alert=c.get(path).json()["alerts"][0]
    payload=dict(device_id=alert["device_id"],alert_id=alert["id"],incident_id=case["id"],
                 source="simulation",reason="Private reason",confirmed=True,version=0)
    for action in ("isolate","review","restore"):
        payload["version"]=c.post(BASE+"responses",json=payload|{"action":action}).json()["version"]
    for status in ("investigating","resolved","closed"):
        assert c.patch(path+"/status",json=dict(status=status,note="Private note")).status_code==200
    with closing(database.get_connection()) as db,db:
        db.execute("UPDATE security_incidents SET timestamp='2026-01-01T00:00:00Z'")
        db.execute("UPDATE security_audit_logs SET timestamp='2026-01-01T00:10:00Z' WHERE operation LIKE '%→ investigating'")
        db.execute("UPDATE security_audit_logs SET timestamp='2026-01-01T00:15:00Z' WHERE operation LIKE '%→ resolved'")
    params=dict(period="custom",start="2026-01-01T00:00:00Z",end="2026-01-02T00:00:00Z",status="closed")
    data=c.get(SUMMARY,params=params).json()["summary"]
    assert data["incidents"]==data["resolved"]==1
    assert data["mean_investigation_seconds"]==300 and data["mean_resolution_seconds"]==900
    assert len(export(c,"incidents",**params))==1
    current=c.get(SUMMARY).json()["summary"]
    assert current["restorations"]==current["isolations"]==1
    assert "Private reason" not in str(export(c,"responses"))


@pytest.mark.parametrize("value",["=1","+1","-2","@test","  =test","\tcmd","\rtest","\ncontent"])
def test_safe(value):
    from security.report_service import safe
    assert safe(value).startswith("'")
