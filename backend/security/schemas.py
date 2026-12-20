"""Validated internal events and public read models."""
from datetime import timezone
from typing import Annotated, Generic, Literal, TypeVar
from uuid import uuid4
import json

from pydantic import (AwareDatetime, BaseModel, ConfigDict, Field, JsonValue,
                      StringConstraints, field_validator)

Source = Literal["real_local", "simulation"]
Identifier = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=128)]
Status = Literal["available", "unavailable"]


class Record(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, allow_inf_nan=False)
    id: Identifier
    source: Source
    timestamp: AwareDatetime

    @field_validator("timestamp")
    @classmethod
    def utc(cls, value):
        return value.astimezone(timezone.utc)


class Event(Record):
    id: Identifier = Field(default_factory=lambda: str(uuid4()))
    device_id: Identifier
    category: str = Field(min_length=1, max_length=64)
    description: str = Field(min_length=1, max_length=1000)


class EventInput(Event):
    evidence: dict[str, JsonValue] = Field(default_factory=dict)

    @field_validator("evidence")
    @classmethod
    def bounded(cls, value):
        if len(json.dumps(value, allow_nan=False).encode()) > 65536:
            raise ValueError("Evidence exceeds 64 KiB")
        return value


class Rule(Record):
    name: Identifier
    status: Literal["draft", "enabled", "disabled"]
    version: int | None = None
    category: str | None = None
    description: str | None = None


class Alert(Record):
    device_id: Identifier
    event_id: Identifier
    rule_id: Identifier | None
    incident_id: Identifier | None
    severity: Literal["low", "medium", "high", "critical"]
    status: Literal["active", "acknowledged", "resolved"]
    category: str | None = None
    explanation: str | None = None
    rule_version: int | None = None
    evidence_id: str | None = None
    risk_status: Literal["unclassified"] = "unclassified"


class Incident(Record):
    device_id: Identifier
    title: str = Field(min_length=1, max_length=200)
    status: Literal["open", "investigating", "closed"]


class Summary(BaseModel):
    events: int
    active_alerts: int
    open_incidents: int
    critical_alerts: int


class DeviceStatus(Summary):
    device_id: Identifier
    source: Source
    availability: Literal["online", "unreachable", "disabled", "unknown"]
    network_freshness: Literal["fresh", "stale", "unavailable"]
    resource_freshness: Literal["fresh", "stale", "unavailable"]
    assessment: Literal["unassessed"] = "unassessed"


class Health(BaseModel):
    database: Status
    integration: Status
    event_service: Literal["validation_only", "unavailable"]
    detection_enabled: bool = False


T = TypeVar("T")


class Page(BaseModel, Generic[T]):
    items: list[T]
    total: int
    limit: int
    offset: int
