"""SQLite storage for validated virtual device patches only."""

import json
from contextlib import closing
from datetime import datetime, timezone

import database
from lab.configurations import (
    DeviceConfig, apply_override, editable_fields, get_default,
    resolve_configs, restore_default,
)


class InvalidStoredConfig(Exception):
    """The saved inventory cannot safely be read or modified."""


def _read(connection):
    rows = connection.execute(
        "SELECT device_id, overrides_json, updated_at FROM virtual_device_configs"
    )
    overrides = {}
    try:
        for key, raw, timestamp in rows:
            patch = json.loads(raw)
            if not isinstance(patch, dict) or not patch:
                raise ValueError("Expected a nonempty patch")
            if datetime.fromisoformat(timestamp).utcoffset() != timezone.utc.utcoffset(None):
                raise ValueError("Expected UTC timestamp")
            overrides[key] = patch
        configs = resolve_configs(overrides)
    except (ValueError, TypeError, RecursionError) as exc:
        raise InvalidStoredConfig("Invalid saved virtual configuration") from exc
    return overrides, configs


def get_overrides() -> dict:
    with closing(database.get_connection()) as connection:
        return _read(connection)[0]


def get_configs() -> dict[str, DeviceConfig]:
    with closing(database.get_connection()) as connection:
        return _read(connection)[1]


def get_config(device_id: str) -> DeviceConfig:
    get_default(device_id)
    return get_configs()[device_id]


def _write(device_id: str, patch: dict | None) -> DeviceConfig:
    if not editable_fields(device_id):
        raise ValueError("This virtual device is read-only")

    with closing(database.get_connection()) as connection, connection:
        # Serialize writers before reading the address owners, including on reset.
        connection.execute("BEGIN IMMEDIATE")
        overrides, _ = _read(connection)
        if patch is None:
            restore_default(overrides, device_id)
            connection.execute(
                "DELETE FROM virtual_device_configs WHERE device_id = ?", (device_id,)
            )
            return get_default(device_id)

        updated = apply_override(overrides, device_id, patch)
        connection.execute(
            """INSERT INTO virtual_device_configs (device_id, overrides_json, updated_at)
               VALUES (?, ?, ?)
               ON CONFLICT(device_id) DO UPDATE SET
                   overrides_json = excluded.overrides_json,
                   updated_at = excluded.updated_at""",
            (device_id, json.dumps(updated[device_id]), datetime.now(timezone.utc).isoformat()),
        )
        return resolve_configs(updated)[device_id]


def update_config(device_id: str, patch: dict) -> DeviceConfig:
    if not isinstance(patch, dict) or not patch:
        raise ValueError("Provide at least one configuration field")
    return _write(device_id, patch)


def reset_config(device_id: str) -> DeviceConfig:
    return _write(device_id, None)
