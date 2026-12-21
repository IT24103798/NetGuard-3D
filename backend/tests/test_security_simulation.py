"""Only temporary SQLite databases receive generated records."""
from contextlib import closing
from datetime import datetime, timedelta
import sqlite3

import pytest
from fastapi.testclient import TestClient

import database
from main import app
from lab import configuration_repository
from security import models, repository, simulation, event_service

BASE = "/api/security"
SIM = BASE + "/simulation"
URL = SIM + "/events"
PC = "com-lab-pcs-40"
BODY = {"scenario_id":"benign", "device_id":PC, "seed":12}


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(database, "DATA_DIR", tmp_path)
    monkeypatch.setattr(database, "DB_PATH", tmp_path / "simulation.db")
    database.init_db()
    models.initialize()
    return TestClient(app, client=("127.0.0.1", 4000), headers={"Origin":"http://localhost:5173"})


@pytest.mark.parametrize("scenario", list(simulation.CATALOG))
def test_scenario(client, scenario):
    body = BODY | dict(scenario_id=scenario, count=3)
    response = client.post(URL, json=body)
    assert response.status_code == 201
    first = response.json()
    second = client.post(URL, json=body).json()
    assert first["session_id"] != second["session_id"]
    assert len(set(first["event_ids"] + second["event_ids"])) == 6
    values = []
    for batch in (first, second):
        samples = [client.get(f"{URL}/{key}/evidence").json() for key in batch["event_ids"]]
        assert all(s["session_id"] == batch["session_id"] and s["synthetic"] for s in samples)
        assert [s["sequence"] for s in samples] == [1,2,3]
        values.append([s["value"] for s in samples])
    assert values[0] == values[1]
    assert models.initialize() is None
    category = simulation.CATALOG[scenario].category
    page = client.get(BASE + "/events", params=dict(device_id=PC, category=category, source="simulation")).json()
    assert page["total"] == 6
    for row in page["items"]:
        assert row["category"] == category and row["source"] == "simulation"
        assert datetime.fromisoformat(row["timestamp"]).utcoffset() == timedelta(0)
    for params in (dict(device_id="dns-server"), dict(category="absent"), dict(source="real_local")):
        assert client.get(BASE + "/events", params=params).json()["total"] == 0
    matches = first["matched"] + second["matched"]
    totals = repository.summary()
    assert totals.events == 6 and totals.active_alerts == matches and totals.open_incidents == 0
    assert sum((totals.low_alerts,totals.medium_alerts,totals.high_alerts,totals.critical_alerts)) == matches
    if scenario == "benign":
        assert matches == 0
    with closing(database.get_connection()) as db:
        for table in ("incidents","response_actions","audit_logs"):
            assert db.execute(f"SELECT count(*) FROM security_{table}").fetchone()[0] == 0


@pytest.mark.parametrize("change", [
    {"scenario_id":"invalid"}, {"device_id":"pc-01"}, {"device_id":"missing"},
    {"device_id":"com-lab-pcs"}, {"device_id":"eng-lab-pcs"}, {"device_id":"internet-01"},
    {"count":0}, {"count":11}, {"count":True}, {"count":"2"}, {"seed":-1},
    {"seed":2**32}, {"source":"real_local"}, {"evidence":{}},
])
def test_invalid(client, change):
    assert client.post(URL, json=BODY | change).status_code == 422
    assert repository.summary().events == 0


def test_inventory_and_access(client):
    devices = client.get(SIM + "/devices").json()
    assert len(client.get(SIM + "/scenarios").json()) == 8
    assert all(d["data_source"] == "simulation" for d in devices)
    assert {f"com-lab-pcs-{i:02}" for i in range(1,41)} <= {d["device_id"] for d in devices}
    configuration_repository.update_config(PC, {"enabled":False})
    assert client.post(URL, json=BODY).status_code == 422
    assert client.post(URL, json=BODY, headers={"Origin":"https://example.org"}).status_code == 403
    assert client.post(URL, json=BODY | dict(device_id="dns-server",count=10)).json()["count"] == 10
    assert client.get(URL + "/missing/evidence").status_code == 404
    key = event_service.record(dict(device_id="pc-01",source="real_local",timestamp="2026-12-20T01:00:00Z",
                                    category="test",description="Fixture",evidence={"internal":True}))
    assert client.get(f"{URL}/{key}/evidence").status_code == 404


def test_atomic_failure(client, monkeypatch):
    insert = repository._insert
    def fail_second(db, event):
        if event.evidence["sequence"] == 2:
            raise sqlite3.IntegrityError()
        insert(db, event)
    monkeypatch.setattr(repository, "_insert", fail_second)
    assert client.post(URL, json=BODY | {"count":2}).status_code == 503
    assert repository.summary().events == 0
    with closing(database.get_connection()) as db:
        assert db.execute("SELECT count(*) FROM security_evidence").fetchone()[0] == 0
