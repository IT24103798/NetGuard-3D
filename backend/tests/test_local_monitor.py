from datetime import datetime,timezone,timedelta
from types import SimpleNamespace
import pytest
from fastapi.testclient import TestClient
import database
from main import app
from security import local_monitor as lm,models

BASE="/api/security/"
LOCAL=BASE+"local/"
OFF=dict(Domain=False,Private=False,Public=False)


@pytest.fixture
def client(tmp_path,monkeypatch):
    monkeypatch.setattr(database,"DATA_DIR",tmp_path)
    monkeypatch.setattr(database,"DB_PATH",tmp_path/"local.db")
    database.init_db()
    models.initialize()
    monkeypatch.setattr(lm,"monitor",lm.Monitor())
    monkeypatch.setattr(lm.monitor,"schedule",lambda delay:None)
    return TestClient(app,client=("127.0.0.1",5001),headers={"Origin":"http://localhost:5173"})


def test_controls(client,monkeypatch):
    c=client
    def control(action,interval=60):
        return c.post(LOCAL+"control",json=dict(action=action,interval=interval))
    assert not c.get(LOCAL+"health").json()["enabled"]
    assert control("refresh").status_code==409
    assert control("enable",59).status_code==422
    assert control("enable",3601).status_code==422
    assert c.post(LOCAL+"control",json={"action":"enable","target":"other"}).status_code==422
    assert c.post(LOCAL+"control",json={"action":"enable"},headers={"Origin":"https://example.org"}).status_code==403
    assert control("enable").status_code==200
    assert control("interval",120).json()["interval"]==120
    monkeypatch.setattr(lm,"collect",lambda:lm.Snapshot(system="Windows",cpu=99,ram=95))
    lm.monitor.run(0)
    result=c.get(LOCAL+"status").json()
    assert result["last_success"] and result["device_id"]=="pc-01" and result["health"]=="partial"
    assert control("refresh").status_code==429
    assert c.get(BASE+"alerts").json()["total"]==0
    def fail():
        raise PermissionError("private")
    monkeypatch.setattr(lm,"collect",fail)
    lm.monitor.run(0)
    assert c.get(LOCAL+"health").json()["health"]=="unavailable"
    assert control("disable").json()["health"]=="disabled"
    lm.monitor.run(0)
    assert c.get(LOCAL+"observations").json()["total"]==1


def test_sanitized_collection(client,monkeypatch):
    host=SimpleNamespace(device=SimpleNamespace(device_id="pc-01",data_source="real_local"),
                         resources=SimpleNamespace(cpu_percent=95,ram_percent=89))
    monkeypatch.setattr(lm.integration,"telemetry",lambda key:host)
    monkeypatch.setattr(lm.psutil,"net_io_counters",lambda:SimpleNamespace(bytes_sent=42,bytes_recv=87))
    monkeypatch.setattr(lm.platform,"system",lambda:"Linux")
    assert lm.collect().firewall=="unsupported"
    monkeypatch.setattr(lm.platform,"system",lambda:"Windows")
    monkeypatch.setattr(lm,"windows",lambda:dict(firewall={"Private":False},antivirus="restricted",
        authentication={"success":4,"failure":2,"capped":False},updates=0,secret="private"))
    sample=lm.collect()
    assert sample.firewall=="unavailable" and sample.antivirus=="restricted"
    assert sample.sent==42 and sample.authentication.failure==2 and sample.updates==0
    assert "private" not in sample.model_dump_json()
    def denied():
        raise PermissionError()
    monkeypatch.setattr(lm,"windows",denied)
    assert lm.collect().updates=="restricted"
    host.device.device_id="dns-server"
    with pytest.raises(ValueError):
        lm.collect()


def test_advisory(client):
    c=client
    now=datetime.now(timezone.utc)-timedelta(minutes=2)
    sample=lm.Snapshot(system="Windows",firewall=OFF)
    first=lm.persist(sample,now)
    assert lm.persist(sample,now+timedelta(seconds=30))==first
    assert lm.persist(sample.model_copy(update={"cpu":97}),now+timedelta(seconds=60))==first
    assert c.get(LOCAL+"observations").json()["total"]==1
    assert c.get(BASE+"events?source=simulation").json()["total"]==0
    assert c.get(BASE+"detection/health").json()["processed"]==0
    a=c.get(BASE+"alerts?source=real_local").json()["items"][0]
    assert a["device_id"]=="pc-01" and a["risk_score"] is None and a["severity"]=="unclassified"
    assert a["evidence_id"] and a["rule_id"]==lm.RULE
    case=c.post(BASE+"incidents",json=dict(title="Review",description="Check coverage",source="real_local",alert_ids=[a["id"]])).json()
    for action in ("acknowledge","isolate","restrict","review","restore"):
        for source in ("real_local","simulation"):
            assert c.post(BASE+"responses",json=dict(source=source,device_id="pc-01",incident_id=case["id"],
                alert_id=a["id"],confirmed=True,reason="test",action=action,version=0)).status_code==422
    assert c.get(BASE+"responses").json()["total"]==0
    assert c.get(BASE+"analytics/summary?source=real_local").json()["rules"]=={lm.RULE:1}
    csv=c.get(BASE+"reports/events/export?source=real_local").text
    assert "pc-01" in csv and "Domain" not in csv
    lm.persist(lm.Snapshot(system="Windows",firewall=OFF|{"Public":True}),now+timedelta(seconds=70))
    lm.persist(sample,now+timedelta(seconds=80))
    assert c.get(BASE+"alerts").json()["total"]==1
