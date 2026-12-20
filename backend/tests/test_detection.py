"""Phase 24 tests. The application lifespan stays off and every DB is temporary."""
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from uuid import uuid4
import json

import pytest
from fastapi.testclient import TestClient

import database
from main import app
from security import detection_engine, models, repository, simulation

BASE = "/api/security"
RUN = BASE + "/detection/evaluate"
PC = "com-lab-pcs-01"


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(database, "DATA_DIR", tmp_path)
    monkeypatch.setattr(database, "DB_PATH", tmp_path / "isolated.db")
    database.init_db()
    models.initialize()
    return TestClient(app, client=("127.0.0.1", 1234), headers={"Origin":"http://localhost:5173"})


def historical(scenario="resource", value=96, device=PC, source="simulation", **override):
    item = simulation.CATALOG[scenario]
    key = str(uuid4())
    evidence = dict(synthetic=True, scenario_id=scenario, session_id=str(uuid4()), sequence=1,
                    metric=item.metric, value=value) | override
    with closing(database.get_connection()) as db, db:
        stamp = "2026-12-20T12:00:00Z"
        db.execute("INSERT INTO security_events VALUES (?,?,?,?,?,?)",
                   (key, source, stamp, device, item.category, "Fixture"))
        if value is not None:
            db.execute("INSERT INTO security_evidence VALUES (?,?,?,?,?,?)",
                       (str(uuid4()),source,stamp,device,key,json.dumps(evidence)))
    return key


@pytest.mark.parametrize("scenario,value,rule", [
    ("authentication",8,"NG-001"), ("malware",1,"NG-002"), ("network",220,"NG-003"),
    ("policy",2,"NG-004"), ("configuration",1,"NG-005"), ("resource",95,"NG-006"),
    ("outbound",350,"NG-007")])
def test_match_and_repeat(client, scenario, value, rule):
    event = historical(scenario, value)
    outcome, = client.post(RUN,json={}).json()
    assert outcome["outcome"] == "matched" and outcome["event_id"] == event
    assert client.post(RUN,json={}).json() == []
    assert models.initialize() is None
    assert client.get(BASE+"/rules").json()["total"] == 7
    response = client.get(BASE+"/alerts",params=dict(category=simulation.CATALOG[scenario].category,
                                                     source="simulation", device_id=PC,limit=1)).json()
    alert, = response["items"]
    assert alert["rule_id"] == rule and alert["rule_version"] == 1 and alert["evidence_id"]
    assert alert["risk_status"] == "unclassified" and "does not establish compromise" in alert["explanation"]
    assert alert["timestamp"].endswith("Z") and alert["id"] == outcome["alert_id"]
    assert client.get(BASE+"/alerts?source=real_local").json()["total"] == 0
    status = client.get(BASE+f"/devices/{PC}/status").json()
    assert status["active_alerts"] == 1 and status["assessment"] == "unassessed"
    assert repository.summary().open_incidents == 0


def test_rejections(client):
    historical("benign",5)
    historical(value=94)
    historical(value=None)
    historical(value="96")
    historical(value=101)
    historical(device="missing")
    historical(device="pc-01")
    historical(metric="ram")
    historical(synthetic=False)
    historical(synthetic=1)
    historical(source="real_local", device="pc-01")
    for limit in (0,51,True,"1"):
        assert client.post(RUN,json={"limit":limit}).status_code == 422
    rows = client.post(RUN,json={"limit":3}).json()
    assert len(rows) == 3
    rows.extend(client.post(RUN,json={}).json())
    states = [r["outcome"] for r in rows]
    assert states.count("benign")==1 and states.count("invalid")==7 and states.count("ambiguous")==2
    assert client.get(BASE+"/detection/health").json() == dict(processed=10, pending=0, generated_alerts=0,enabled_rules=7)


def test_disabled(client):
    with closing(database.get_connection()) as db, db:
        db.execute("UPDATE security_rules SET status='disabled' WHERE id='NG-006'")
    models.initialize()
    historical()
    assert client.post(RUN,json={}).json()[0]["outcome"] == "disabled"
    assert not repository.summary().active_alerts


def test_concurrent_processing(client):
    historical()
    with ThreadPoolExecutor(2) as pool:
        outcomes = list(pool.map(detection_engine.process,[10,10]))
    assert sum(map(len,outcomes)) == repository.summary().active_alerts == 1


def test_auto(client):
    result = client.post(BASE+"/simulation/events", json=dict(scenario_id="malware",device_id=PC,count=2)).json()
    assert result["matched"] == 2 and set(result["outcomes"].values()) == {"matched"}
    assert client.post(RUN,json={}).json() == []
    assert repository.summary().active_alerts == 2
