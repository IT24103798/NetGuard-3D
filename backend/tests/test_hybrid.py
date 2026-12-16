import json
from pathlib import Path
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient
from export_campus import snapshot
from main import app
from network import devices, monitor


def test_campus_is_offline_and_current():
    with patch("subprocess.run", side_effect=AssertionError):
        data = snapshot()
    path = Path(__file__).resolve().parents[2] / "frontend/src/lab/campus.json"
    assert json.loads(path.read_text(encoding="utf8")) == data
    assert len(data["topology"]["nodes"]) == 28
    assert len(data["topology"]["links"]) == 27
    assert data["stats"]["total_pcs"] == 105
    assert len(data["computing"]["computers"]) == 40
    for node in data["devices"] + data["computing"]["computers"]:
        assert node["source"] == "simulation"
        if node["ip"]:
            assert not devices.eligible(node["ip"])


def test_settings_and_address_changes(tmp_path, monkeypatch):
    monkeypatch.setattr(devices, "CONFIG", tmp_path / "settings.json")
    adapters = {"Wi-Fi": "192.168.8.2", "LAN": "192.168.8.4"}
    monkeypatch.setattr(devices, "interfaces", lambda: adapters)
    client = TestClient(app, client=("127.0.0.1", 50100))
    url = "/api/interfaces"
    assert client.put(url, json={"selected": []}).status_code == 403
    client.headers["origin"] = "http://127.0.0.1:5173"
    assert client.put(url, json={"selected": ["192.168.31.10"]}).status_code == 400
    assert devices.get_devices()[1]["ip"] == "192.168.8.2"
    adapters["Wi-Fi"] = "192.168.8.3"
    assert devices.get_devices()[1]["ip"] == "192.168.8.3"
    assert client.put(url, json={"selected": ["LAN"]}).is_success
    assert devices.get_devices()[1]["ip"] == adapters.pop("LAN")
    assert devices.get_devices()[1]["ip"] is None
    with patch("subprocess.run") as command:
        for ip in (None, "192.168.31.10", "192.168.8.4"):
            with pytest.raises(ValueError):
                monitor.real_ping(ip)
        command.assert_not_called()
    assert client.put(url, json={"selected": []}).is_success
    assert len(devices.get_devices()) == 1
    assert client.put(url, json={"selected": None}).is_success
    assert devices.get_devices()[1]["name"] == "Wi-Fi"
