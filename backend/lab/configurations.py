"""Pure virtual campus configuration. Overrides are field patches keyed by stable ID."""

from dataclasses import dataclass, replace
from ipaddress import IPv4Address, IPv4Network

from lab.computers import COMPUTER_GROUPS, get_all_computers
from lab.devices import get_lab_devices


class UnknownDevice(ValueError):
    pass


class DuplicateIP(ValueError):
    pass


@dataclass(frozen=True)
class DeviceConfig:
    device_id: str
    name: str
    ip_address: str | None
    subnet_mask: str | None
    vlan_id: int | None
    enabled: bool = True


def _inventory():
    for device in get_lab_devices():
        yield device["device_id"], device
    for pc in get_all_computers():
        yield pc["id"], pc


_DEVICES = dict(_inventory())


def get_default(device_id: str) -> DeviceConfig:
    if device_id not in _DEVICES:
        raise UnknownDevice(f"Unknown device ID: {device_id}")
    device = _DEVICES[device_id]
    return DeviceConfig(device_id, device["name"], device["ip"],
                        device.get("subnet_mask"), device["vlan"])


def editable_fields(device_id: str) -> set[str]:
    get_default(device_id)
    device = _DEVICES[device_id]
    if device_id in COMPUTER_GROUPS or device["type"] == "Cloud":
        return set()
    fields = {"name", "enabled"}
    if device["type"] == "Laptop" or (
        device["type"] == "Workstation" and "group_id" not in device
    ):
        return fields
    fields.update({"ip_address", "subnet_mask"})
    if device["type"] in {"Workstation", "Server", "Access Point", "Switch"}:
        fields.add("vlan_id")
    return fields


def validate_host(address: str, mask: str | None) -> None:
    if not isinstance(address, str):
        raise ValueError("Expected a dotted IPv4 address")
    ip = IPv4Address(address)
    if (ip.packed[0] == 0 or ip.is_multicast or ip.is_reserved
            or ip.is_loopback or ip.is_link_local):
        raise ValueError("Invalid virtual host address")

    # Campus records omit masks. Use the campus /24 convention for checks only.
    if mask is None:
        mask = "255.255.255.0"
    if not isinstance(mask, str):
        raise ValueError("Expected a dotted subnet mask")
    network = IPv4Network((ip, mask), strict=False)
    # ipaddress also accepts inverse masks and numeric prefix strings.
    if str(network.netmask) != mask or not 1 <= network.prefixlen <= 30:
        raise ValueError("Expected a contiguous LAN mask from /1 to /30")
    if ip in (network.network_address, network.broadcast_address):
        raise ValueError("Network and broadcast addresses cannot identify a host")


def _apply(default: DeviceConfig, patch: dict) -> DeviceConfig:
    if not isinstance(patch, dict) or patch.keys() - editable_fields(default.device_id):
        raise ValueError(f"Unsupported configuration fields for {default.device_id}")
    config = replace(default, **patch)
    if not isinstance(config.name, str):
        raise ValueError("Expected a device name")
    name = config.name.strip()
    if not 1 <= len(name) <= 64 or not name.isprintable():
        raise ValueError("Device name must contain 1 to 64 printable characters")
    if type(config.enabled) is not bool:
        raise ValueError("Enabled must be boolean")
    if default.vlan_id is not None and (
        type(config.vlan_id) is not int or not 1 <= config.vlan_id <= 4094
    ):
        raise ValueError("VLAN must be an integer from 1 to 4094")
    if default.subnet_mask is not None and config.subnet_mask is None:
        raise ValueError("This device requires a subnet mask")
    if default.ip_address is not None:
        validate_host(config.ip_address, config.subnet_mask)
    return replace(config, name=name)


def resolve_configs(overrides: dict) -> dict[str, DeviceConfig]:
    """Validate the final campus together, including disabled address owners."""
    configs = {key: get_default(key) for key in _DEVICES}
    for key, patch in overrides.items():
        configs[key] = _apply(get_default(key), patch)

    owners = {}
    for key, config in configs.items():
        address = config.ip_address
        if key in COMPUTER_GROUPS or address is None:
            continue
        if address in owners:
            raise DuplicateIP(f"Duplicate IP {address} on {owners[address]} and {key}")
        owners[address] = key
    return configs


def apply_override(overrides: dict, device_id: str, patch: dict) -> dict:
    """Return a new override map after validating a partial edit."""
    if not isinstance(patch, dict):
        raise ValueError("Expected a configuration patch")
    changes = {**overrides.get(device_id, {}), **patch}
    updated = {**overrides, device_id: changes}
    config = resolve_configs(updated)[device_id]
    updated[device_id] = {field: getattr(config, field) for field in changes}
    return updated


def restore_default(overrides: dict, device_id: str) -> dict:
    """Reject restoration if another device now uses the default address."""
    get_default(device_id)
    updated = overrides.copy()
    updated.pop(device_id, None)
    resolve_configs(updated)
    return updated
