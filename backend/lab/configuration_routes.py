"""Local simulation configuration API."""

import sqlite3
from dataclasses import asdict

from fastapi import APIRouter, Depends, HTTPException

from lab import configuration_repository as repository
from lab.configurations import DuplicateIP, UnknownDevice, editable_fields
from local_access import require_dashboard

router = APIRouter(prefix="/api/virtual/configurations", tags=["Virtual configurations"])


def _run(operation, *args):
    try:
        return operation(*args)
    except UnknownDevice as exc:
        raise HTTPException(404, str(exc)) from exc
    except DuplicateIP as exc:
        raise HTTPException(409, str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    except repository.InvalidStoredConfig as exc:
        raise HTTPException(500, "Saved virtual configuration is inconsistent") from exc
    except (sqlite3.Error, OSError) as exc:
        raise HTTPException(500, "Virtual configuration storage unavailable") from exc


def _detail(config):
    return {
        "source": "simulation",
        "configuration": asdict(config),
        "editable_fields": sorted(editable_fields(config.device_id)),
    }


@router.get("")
def configurations():
    return {"source": "simulation", "configurations": _run(repository.get_configs)}


@router.get("/{device_id}")
def configuration(device_id: str):
    return _detail(_run(repository.get_config, device_id))


@router.patch("/{device_id}", dependencies=[Depends(require_dashboard)])
def update(device_id: str, patch: dict):
    return _detail(_run(repository.update_config, device_id, patch))


@router.post("/{device_id}/reset", dependencies=[Depends(require_dashboard)])
def reset(device_id: str):
    return _detail(_run(repository.reset_config, device_id))
