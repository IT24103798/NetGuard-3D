from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

import database
import integration as api
from main import app

BASE = "/api/integration"
PC = "com-lab-pcs-01"


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(database, "DATA_DIR", tmp_path)
    monkeypatch.setattr(database, "DB_PATH", tmp_path / "isolated.db")
    database.init_db()
    monkeypatch.setattr(api, "get_devices", lambda: [
        dict(device_id="pc-01", name="Local Computer", type="Workstation", ip="127.0.0.1"),
        dict(device_id="interface-01", name="private-name", type="Interface", ip="192.0.2.1")])
    monkeypatch.setattr(api.monitoring_service, "get_results", lambda: [])
    monkeypatch.setattr(api.resource_sampler, "snapshot", lambda: None)
    return TestClient(app, client=("127.0.0.1", 1234), headers={"Origin": "http://localhost:5173"})


def test_inventory_preservation_and_compatibility(client):
    api.repository.update_config(PC, {"enabled": False, "name": "Saved"})
    before = database.DB_PATH.read_bytes()
    devices = client.get(BASE + "/devices").json()
    lookup = {d["device_id"]: d for d in devices}
    assert len(lookup) == len(devices) == 70
    assert sum(d["represented_pc_count"] for d in devices) == 105
    assert lookup["com-lab-pcs"]["represented_pc_count"] == 0
    assert lookup[PC]["availability_status"] == "disabled"
    assert lookup[PC]["device_name"] == "Saved"
    assert lookup[PC]["parent_device_id"] == "com-lab-pcs"
    legacy = client.get("/api/lab/computers").json()["computers"]
    assert [d["id"] for d in legacy] == [f"com-lab-pcs-{i:02}" for i in range(1, 41)]
    assert all(d["id"] in lookup for d in legacy)
    assert client.get("/api/lab/stats").json()["total_pcs"] == 105
    assert client.get("/api/health").status_code == 200
    assert client.get(BASE + "/telemetry").status_code == 200
    assert database.DB_PATH.read_bytes() == before


def test_access_missing_and_unknown(client):
    assert client.get(BASE + "/devices", headers={"origin": "https://example.org"}).status_code == 403
    for suffix in ("", "/telemetry"):
        assert client.get(BASE + "/devices/unknown" + suffix).status_code == 404
    assert client.post(BASE + "/telemetry").status_code == 405
    response = client.get(BASE + "/devices/pc-01/telemetry")
    assert response.headers["cache-control"] == "no-store"
    assert response.json()["probe"]["freshness"] == "unavailable"
    assert "resources.cpu_percent" in response.json()["missing_metrics"]
    assert client.get(BASE + "/capabilities").json()["schema_version"] == "1.0"


def test_real_caches_and_separation(client, monkeypatch):
    now = datetime.now(timezone.utc)
    monkeypatch.setattr(api.monitoring_service, "get_results", lambda: [
        dict(device_id="pc-01", source="real", ip="127.0.0.1", status="online",
             latency_ms=0.5, checked_at=now.isoformat())])
    sample = dict(source="local", measured_at_utc=now, uptime_seconds=123,
                  cpu=dict(percent=92, physical_cores=4, logical_processors=8),
                  ram=None, swap=None, disk=None, interfaces=[
                      dict(name="private-name", up=True, rx_bytes=1, tx_bytes=1,
                           tx_bytes_per_second=125000, rx_bytes_per_second=250000)])
    monkeypatch.setattr(api.resource_sampler, "snapshot", lambda: sample)
    response = client.get(BASE + "/telemetry")
    assert "private-name" not in response.text and "192.0.2.1" not in response.text
    host, nic, *virtual = response.json()
    assert host["probe"]["measured_at_utc"].endswith("Z")
    assert host["network"]["latency_ms"] == 0.5
    assert host["resources"]["warnings"] == ["High CPU usage"]
    assert host["security_severity"] is None
    assert nic["network"]["throughput_mbps"] == 3
    assert nic["network"]["upload_mbps"] == 1
    for row in virtual:
        assert row["device"]["data_source"] == "simulation"
        assert all(v is None for v in row["resources"].values())
        assert all(v is None for v in row["network"].values())
    sample["cpu"]["percent"] = 101
    assert api.telemetry("pc-01").resources.cpu_percent is None
    sample["measured_at_utc"] = now - timedelta(seconds=20)
    stale = api.telemetry("pc-01")
    assert stale.resource_sample.freshness == "stale"
    assert stale.resources.cpu_cores is None


def test_invalid_ranges_and_dates():
    for value in (-1, 101, float("nan"), float("inf"), True, "4"):
        with pytest.raises(ValidationError):
            api.Network(packet_loss_percent=value)
    now = datetime.now(timezone.utc)
    for bad in ("invalid", now.replace(tzinfo=None), now + timedelta(seconds=1)):
        assert api.clock(bad, now).freshness == "unavailable"
    with pytest.raises(ValidationError):
        api.Resources(cpu_cores=0)


def test_read_only_contract_and_bulk_query_budget(client, monkeypatch):
    paths = client.get("/openapi.json").json()["paths"]
    routes = {name: set(methods) for name, methods in paths.items() if name.startswith(BASE)}
    assert routes == {BASE + suffix: {"get"} for suffix in (
        "/devices", "/devices/{device_id}", "/devices/{device_id}/telemetry",
        "/telemetry", "/capabilities")}
    statements = []
    connect = database.get_connection

    def traced():
        connection = connect()
        connection.set_trace_callback(statements.append)
        return connection

    monkeypatch.setattr(database, "get_connection", traced)
    assert client.get(BASE + "/devices/pc-01/telemetry").is_success
    assert not statements
    for _ in range(3):
        assert client.get(BASE + "/telemetry").is_success
    assert len(statements) == 3
    assert all(sql.startswith("SELECT") and "virtual_device_configs" in sql for sql in statements)


def test_stale_probe_and_sampler_expiry(client, monkeypatch):
    now = datetime.now(timezone.utc)
    probe = dict(device_id="pc-01", source="real", ip="127.0.0.1", status="online",
                 checked_at=now - timedelta(seconds=20), latency_ms=1)
    monkeypatch.setattr(api.monitoring_service, "get_results", lambda: [probe])

    def expired():
        raise TimeoutError

    monkeypatch.setattr(api.resource_sampler, "snapshot", expired)
    row = client.get(BASE + "/devices/pc-01/telemetry").json()
    assert row["device"]["availability_status"] == "unknown"
    assert row["network"]["latency_ms"] is None
    assert row["probe"]["freshness"] == "stale"
    assert row["resource_sample"]["freshness"] == "unavailable"
    assert api.clock(now - timedelta(seconds=api.MAX_AGE), now).freshness == "stale"


def test_reject_impossible_resource_usage():
    result = api.host_resources({"ram": {"total_bytes": 16, "used_bytes": 17},
                                 "disk": {"used_bytes": -1}, "uptime_seconds": -1})
    assert result.ram_used_bytes is result.storage_used_bytes is result.uptime_seconds is None
