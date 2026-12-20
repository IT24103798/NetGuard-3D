"""Explicit internal ingestion only. No observer, generator or rule execution."""
from fastapi import HTTPException

import integration
from . import repository
from .schemas import EventInput


def normalize(payload: dict) -> EventInput:
    event = EventInput.model_validate(payload)
    try:
        device = integration.device(event.device_id)
    except HTTPException as error:
        if error.status_code == 404:
            raise ValueError("Unknown device") from None
        raise
    if event.source != device.data_source:
        raise ValueError("Source does not match device")
    return event


def record(payload: dict) -> str:
    event = normalize(payload)
    repository.store(event)
    return event.id


def ready():
    # Validate model availability without constructing any sample events.
    return EventInput.__pydantic_complete__ and bool(EventInput.model_json_schema()["properties"])
