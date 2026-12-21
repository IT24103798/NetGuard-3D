"""Read-only overview and record filters against isolated SQLite fixtures."""
from contextlib import closing
from datetime import datetime, timezone
import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

import database
import integration
from main import app
from security import event_service, models

BASE = "/api/security/"
PC = "com-lab-pcs-01"


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(database,"DATA_DIR",tmp_path)
    monkeypatch.setattr(database,"DB_PATH",tmp_path/"soc.db")
    database.init_db()
    models.initialize()
    return TestClient(app,client=("127.0.0.1",1000),headers={"Origin":"http://localhost:5173"})


def batch(client, device=PC, scenario="malware", count=3):
    result = client.post(BASE+"simulation/events",json=dict(device_id=device,scenario_id=scenario,count=count,seed=2))
    assert result.status_code == 201
    return result.json()


@pytest.mark.parametrize("period,buckets",[("24h",24),("7d",7),("30d",30),("all",24)])
def test_snapshot(client,period,buckets):
    batch(client)
    batch(client,"dns-server","benign",2)
    event_service.record(dict(device_id="pc-01",source="real_local",timestamp=datetime.now(timezone.utc),
                              description="Local fixture",category="Inventory"))
    with closing(database.get_connection()) as db,db:
        db.execute("UPDATE security_alerts SET status='resolved' WHERE rowid=1")
        db.execute("UPDATE security_alerts SET status='acknowledged' WHERE rowid=2")
        db.execute("UPDATE security_events SET timestamp='2000-01-01T00:00:00Z' WHERE rowid=5")
        db.execute("INSERT INTO security_incidents VALUES ('i','simulation',?,?,'Sample','open')",
                   (datetime.now(timezone.utc).isoformat().replace("+00:00","Z"),PC))
    for source in ("simulation","real_local",None):
        params = {"period":period}
        if source:
            params["source"]=source
        result=client.get(BASE+"overview",params=params).json()
        assert len(result["activity"])==buckets
        summary=result["summary"]
        simulation = source!="real_local"
        assert result["identities"]==sum(not source or d.data_source==source for d in integration.devices())
        assert summary["events"]==sum(a["events"] for a in result["activity"])==(
            (4+int(period=="all") if simulation else 0)+int(source!="simulation"))
        assert summary["active_alerts"]==sum(a["alerts"] for a in result["activity"])==(2 if simulation else 0)
        assert result["categories"]==({"Malware indicator":2} if simulation else {})
        assert summary["open_incidents"]==int(simulation)
        assert sum(summary[k+"_alerts"] for k in ("critical","high","medium","low","unclassified"))==summary["active_alerts"]
        assert all(not source or r["source"]==source for r in result["recent_events"]+result["recent_alerts"])
        assert len(result["recent_alerts"])==summary["active_alerts"]
        assert summary["events"]==client.get(BASE+"events",params=params).json()["total"]
        assert summary["active_alerts"]==client.get(BASE+"alerts",params=params|{"status":"outstanding"}).json()["total"]


def test_records(client):
    batch(client,count=10)
    batch(client,"dns-server")
    batch(client,PC,"benign")
    with closing(database.get_connection()) as db,db:
        db.execute("UPDATE security_alerts SET status='resolved' WHERE rowid=1")
    def get(path,**args):
        return client.get(BASE+path,params=args).json()
    assert get("events",search="BEniGn")["total"]==3
    options = get("events",options=True,device_id="dns-server")
    assert options["devices"]==[PC,"dns-server"]
    assert options["categories"]==["Malware indicator","Normal benign activity"]
    assert get("alerts",source="real_local",options=True)["devices"]==[]
    assert get("alerts",search="NG-002",device_id=PC,status="active")["total"]==9
    assert get("alerts",search="%")["total"]==0
    assert get("alerts",status="resolved")["total"]==1
    assert get("alerts",source="real_local")["total"]==0
    assert get("events",category="Normal benign activity")["items"][0]["outcome"]=="benign"
    assert get("events",device_id="dns-server")["items"][0]["outcome"]=="matched"
    first=get("alerts",limit=10,sort="risk_desc")["items"]
    last=get("alerts",limit=10,offset=10,sort="risk_desc")["items"]
    assert len({r["id"] for r in first+last})==13
    assert first[-1]["risk_score"]>=last[0]["risk_score"]
    assert first[0]["rule_name"] and first[0]["rule_description"]
    assert get("summary",priority_limit=1,priority_offset=1)["priority_total"]==2
    assert sum(d["active_alerts"] for d in get("summary")["priority_devices"])==12
    assert get("detection/health")["processed"]==16


def test_unavailable_inventory_and_empty(client,monkeypatch):
    def unavailable():
        raise HTTPException(503)
    monkeypatch.setattr(integration,"devices",unavailable)
    result=client.get(BASE+"overview").json()
    assert result["identities"] is None and result["health"]["integration"]=="unavailable"
    assert result["summary"]["events"]==0 and result["categories"]=={}
    assert client.post(BASE+"overview").status_code==405
    assert client.get(BASE+"overview",headers={"Origin":"https://example.org"}).status_code==403
    for path in ("overview?period=year","alerts?status=fake","events?search="+"x"*129,"summary?priority_limit=0"):
        assert client.get(BASE+path).status_code==422
