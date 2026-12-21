from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
import sqlite3

import pytest
from fastapi.testclient import TestClient

import database
from main import app
from security import models, risk_engine as risk, repository

BASE = "/api/security"
PC = "com-lab-pcs-01"
BACKFILL = BASE + "/risk/evaluate"


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(database, "DATA_DIR", tmp_path)
    monkeypatch.setattr(database, "DB_PATH", tmp_path / "risk.db")
    database.init_db()
    models.initialize()
    return TestClient(app, client=("127.0.0.1", 3000), headers={"Origin":"http://localhost:5173"})


def generate(client, scenario="malware", device=PC, count=1):
    response = client.post(BASE+"/simulation/events",json={
        "scenario_id":scenario, "device_id":device, "count":count, "seed":0})
    assert response.status_code == 201 and response.json()["matched"] == count


def alerts(client, **params):
    return client.get(BASE+"/alerts", params=params).json()["items"]


@pytest.mark.parametrize("number,label", [(0,"none"),(1,"low"),(29,"low"),(30,"medium"),
    (59,"medium"),(60,"high"),(79,"high"),(80,"critical"),(100,"critical"),(None,"unclassified")])
def test_boundaries(number,label):
    assert risk.classify(number) == label


@pytest.mark.parametrize("value", [-1,101,True,"20",2.5,float("nan")])
def test_invalid(value):
    with pytest.raises(ValueError):
        risk.classify(value)
    with pytest.raises(ValueError):
        risk.Inputs(indicator=40,evidence=value,device=10,frequency=10)


def test_weights():
    inputs = risk.Inputs(indicator=95,evidence=75,device=35,frequency=0)
    score,parts = risk.calculate(inputs)
    assert score == 64 and parts.evidence.contribution == 18.75
    assert risk.calculate(inputs,risk.Weights(indicator=100,evidence=0,device=0,frequency=0))[0] == 95
    with pytest.raises(ValueError):
        risk.Weights(indicator=30,evidence=25,device=20,frequency=15)


def test_batch_frequency_and_idempotence(client):
    generate(client,count=5)
    first = alerts(client)
    assert all(item["factors"]["frequency"]["value"] == 0 for item in first)
    assert all(item["model_version"] == risk.VERSION and item["scored_at"].endswith("Z") for item in first)
    generate(client)
    latest = alerts(client)[0]
    assert latest["factors"]["frequency"]["value"] == 25
    assert models.initialize() is None
    assert client.post(BACKFILL,json={}).json()["evaluated"] == 0
    assert alerts(client)[0] == latest
    for _ in range(5):
        generate(client)
    assert alerts(client)[0]["factors"]["frequency"]["value"] == 100
    assert repository.summary().risk_score == max(a["risk_score"] for a in alerts(client))


def test_aggregation_resolution_and_sort(client):
    generate(client,"resource")
    generate(client)
    generate(client,device="dns-server")
    ascending = alerts(client,sort="risk_asc")
    assert ascending[::-1] == alerts(client,sort="risk_desc")
    assert ascending[0]["severity"] == "low"
    assert len(alerts(client,severity="low")) == 1
    assert repository.summary().priority_devices[0].device_id == "dns-server"
    url = BASE + f"/devices/{PC}/status"
    assert client.get(url).json()["risk_score"] == ascending[1]["risk_score"]
    with closing(database.get_connection()) as db,db:
        db.execute("UPDATE security_alerts SET status='resolved' WHERE id=?", (ascending[1]["id"],))
        db.execute("UPDATE security_alerts SET status='acknowledged' WHERE id=?", (ascending[0]["id"],))
    current = client.get(url).json()
    assert current["risk_score"] == ascending[0]["risk_score"] and current["assessment"]=="unassessed"
    assert current["severity"]=="low" and current["active_alerts"]==1
    with closing(database.get_connection()) as db,db:
        db.execute("UPDATE security_alerts SET status='resolved' WHERE device_id=?", (PC,))
    current = client.get(url).json()
    assert current["risk_score"]==0 and current["severity"]=="none" and current["assessment"]=="unassessed"
    assert len(alerts(client)) == 3
    assert client.get(BASE+"/alerts?severity=unsafe").status_code == 422
    assert client.get(BASE+"/alerts?sort=wrong").status_code == 422


def test_backfill_missing_real_and_resolved(client):
    generate(client,count=3)
    with closing(database.get_connection()) as db,db:
        db.execute("DELETE FROM security_risk_scores")
        db.execute("UPDATE security_evaluations SET evidence_id=NULL WHERE rowid=1")
        db.execute("UPDATE security_alerts SET status='resolved' WHERE rowid=3")
        stamp = "2026-12-01T00:00:00Z"
        db.execute("INSERT INTO security_events VALUES ('real','real_local',?,'pc-01','test','fixture')",(stamp,))
        db.execute("INSERT INTO security_alerts VALUES ('a','real_local',?,'pc-01','real',NULL,NULL,'critical','active')",(stamp,))
    assert repository.summary().pending_scores == 2
    for limit in [0,51,True]:
        assert client.post(BACKFILL,json={"limit":limit}).status_code == 422
    for _ in range(2):
        assert client.post(BACKFILL,json={"limit":1}).json()["evaluated"] == 1
    assert repository.summary().pending_scores == 0
    real = repository.summary("real_local")
    assert real.unclassified_alerts==1 and real.critical_alerts==0 and real.risk_score is None
    assert alerts(client,source="real_local")[0]["model_version"] is None
    missing = alerts(client,source="simulation",severity="unclassified")
    assert len(missing)==2 and all(a["risk_score"] is None and a["factors"] is None for a in missing)
    assert any("Missing" in a["risk_explanation"] for a in missing)
    assert client.post(BACKFILL,json={}).json()["evaluated"] == 0


def test_concurrent_backfill(client):
    generate(client,count=2)
    with closing(database.get_connection()) as db,db:
        db.execute("DELETE FROM security_risk_scores")
    with ThreadPoolExecutor(2) as pool:
        assert sum(result.scored for result in pool.map(risk.process,[10,10])) == 2
    assert len(alerts(client)) == 2


def test_expiry_and_invalid_evidence(client):
    generate(client)
    with closing(database.get_connection()) as db, db:
        db.execute("UPDATE security_events SET timestamp='2020-01-01T00:00:00Z'")
    generate(client)
    assert alerts(client)[0]["factors"]["frequency"]["value"] == 0
    with closing(database.get_connection()) as db, db:
        db.execute("DELETE FROM security_risk_scores")
        db.execute("UPDATE security_evidence SET payload=json_set(payload,'$.value',999)")
    assert risk.process(50).unclassified == 2
    assert repository.summary().risk_score is None


def test_phase24_upgrade(client):
    generate(client)
    with closing(database.get_connection()) as db, db:
        db.execute("DROP TABLE security_risk_scores")
        db.execute("DROP INDEX idx_risk_history")
        before = tuple(db.execute("SELECT * FROM security_alerts").fetchone())
    backup = models.initialize()
    with closing(sqlite3.connect(backup)) as original:
        models.verify(original)
        assert original.execute("SELECT * FROM security_alerts").fetchone() == before
    assert repository.summary().pending_scores == 1
    assert risk.process(1).scored == 1 and models.initialize() is None
    with closing(database.get_connection()) as db:
        models.verify(db)
        assert tuple(db.execute("SELECT * FROM security_alerts").fetchone()) == before
