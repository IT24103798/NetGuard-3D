"""Security fixtures are written only under pytest's temporary directory."""
from contextlib import closing
import json
import sqlite3

import pytest
from fastapi.testclient import TestClient

import database
from main import app
from security import event_service, models, repository

BASE = "/api/security"
PC = "com-lab-pcs-01"
INPUT = dict(id="test-id", device_id=PC, source="simulation", category="inventory",
             description=" Test record ", timestamp="2026-12-20T05:30:00+05:30",
             evidence={"reading": {"value": 1}})


@pytest.fixture(autouse=True)
def isolated(tmp_path, monkeypatch):
    monkeypatch.setattr(database, "DATA_DIR", tmp_path)
    monkeypatch.setattr(database, "DB_PATH", tmp_path / "test.db")
    database.init_db()


@pytest.fixture
def client():
    models.initialize()
    return TestClient(app, client=("127.0.0.1", 4000), headers={"Origin": "http://localhost:5173"})


def test_preservation_and_restore(tmp_path):
    with closing(database.get_connection()) as db, db:
        db.execute("INSERT INTO monitoring_samples VALUES (1,'2026-01-01T00:00:00Z',1,1,0,0,1)")
    backup = models.initialize()
    assert backup.parent.parent == tmp_path
    assert models.initialize() is None
    with closing(sqlite3.connect(backup)) as copy, closing(sqlite3.connect(":memory:")) as restored:
        copy.backup(restored)
        models.verify(restored)
        assert restored.execute("SELECT COUNT(*) FROM monitoring_samples").fetchone()[0] == 1
        assert not restored.execute("SELECT name FROM sqlite_master WHERE name LIKE 'security_%'").fetchall()
    with closing(database.get_connection()) as db:
        models.verify(db)
        assert db.execute("SELECT COUNT(*) FROM monitoring_samples").fetchone()[0] == 1
        assert len(db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'security_%'").fetchall()) == 13


def test_backup_failure_aborts(monkeypatch):
    def fail():
        raise OSError()
    monkeypatch.setattr(models, "backup", fail)
    with pytest.raises(OSError):
        models.initialize()
    with closing(database.get_connection()) as db:
        assert not db.execute("SELECT name FROM sqlite_master WHERE name LIKE 'security_%'").fetchall()


def test_empty_read_only(client):
    paths = client.get("/openapi.json").json()["paths"]
    security = {key for key in paths if key.startswith(BASE)}
    assert len(security) == 30
    assert {k for k in security if set(paths[k]) != {"get"}} == {BASE + "/simulation/events", BASE + "/detection/evaluate", BASE + "/risk/evaluate",
        BASE+"/local/control", BASE+"/responses", BASE+"/incidents", *(BASE+"/incidents/{incident_id}/"+x for x in ("status","notes","alerts"))}
    assert set(paths[BASE + "/simulation/events"]) == {"post"}
    assert client.get(BASE + "/health").json() == dict(database="available", integration="available",
                                                       event_service="validation_only", detection_enabled=True)
    summary = client.get(BASE + "/summary").json()
    assert summary.pop("severity") == "none" and not any(summary.values())
    for endpoint in ("events", "rules", "alerts", "incidents"):
        url = BASE + "/" + endpoint
        if endpoint == "rules":
            assert client.get(url).json()["total"] == 7
        else:
            assert client.get(url).json() == dict(items=[], total=0, limit=25, offset=0)
        assert client.post(url).status_code == (422 if endpoint=="incidents" else 405)
        assert client.get(url + "?limit=101").status_code == 422
        assert client.get(url + "?offset=-1").status_code == 422
        assert client.get(url + "?source=wrong").status_code == 422
    assert client.get(BASE + "/health", headers={"Origin":"https://example.org"}).status_code == 403
    assert client.get(BASE + "/devices/unknown/status").status_code == 404
    assert client.get(BASE + f"/devices/{PC}/status").json()["assessment"] == "unassessed"


@pytest.mark.parametrize("change", [
    {"device_id": "missing"}, {"source": "real_local"}, {"source": "real"},
    {"category": "  "}, {"description": ""}, {"timestamp": "2020-01-01T00:00:00"},
    {"evidence": []}, {"evidence": {"test": float("nan")}}, {"evidence": {"big": "x"*66000}},
    {"extra": True}, {"id": " "}])
def test_invalid(client, change):
    with pytest.raises(ValueError):
        event_service.record(INPUT | change)
    assert repository.summary().events == 0


def test_records_and_relationships(client):
    assert event_service.record(INPUT) == "test-id"
    event_service.record(INPUT | dict(id="local", device_id="pc-01", source="real_local"))
    assert models.initialize() is None
    with pytest.raises(repository.Unavailable):
        event_service.record(INPUT)
    with closing(database.get_connection()) as db, db:
        assert json.loads(db.execute("SELECT payload FROM security_evidence WHERE event_id='test-id'").fetchone()[0]) == INPUT["evidence"]
        stamp = "2026-12-20T00:00:00.000000Z"
        db.execute("INSERT INTO security_rules VALUES ('r','simulation',?,'Test','draft')", (stamp,))
        db.execute("INSERT INTO security_incidents VALUES ('i','simulation',?,?,'Test','open')", (stamp, PC))
        sql = "INSERT INTO security_alerts VALUES (?, ?, ?, ?, 'test-id','r','i','critical',?)"
        for source, status in [("real_local","active"), ("simulation","invalid")]:
            with pytest.raises(sqlite3.IntegrityError):
                db.execute(sql, ("bad", source, stamp, PC, status))
        db.execute(sql, ("a", "simulation", stamp, PC, "active"))
        db.execute(sql, ("b", "simulation", stamp, PC, "resolved"))
    for name in ("events", "rules", "alerts", "incidents"):
        result = client.get(BASE + "/" + name + "?source=simulation&limit=1").json()
        assert len(result["items"]) == 1
        assert result["items"][0]["source"] == "simulation"
    event = client.get(BASE + "/events?source=simulation").json()["items"][0]
    assert event["timestamp"] == "2026-12-20T00:00:00Z"
    assert event["description"] == "Test record" and "evidence" not in event
    assert client.get(BASE + "/events?limit=1&offset=1").json()["total"] == 2
    totals = client.get(BASE + "/summary?source=simulation").json()
    assert totals["events"] == totals["active_alerts"] == totals["open_incidents"] == 1
    assert totals["unclassified_alerts"] == 1 and totals["critical_alerts"] == 0
    assert totals["risk_score"] is None
    assert client.get(BASE + "/devices/pc-01/status").json()["active_alerts"] == 0
    assert client.get(BASE + f"/devices/{PC}/status").json()["unclassified_alerts"] == 1


def test_error_handling(client):
    with closing(database.get_connection()) as db:
        db.execute("DROP TABLE security_alerts")
    assert client.get(BASE + "/health").json()["database"] == "unavailable"
    response = client.get(BASE + "/summary")
    assert response.status_code == 503 and "sqlite" not in response.text
