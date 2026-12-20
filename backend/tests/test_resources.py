from datetime import timezone
from threading import Event
from types import SimpleNamespace as Info
from unittest.mock import Mock

import pytest
from fastapi.testclient import TestClient

import main
import resources as r

URL = "/api/resources/local"
ORIGIN = "http://127.0.0.1:5173"


@pytest.fixture
def host(monkeypatch):
    fake = Mock(Error=r.psutil.Error)
    fake.cpu_percent.return_value = 0
    fake.cpu_count.side_effect = lambda logical: 8 if logical else 4
    fake.virtual_memory.return_value = Info(total=100, available=15)
    fake.swap_memory.return_value = Info(total=20, used=0, free=20, percent=0)
    fake.disk_usage.return_value = Info(total=1000, used=950, free=50, percent=95)
    fake.boot_time.return_value = 50
    fake.net_if_stats.return_value = {"test": Info(isup=True)}
    fake.net_io_counters.return_value = {"test": Info(bytes_recv=100, bytes_sent=20)}
    monkeypatch.setattr(r, "psutil", fake)
    monkeypatch.setattr(r, "get_devices", lambda: [
        dict(type="Interface", name="test"), dict(type="Workstation", name="ignored")])
    monkeypatch.setattr(r, "time", Info(monotonic=Mock(return_value=0), time=lambda: 100))
    return fake


def test_cpu_and_utc(host):
    collector = r.Collector()
    sample = collector.sample()
    assert sample["measured_at_utc"].tzinfo == timezone.utc
    assert sample["uptime_seconds"] == 50
    assert sample["cpu"] == dict(percent=None, physical_cores=4, logical_processors=8)
    assert collector.sample()["cpu"]["percent"] == 0
    host.cpu_percent.assert_called_with(interval=None)


def test_capacity(host):
    sample = r.Collector().sample()
    assert sample["ram"] == dict(total_bytes=100, available_bytes=15, used_bytes=85, percent=85)
    assert sample["swap"]["percent"] == 0
    assert sample["disk"] == dict(total_bytes=1000, used_bytes=950, free_bytes=50, percent=95)
    host.disk_usage.assert_called_once_with(r.system_volume())


def test_disabled_swap(host):
    host.swap_memory.return_value = Info(total=0, used=0, free=0, percent=0)
    assert r.Collector().sample()["swap"] == dict(total_bytes=0, used_bytes=0, free_bytes=0, percent=None)


@pytest.mark.parametrize("method,key", [
    ("virtual_memory","ram"), ("swap_memory","swap"), ("disk_usage","disk")])
def test_partial_failure(host, method, key):
    getattr(host, method).side_effect = OSError("private")
    sample = r.Collector().sample()
    assert sample[key] is None
    assert sample["cpu"]["physical_cores"] == 4
    assert "private" not in str(sample)


def test_counter_rates(host):
    c = r.Collector()
    assert c.sample()["interfaces"][0]["rx_bytes_per_second"] is None
    r.time.monotonic.return_value = 3
    host.net_io_counters.return_value["test"].bytes_recv = 400
    assert c.sample()["interfaces"] == [dict(name="test", up=True, rx_bytes=400,
        tx_bytes=20, rx_bytes_per_second=100, tx_bytes_per_second=0)]
    assert r.Collector().sample()["interfaces"][0]["rx_bytes_per_second"] is None


@pytest.mark.parametrize("elapsed", [0, -1, 11])
def test_invalid_interval(host, elapsed):
    c = r.Collector()
    c.sample()
    r.time.monotonic.return_value = elapsed
    assert c.sample()["interfaces"][0]["tx_bytes_per_second"] is None


def test_counter_reset_and_missing_adapter(host):
    c = r.Collector()
    c.sample()
    r.time.monotonic.return_value = 3
    host.net_io_counters.return_value["test"].bytes_recv = 1
    assert c.sample()["interfaces"][0]["rx_bytes_per_second"] is None
    host.net_io_counters.side_effect = OSError
    assert c.sample()["interfaces"][0]["rx_bytes"] is None
    host.net_io_counters.side_effect = None
    r.time.monotonic.return_value = 6
    assert c.sample()["interfaces"][0]["tx_bytes_per_second"] is None
    host.net_if_stats.return_value = {}
    assert c.sample()["interfaces"][0]["up"] is None


def test_cached_api(host, monkeypatch):
    sampler = r.resource_sampler
    monkeypatch.setattr(sampler, "latest", None)
    monkeypatch.setattr(sampler, "started", 0)
    client = TestClient(main.app, client=("127.0.0.1", 12000), headers={"Origin":ORIGIN})
    assert client.get(URL).status_code == 202
    sampler.latest = (0, r.Collector().sample())
    sampler.snapshot()["cpu"]["physical_cores"] = 100
    response = client.get(URL)
    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    data = response.json()
    assert set(data) == {"source","measured_at_utc","uptime_seconds","cpu","ram","disk","swap","interfaces"}
    assert data["source"] == "local"
    assert data["cpu"]["physical_cores"] == 4
    assert data["cpu"]["percent"] is None
    assert data["interfaces"][0]["rx_bytes"] == 100
    host.cpu_percent.assert_called_once()
    r.time.monotonic.return_value = 11
    assert client.get(URL).status_code == 503
    client.close()


@pytest.mark.parametrize("ip,origin", [
    ("127.0.0.1",None), ("::1","http://localhost:3000"), ("192.0.2.1",ORIGIN)])
def test_access(ip, origin):
    client = TestClient(main.app, client=(ip, 1234))
    assert client.get(URL, headers={"origin":origin} if origin else {}).status_code == 403
    client.close()


def test_lifecycle(host, monkeypatch):
    ready = Event()
    monkeypatch.setattr(main, "monitoring_service", Mock())
    monkeypatch.setattr(main, "init_db", Mock())
    monkeypatch.setattr(main.security_models, "initialize", Mock())
    host.disk_usage.side_effect = lambda path: (ready.set(), host.disk_usage.return_value)[1]
    sampler = r.ResourceSampler()
    monkeypatch.setattr(main, "resource_sampler", sampler)
    with TestClient(main.app):
        assert ready.wait(2)
        worker = sampler.thread
        sampler.start()
        assert sampler.thread is worker and worker.is_alive()
    assert not worker.is_alive()
    main.monitoring_service.stop.assert_called_once()
