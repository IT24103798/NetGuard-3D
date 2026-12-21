from contextlib import closing
import pytest
from fastapi.testclient import TestClient
import database
from main import app
from security import models

BASE="/api/security/"
URL=BASE+"incidents"


@pytest.fixture
def cases(tmp_path,monkeypatch):
    monkeypatch.setattr(database,"DATA_DIR",tmp_path)
    monkeypatch.setattr(database,"DB_PATH",tmp_path/"cases.db")
    database.init_db()
    models.initialize()
    client=TestClient(app,client=("127.0.0.1",2000),headers={"Origin":"http://localhost:5173"})
    for device in ["dns-server","com-lab-pcs-40"]:
        assert client.post(BASE+"simulation/events",json=dict(device_id=device,scenario_id="malware",count=1,seed=2)).status_code==201
    alerts=client.get(BASE+"alerts").json()["items"]
    return client,dict(source="simulation",title="Review",description="Check evidence",alert_ids=[a["id"] for a in alerts])


def test_lifecycle(cases):
    c,p=cases
    with closing(database.get_connection()) as db:
        def originals():
            return [list(map(tuple,db.execute("SELECT * FROM security_"+name))) for name in
                    ("events","alerts","risk_scores","evidence")]
        before=originals()
        result=c.post(URL,json=p)
        assert result.status_code==201,result.text
        path=URL+"/"+result.json()["id"]
        assert c.post(URL,json=p).status_code==409
        assert c.patch(path+"/status",json=dict(status="resolved",note="early")).status_code==409
        assert c.post(path+"/notes",json={"note":"  "}).status_code==422
        assert c.post(path+"/notes",json={"note":"Checked"}).status_code==200
        for status in ["investigating","resolved","closed","investigating"]:
            assert c.patch(path+"/status",json={"status":status}).status_code==422
            assert c.patch(path+"/status",json=dict(status=status,note="Reason")).json()["status"]==status
            assert c.get(BASE+"summary").json()["open_incidents"]==int(status=="investigating")
        assert models.initialize() is None
        data=c.get(path).json()
        assert len(data["events"])==len(data["alerts"])==len(data["device_ids"])==2
        assert all(a["factors"] and a["evidence_id"] for a in data["alerts"])
        assert c.get(path+"/timeline?limit=2&offset=1").json()["items"]==data["timeline"][1:3]
        assert len(data["timeline"])==db.execute("SELECT count(*) FROM security_audit_logs").fetchone()[0]==8
        assert before==originals()
        assert c.get(URL+"?stats=true&search=review&status=investigating").json()["counts"]["investigating"]==1
        assert c.get(URL+"?source=real_local").json()["total"]==0
        assert c.get(BASE+"alerts").json()["items"][0]["incident_id"]==data["id"]
        for device in data["device_ids"]:
            assert c.get(BASE+"devices/"+device+"/status").json()["open_incidents"]==1


def test_invalid_and_links(cases,monkeypatch):
    c,p=cases
    a,b=p["alert_ids"]
    assert c.post(URL,json=p,headers={"Origin":"https://example.org"}).status_code==403
    assert c.post(URL,json=p|{"source":"real_local"}).status_code==422
    assert c.post(URL,json=p|{"alert_ids":[a,a]}).status_code==409
    assert c.post(URL,json=p|{"alert_ids":[a,"bad"]}).status_code==404
    with monkeypatch.context() as m:
        m.setattr("integration.devices",lambda:[])
        assert c.post(URL,json=p).status_code==422
    assert c.get(URL).json()["total"]==0
    path=URL+"/"+c.post(URL,json=p|{"alert_ids":[a]}).json()["id"]
    assert c.post(path+"/alerts",json={"alert_ids":[b,a]}).status_code==409
    assert c.post(path+"/alerts",json={"alert_ids":[b]}).status_code==200
    assert len(c.get(path).json()["alerts"])==2
    assert c.get(URL+"/missing").status_code==404


@pytest.mark.parametrize("action",["isolate","restrict"])
def test_virtual_recovery(cases,action):
    c,p=cases
    case=c.post(URL,json=p).json()
    path=URL+"/"+case["id"]
    detail=c.get(path).json()
    alert=next(a for a in detail["alerts"] if a["device_id"]!=case["device_id"])
    device=alert["device_id"]
    endpoint=BASE+"responses"
    payload=dict(source="simulation",confirmed=True,reason="Review lab exercise",device_id=device,
                 alert_id=alert["id"],incident_id=case["id"],version=0,action=action)
    def post(**changes):
        return c.post(endpoint,json=payload|changes)
    for changes in [dict(source="real_local"),dict(device_id="pc-01"),dict(device_id="missing"),
                    dict(confirmed=False),dict(confirmed=1),dict(reason=" "),dict(incident_id="bad"),
                    dict(alert_id="bad"),dict(action="invalid")]:
        assert post(**changes).status_code==422
    assert c.post(endpoint,json=payload,headers={"Origin":"https://example.org"}).status_code==403
    assert post(action="restore").status_code==409
    for step in ["acknowledge",action,"review","restore"]:
        result=post(action=step)
        assert result.status_code==201,result.text
        row=result.json()
        assert row["device_id"]==device and row["outcome"]=="completed"
        assert c.get(endpoint+"/"+row["id"]).json()==row
        assert post(action=step).status_code==409
        payload["version"]=row["version"]
        assert post(action=step).status_code==409
        if step==action:
            assert post(action="restore").status_code==409
            assert models.initialize() is None
            assert c.get(BASE+"devices/"+device+"/response-status").json()==row
            assert c.get(endpoint+"?overview=true").json()["states"][device]==row
        if step=="review":
            assert row["reviewed"] and row["resulting"]!="normal"
    assert row["resulting"]=="normal"
    assert c.get(endpoint+"?limit=1&offset=1").json()["items"][0]["action"]=="review"
    assert c.get(endpoint,params=dict(incident_id=case["id"],action=action)).json()["total"]==1
    after=c.get(path).json()
    assert after["status"]=="open"
    updated=next(a for a in after["alerts"] if a["id"]==alert["id"])
    assert updated==alert|{"status":"acknowledged"}
    with closing(database.get_connection()) as db:
        assert db.execute("SELECT COUNT(*) FROM security_audit_logs WHERE action_id IS NOT NULL").fetchone()[0]==4
        models.verify(db)
