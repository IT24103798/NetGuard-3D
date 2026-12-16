"""Monitor loopback and explicitly selected local interfaces only."""
import hashlib
import json
import socket
from ipaddress import IPv4Address, IPv4Network
from pathlib import Path
from threading import Lock

import psutil
from lab.devices import get_lab_devices

CONFIG = Path(__file__).resolve().parents[1] / "data" / "interfaces.json"
LOCK = Lock()
# Reserve each simulated subnet, including expanded workstation addresses.
RESERVED = {IPv4Network(f"{d['ip']}/24", strict=False)
            for d in get_lab_devices() if d["ip"]}


def eligible(ip):
    address = IPv4Address(ip)
    return (not address.is_loopback and not address.is_unspecified
            and not address.is_multicast and not address.is_reserved
            and not any(address in subnet for subnet in RESERVED))


def interfaces():
    stats = psutil.net_if_stats()
    result = {}
    for name, entries in psutil.net_if_addrs().items():
        if name not in stats or not stats[name].isup:
            continue
        for entry in entries:
            if entry.family == socket.AF_INET and eligible(entry.address):
                result[name] = entry.address
                break
    return result


def settings():
    available = interfaces()
    with LOCK:
        selected = json.loads(CONFIG.read_text(encoding="utf8")) if CONFIG.exists() else None
    return {"available": available, "selected": selected}


def configure(names):
    if names is not None and (len(set(names)) != len(names)
                              or not set(names) <= interfaces().keys()):
        raise ValueError("Select available local interfaces only")
    with LOCK:
        CONFIG.parent.mkdir(exist_ok=True)
        temp = CONFIG.with_suffix(".tmp")
        temp.write_text(json.dumps(names), encoding="utf8")
        temp.replace(CONFIG)
    return settings()


def get_devices():
    devices = [dict(device_id="pc-01", name="Local Computer", ip="127.0.0.1",
                    type="Workstation", position=[0, 0, 0])]
    config = settings()
    available = config["available"]
    names = config["selected"]
    if names is None:
        names = [n for n in available if n.lower().startswith(("wi-fi", "wifi", "wlan"))][:1]
    for i, name in enumerate(names):
        key = "interface-01" if name == "Wi-Fi" else "nic-" + hashlib.sha256(name.encode()).hexdigest()[:12]
        devices.append(dict(device_id=key, name=name, ip=available.get(name),
                            type="Interface", position=[4, 0, i * 3]))
    return devices


def get_links(devices=None):
    if devices is None:
        devices = get_devices()
    return [{"source": "pc-01", "target": d["device_id"]} for d in devices[1:]]
