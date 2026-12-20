"""Read-only projection of the CSNE inventory and current sampler caches."""
import sqlite3
from datetime import datetime, timezone
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Response
from ipaddress import IPv4Address
from pydantic import (AwareDatetime, BaseModel, Field, TypeAdapter,
                      ValidationError, computed_field)

from lab import configuration_repository as repository
from lab.computers import COMPUTER_GROUPS, get_all_computers
from lab.devices import get_lab_devices
from lab.topology import LAB_LINKS
from local_access import require_dashboard
from monitoring_service import monitoring_service
from network.devices import get_devices
from resource_routes import Snapshot
from resources import MAX_AGE, resource_sampler

Number = Annotated[float, Field(strict=True, ge=0, allow_inf_nan=False)]
Percent = Annotated[Number, Field(le=100)]
Count = Annotated[int, Field(strict=True, ge=0)]
Cores = Annotated[int, Field(strict=True, gt=0)]
Availability = Literal["online", "unreachable", "disabled", "unknown"]
Freshness = Literal["fresh", "stale", "unavailable"]


class Device(BaseModel):
    device_id: str
    device_name: str
    device_type: str
    data_source: Literal["real_local", "simulation"]
    zone: str | None = None
    faculty_id: str | None = None
    lab_id: str | None = None
    parent_device_id: str | None = None
    ip_address: IPv4Address | None = None
    subnet_mask: IPv4Address | None = None
    vlan_id: int | None = Field(default=None, ge=1, le=4094)
    availability_status: Availability = "unknown"
    represented_pc_count: Count = 0


class Network(BaseModel):
    latency_ms: Number | None = None
    throughput_mbps: Number | None = None
    upload_mbps: Number | None = None
    download_mbps: Number | None = None
    packet_loss_percent: Percent | None = None
    link_utilization_percent: Percent | None = None


class Resources(BaseModel):
    cpu_percent: Percent | None = None
    cpu_cores: Cores | None = None
    ram_total_bytes: Count | None = None
    ram_used_bytes: Count | None = None
    ram_percent: Percent | None = None
    swap_total_bytes: Count | None = None
    swap_used_bytes: Count | None = None
    storage_total_bytes: Count | None = None
    storage_used_bytes: Count | None = None
    uptime_seconds: Count | None = None
    warnings: list[str] | None = None


class Clock(BaseModel):
    measured_at_utc: AwareDatetime | None = None
    freshness: Freshness = "unavailable"


class Telemetry(BaseModel):
    schema_version: Literal["1.0"] = "1.0"
    device: Device
    network: Network = Field(default_factory=Network)
    resources: Resources = Field(default_factory=Resources)
    probe: Clock = Field(default_factory=Clock)
    rates: Clock = Field(default_factory=Clock)
    resource_sample: Clock = Field(default_factory=Clock)
    security_severity: None = None

    @computed_field
    @property
    def missing_metrics(self) -> list[str]:
        return [f"{section}.{key}" for section in ("network", "resources")
                for key, value in getattr(self, section).model_dump().items() if value is None]


def no_cache(response: Response):
    response.headers["Cache-Control"] = "no-store"


router = APIRouter(prefix="/api/integration", tags=["Integration"],
                   dependencies=[Depends(require_dashboard), Depends(no_cache)])


def clock(value, now):
    if isinstance(value, str):
        try:
            value = datetime.fromisoformat(value)
        except ValueError:
            return Clock()
    if not isinstance(value, datetime) or value.utcoffset() is None or value > now:
        return Clock()
    age = (now - value).total_seconds()
    return Clock(measured_at_utc=value.astimezone(timezone.utc),
                 freshness="stale" if age >= MAX_AGE else "fresh")


def clean(adapter, value):
    try:
        return adapter.validate_python(value)
    except ValidationError:
        return None


number, percent, count, cores = map(TypeAdapter, (Number, Percent, Count, Cores))


def host_resources(sample):
    cpu = sample.get("cpu") or {}
    result = Resources(cpu_percent=clean(percent, cpu.get("percent")),
                       cpu_cores=clean(cores, cpu.get("physical_cores")),
                       uptime_seconds=clean(count, sample.get("uptime_seconds")))
    for source, target in (("ram", "ram"), ("swap", "swap"), ("disk", "storage")):
        block = sample.get(source) or {}
        total = clean(count, block.get("total_bytes"))
        used = clean(count, block.get("used_bytes"))
        setattr(result, target + "_total_bytes", total)
        if used is not None and (total is None or used <= total):
            setattr(result, target + "_used_bytes", used)
    result.ram_percent = clean(percent, (sample.get("ram") or {}).get("percent"))
    checks = [(result.cpu_percent, 90, "High CPU usage"),
              (result.ram_percent, 85, "High RAM usage"),
              (result.swap_used_bytes, 1, "Swap in use"),
              (clean(percent, (sample.get("disk") or {}).get("percent")), 90, "High disk usage")]
    warnings = [label for value, limit, label in checks if value is not None and value >= limit]
    if warnings or all(value is not None for value, _, _ in checks):
        result.warnings = warnings
    return result


def local_rows(include_metrics):
    try:
        devices = get_devices()
    except (OSError, ValueError):
        raise HTTPException(503, "Local inventory unavailable") from None
    try:
        probes = {r["device_id"]: r for r in monitoring_service.get_results()
                  if r.get("source") == "real"}
    except RuntimeError:
        probes = {}
    try:
        sample = resource_sampler.snapshot() if include_metrics else None
    except TimeoutError:
        sample = None
    if sample is not None:
        try:
            sample = Snapshot.model_validate(sample, strict=True).model_dump()
        except ValidationError:
            sample = None
    now = datetime.now(timezone.utc)
    sampled = clock(sample.get("measured_at_utc"), now) if sample and sample.get("source") == "local" else Clock()
    interfaces = {r["name"]: r for r in sample.get("interfaces") or []} if sampled.measured_at_utc else {}
    for d in devices:
        key = d["device_id"]
        host = key == "pc-01"
        device = Device(device_id=key, device_name="Local Computer" if host else "Local interface",
                        device_type=d["type"], data_source="real_local",
                        parent_device_id=None if host else "pc-01")
        row = Telemetry(device=device)
        probe = probes.get(key, {})
        if probe.get("ip") == d["ip"]:
            row.probe = clock(probe.get("checked_at"), now)
            if row.probe.freshness == "fresh":
                if probe.get("status") in ("online", "unreachable"):
                    device.availability_status = probe["status"]
                if device.availability_status == "online":
                    row.network.latency_ms = clean(number, probe.get("latency_ms"))
        if host:
            row.resource_sample = sampled
            if sampled.freshness == "fresh":
                row.resources = host_resources(sample)
        elif d["name"] in interfaces:
            row.rates = sampled
            if sampled.freshness == "fresh":
                nic = interfaces[d["name"]]
                for direction, field in (("tx", "upload_mbps"), ("rx", "download_mbps")):
                    rate = clean(number, nic.get(direction + "_bytes_per_second"))
                    if rate is not None:
                        setattr(row.network, field, rate * 0.000008)
                up, down = row.network.upload_mbps, row.network.download_mbps
                if up is not None and down is not None:
                    row.network.throughput_mbps = up + down
        yield row


def virtual_rows():
    try:
        configs = repository.get_configs()
    except (repository.InvalidStoredConfig, sqlite3.Error, OSError):
        raise HTTPException(503, "Virtual inventory unavailable") from None
    parents = {link["target"]: link["source"] for link in LAB_LINKS}
    labs = {switch: group for group, switch in COMPUTER_GROUPS.items()}
    for node in get_lab_devices() + get_all_computers():
        key = node.get("device_id") or node["id"]
        config = configs[key]
        zone = node["zone"]
        # The Computing summary remains addressable but its children carry the count.
        pcs = node.get("device_count", 1) if node["type"] == "Workstation" and key not in COMPUTER_GROUPS else 0
        yield Telemetry(device=Device(
            device_id=key, device_name=config.name, device_type=node["type"],
            data_source="simulation", zone=zone, represented_pc_count=pcs,
            faculty_id=zone if zone in ("Computing", "Engineering") else None,
            lab_id=node.get("group_id") or labs.get(key) or (key if key in COMPUTER_GROUPS else None),
            parent_device_id=node.get("group_id") or parents.get(key),
            ip_address=config.ip_address, subnet_mask=config.subnet_mask, vlan_id=config.vlan_id,
            availability_status="unknown" if config.enabled else "disabled"))


def rows(device_id=None, include_metrics=True):
    if device_id is None:
        return [*local_rows(include_metrics), *virtual_rows()]
    local = device_id.startswith(("pc-", "interface-", "nic-"))
    candidates = local_rows(include_metrics) if local else virtual_rows()
    for row in candidates:
        if row.device.device_id == device_id:
            return row
    raise HTTPException(404, "Unknown device")


@router.get("/devices")
def devices() -> list[Device]:
    return [row.device for row in rows(include_metrics=False)]


@router.get("/devices/{device_id}")
def device(device_id: str) -> Device:
    return rows(device_id, False).device


@router.get("/devices/{device_id}/telemetry")
def telemetry(device_id: str) -> Telemetry:
    return rows(device_id)


@router.get("/telemetry")
def all_telemetry() -> list[Telemetry]:
    return rows()


class Capabilities(BaseModel):
    schema_version: Literal["1.0"] = "1.0"
    stale_after_seconds: int = MAX_AGE
    real_local: list[str] = ["probe", "interface_rates", "host_resources"]
    simulation: list[str] = ["inventory", "configuration"]
    browser_only: list[str] = ["virtual_network", "lab_resources", "simulation_availability"]


@router.get("/capabilities")
def capabilities() -> Capabilities:
    return Capabilities()
