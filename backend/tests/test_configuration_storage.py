from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from datetime import datetime, timezone
from threading import Barrier

import pytest
from fastapi.testclient import TestClient

import database
from lab import configuration_repository as repo
from lab.configurations import DuplicateIP, get_default
from main import app

PC = "com-lab-pcs-01"
OTHER = "com-lab-pcs-02"
FREE = "192.168.31.99"
URL = "/api/virtual/configurations"
ORIGIN = "http://localhost:5173"


@pytest.fixture(autouse=True)
def isolated(tmp_path, monkeypatch):
    monkeypatch.setattr(database, "DATA_DIR", tmp_path)
    monkeypatch.setattr(database, "DB_PATH", tmp_path / "virtual.db")
    database.init_db()


@pytest.fixture
def client():
    # Do not enter the app lifespan, which starts real monitoring.
    session = TestClient(app, client=("127.0.0.1", 50100), headers={"origin": ORIGIN})
    yield session
    session.close()


def rows(table):
    with closing(database.get_connection()) as db:
        return [tuple(row) for row in db.execute(f"SELECT * FROM {table}")]


def test_initialization_and_monitoring():
    database.save_measurements([dict(device_id="sample", name="Sample", ip="127.0.0.1",
                                     status="online", latency_ms=1, source="simulation",
                                     checked_at=datetime.now(timezone.utc).isoformat(), reason=None)])
    tables = ["monitoring_samples", "device_measurements"]
    before = [rows(table) for table in tables]
    assert all(before)
    assert repo.get_overrides() == {}
    assert len(repo.get_configs()) == 68
    assert repo.get_config(PC) == get_default(PC)
    repo.update_config(PC, {"enabled": False})
    database.init_db()
    assert not repo.get_config(PC).enabled
    repo.reset_config(PC)
    assert before == [rows(table) for table in tables]


def test_partial_updates_reopen_and_reset():
    repo.update_config(PC, {"name": "  Desk  ", "enabled": False})
    repo.update_config(PC, {"vlan_id": 100})
    assert repo.get_overrides()[PC] == {"name": "Desk", "enabled": False, "vlan_id": 100}
    timestamp = rows("virtual_device_configs")[0][2]
    assert datetime.fromisoformat(timestamp).tzinfo == timezone.utc
    repo.update_config(OTHER, {"enabled": False})
    assert repo.reset_config(PC) == get_default(PC)
    assert repo.get_overrides() == {OTHER: {"enabled": False}}


def test_optional_null_distinct_from_omission(client):
    path = URL + "/core-switch"
    mask = "255.255.0.0"
    assert client.patch(path, json={"subnet_mask": mask}).status_code == 200
    client.patch(path, json={"name": "Core"})
    assert repo.get_config("core-switch").subnet_mask == mask
    assert client.patch(path, json={"subnet_mask": None}).status_code == 200
    assert repo.get_overrides()["core-switch"]["subnet_mask"] is None


def test_rollback_and_reset_conflict(client):
    repo.update_config(PC, {"ip_address": FREE})
    repo.update_config(OTHER, {"ip_address": get_default(PC).ip_address})
    before = rows("virtual_device_configs")
    with pytest.raises(ValueError):
        repo.update_config(PC, {"name": "Rejected", "enabled": 1})
    with pytest.raises(DuplicateIP):
        repo.update_config(OTHER, {"ip_address": FREE})
    result = client.post(f"{URL}/{PC}/reset")
    assert result.status_code == 409 and "Duplicate IP" in result.json()["detail"]
    assert rows("virtual_device_configs") == before


def test_competing_writers():
    barrier = Barrier(2)

    def claim(key):
        barrier.wait(timeout=5)
        try:
            repo.update_config(key, {"ip_address": FREE})
            return "saved"
        except DuplicateIP:
            return "conflict"

    with ThreadPoolExecutor(max_workers=2) as pool:
        assert sorted(pool.map(claim, [PC, OTHER])) == ["conflict", "saved"]
    assert len(repo.get_overrides()) == 1
    assert sum(c.ip_address == FREE for c in repo.get_configs().values()) == 1


def test_reads_and_writes(client):
    data = client.get(URL).json()
    assert data["source"] == "simulation" and len(data["configurations"]) == 68
    path = f"{URL}/{PC}"
    detail = client.get(path).json()
    assert detail["configuration"]["device_id"] == PC
    assert "enabled" in detail["editable_fields"]
    assert detail["source"] == "simulation"
    saved = client.patch(path, json={"enabled": False, "name": "Desk"})
    assert saved.status_code == 200
    assert saved.json() == client.get(path).json()
    assert saved.json()["configuration"]["enabled"] is False
    assert client.post(path + "/reset").json() == detail


@pytest.mark.parametrize("key, patch, code", [
    ("unknown", {"enabled": True}, 404),
    (PC, {"ip_address": "bad"}, 422),
    (PC, {"ip_address": "192.168.31.11"}, 409),
    (PC, {"subnet_mask": "255.0.255.0"}, 422),
    (PC, {"subnet_mask": None}, 422),
    (PC, {"vlan_id": 4095}, 422),
    (PC, {"enabled": "false"}, 422),
    (PC, {"device_id": OTHER}, 422),
    (PC, {}, 422),
    ("internet-01", {"enabled": False}, 422),
    ("com-lab-pcs", {"name": "Group"}, 422),
])
def test_structured_errors(client, key, patch, code):
    response = client.patch(f"{URL}/{key}", json=patch)
    assert response.status_code == code and response.json()["detail"]
    assert repo.get_overrides() == {}


def test_unknown_and_read_only(client):
    assert client.get(URL + "/missing").status_code == 404
    assert client.post(URL + "/missing/reset").status_code == 404
    for key in ("internet-01", "com-lab-pcs"):
        assert client.post(f"{URL}/{key}/reset").status_code == 422


@pytest.mark.parametrize("raw", ["broken", "[]", '{"enabled":1}', '{"ip_address":"192.168.31.11"}'])
def test_invalid_storage_is_preserved(client, raw):
    with closing(database.get_connection()) as db, db:
        db.execute("INSERT INTO virtual_device_configs VALUES (?, ?, ?)",
                   (PC, raw, datetime.now(timezone.utc).isoformat()))
    before = rows("virtual_device_configs")
    assert client.get(URL).status_code == 500
    assert client.patch(f"{URL}/{PC}", json={"enabled": True}).status_code == 500
    assert client.post(f"{URL}/{PC}/reset").status_code == 500
    assert rows("virtual_device_configs") == before


def test_sql_error_rolls_back(client):
    with closing(database.get_connection()) as db:
        db.execute("""CREATE TRIGGER fail_write AFTER INSERT ON virtual_device_configs
                      BEGIN SELECT RAISE(FAIL, 'private error'); END""")
    response = client.patch(f"{URL}/{PC}", json={"name": "Change"})
    assert response.status_code == 500 and "private error" not in response.text
    assert repo.get_overrides() == {}


def test_dashboard_policy(client):
    path = f"{URL}/{PC}"
    for method in ("PATCH", "POST"):
        result = client.options(path, headers={"Access-Control-Request-Method": method})
        assert result.status_code == 200
    client.headers.pop("origin")
    assert client.patch(path, json={"enabled": False}).status_code == 403
    assert client.post(path + "/reset", headers={"origin": "https://example.org"}).status_code == 403
    remote = TestClient(app, client=("192.0.2.1", 5000), headers={"origin": ORIGIN})
    assert remote.patch(path, json={"enabled": False}).status_code == 403
    remote.close()
    assert repo.get_overrides() == {}
