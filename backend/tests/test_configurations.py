from copy import deepcopy

import pytest

from lab.computers import get_all_computers
from lab.configurations import (
    apply_override, editable_fields, get_default, resolve_configs, restore_default,
)
from lab.devices import get_lab_devices
from lab.topology import get_lab_topology

PC = "com-lab-pcs-01"
OTHER = "com-lab-pcs-02"


def edit(**fields):
    return resolve_configs(apply_override({}, PC, fields))[PC]


def test_valid_configuration():
    pc = edit(name="  Workstation A  ", ip_address="192.168.31.80",
              subnet_mask="255.255.255.128", vlan_id=75, enabled=False)
    assert (pc.device_id, pc.name, pc.ip_address, pc.subnet_mask, pc.vlan_id, pc.enabled) == (
        PC, "Workstation A", "192.168.31.80", "255.255.255.128", 75, False
    )


@pytest.mark.parametrize("name", ["", "  \t", "x" * 65, "a\nb", None])
def test_invalid_name(name):
    with pytest.raises(ValueError):
        edit(name=name)


@pytest.mark.parametrize("ip", [
    "bad", "192.168.31.256", "192.168.1", "::1", "0.0.0.0", "0.1.2.3",
    "255.255.255.255", "224.1.1.1", "127.0.0.1", "169.254.1.1", "240.0.0.1", None, 123
])
def test_invalid_host(ip):
    with pytest.raises(ValueError):
        edit(ip_address=ip)


def test_default_and_disabled_override_owners():
    with pytest.raises(ValueError, match="Duplicate IP"):
        edit(ip_address=get_default("dns-server").ip_address)
    changes = apply_override({}, OTHER, {"ip_address": "192.168.31.90", "enabled": False})
    with pytest.raises(ValueError, match="Duplicate IP"):
        apply_override(changes, PC, {"ip_address": "192.168.31.90"})
    assert edit(ip_address=get_default(PC).ip_address) == get_default(PC)


@pytest.mark.parametrize("mask", ["255.255.0.0", "255.255.255.128", "255.255.255.252"])
def test_valid_masks(mask):
    assert edit(subnet_mask=mask).subnet_mask == mask


@pytest.mark.parametrize("mask", [
    "255.0.255.0", "0.0.0.255", "24", "255.255.255.254", "255.255.255.255", None
])
def test_invalid_lan_masks(mask):
    with pytest.raises(ValueError):
        edit(subnet_mask=mask)


@pytest.mark.parametrize("ip", ["192.168.31.128", "192.168.31.255"])
def test_subnet_boundaries(ip):
    with pytest.raises(ValueError, match="Network and broadcast"):
        edit(ip_address=ip, subnet_mask="255.255.255.128")


@pytest.mark.parametrize("vlan", [1, 4094])
def test_vlan_limits(vlan):
    assert edit(vlan_id=vlan).vlan_id == vlan


@pytest.mark.parametrize("vlan", [0, 4095, -1, 2.5, "31", True, None])
def test_invalid_vlan(vlan):
    with pytest.raises(ValueError):
        edit(vlan_id=vlan)


def test_optional_fields_and_permissions():
    cloud = resolve_configs({})["internet-01"]
    assert (cloud.ip_address, cloud.subnet_mask, cloud.vlan_id) == (None, None, None)
    assert get_default("core-switch").subnet_mask is None
    assert editable_fields("eng-lab-pcs") == {"name", "enabled"}
    assert editable_fields("com-students") == {"name", "enabled"}
    for key in ("dns-server", "com-access-point", "core-switch"):
        assert editable_fields(key) == editable_fields(PC)


@pytest.mark.parametrize("key, field", [
    ("internet-01", "enabled"), ("com-lab-pcs", "name"), ("edge-router", "vlan_id"),
    ("firewall-01", "vlan_id"), ("eng-lecturer-pcs", "ip_address"),
    (PC, "device_id"), (PC, "position"), (PC, "simulatedFailure"), (PC, "networkReachable")
])
def test_reject_inapplicable_fields(key, field):
    with pytest.raises(ValueError, match="Unsupported"):
        apply_override({}, key, {field: 12})


@pytest.mark.parametrize("value", [1, 0, "false", None])
def test_strict_boolean(value):
    with pytest.raises(ValueError):
        edit(enabled=value)


def test_partial_edits_and_restore_are_independent():
    first = apply_override({}, PC, {"name": "  Desk 1 ", "enabled": False})
    second = apply_override(first, PC, {"enabled": True})
    assert not resolve_configs(first)[PC].enabled
    assert resolve_configs(second)[PC].enabled
    assert second[PC]["name"] == "Desk 1"
    both = apply_override(second, OTHER, {"enabled": False})
    restored = restore_default(both, PC)
    assert restored == {OTHER: {"enabled": False}}
    assert resolve_configs(restored)[PC] == get_default(PC)
    assert PC in both


def test_reassigned_default_blocks_restore():
    changed = apply_override({}, PC, {"ip_address": "192.168.31.99"})
    changed = apply_override(changed, OTHER, {"ip_address": "192.168.31.10"})
    with pytest.raises(ValueError, match="Duplicate IP"):
        restore_default(changed, PC)
    assert resolve_configs(changed)[OTHER].ip_address == "192.168.31.10"


def test_unknown_id():
    for operation in (get_default, lambda key: apply_override({}, key, {}),
                      lambda key: restore_default({}, key)):
        with pytest.raises(ValueError, match="Unknown device"):
            operation("missing")


def test_topology_preserved_and_children_counted_once():
    campus = get_lab_topology()
    pcs = get_all_computers()
    before = deepcopy((campus, pcs))
    configs = resolve_configs({})
    children = {f"com-lab-pcs-{i:02d}" for i in range(1, 41)}
    assert {pc["id"] for pc in pcs} == children
    assert len(campus["nodes"]) == 28 and len(campus["links"]) == 27
    assert len(configs) == 68
    assert set(configs) == {n["id"] for n in campus["nodes"]} | children
    groups = [d for d in get_lab_devices() if d["type"] == "Workstation"]
    assert sum(d["device_count"] for d in groups if d["device_id"] != "com-lab-pcs") + len(children) == 105
    assert configs["com-lab-pcs"].ip_address == configs[PC].ip_address == "192.168.31.10"
    assert len({c.ip_address for c in configs.values() if c.ip_address}) == 66
    for pc in pcs:
        default = get_default(pc["id"])
        assert (default.name, default.ip_address, default.subnet_mask, default.vlan_id) == (
            pc["name"], pc["ip"], pc["subnet_mask"], pc["vlan"]
        )
    edit(name="Moved", enabled=False)
    assert (get_lab_topology(), get_all_computers()) == before
    assert resolve_configs({}) == configs
