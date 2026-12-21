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


class EventView(Event):
    outcome: Literal["matched","benign","ambiguous","invalid","disabled"] | None = None
    detection_explanation: str | None = None
    rule_id: str | None = None
    alert_id: str | None = None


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


Severity = Literal["unclassified", "none", "low", "medium", "high", "critical"]
Score = Annotated[int, Field(ge=0, le=100, strict=True)]


class Factor(BaseModel):
    value: Score
    weight: Score
    contribution: float = Field(ge=0, le=100, allow_inf_nan=False)


class Breakdown(BaseModel):
    indicator: Factor
    evidence: Factor
    device: Factor
    frequency: Factor


class Alert(Record):
    rule_name: str | None = None
    rule_description: str | None = None
    device_id: Identifier
    event_id: Identifier
    rule_id: Identifier | None
    incident_id: Identifier | None
    severity: Severity
    status: Literal["active", "acknowledged", "resolved"]
    category: str | None = None
    explanation: str | None = None
    rule_version: int | None = None
    evidence_id: str | None = None
    risk_status: Literal["scored", "unclassified"]
    risk_score: Score | None
    factors: Breakdown | None
    risk_explanation: str
    model_version: str | None
    scored_at: AwareDatetime | None


class Incident(Record):
    device_id: Identifier
    title: str = Field(min_length=1, max_length=200)
    status: Literal["open", "investigating", "closed"]


class PriorityDevice(BaseModel):
    active_alerts: int
    device_id: Identifier
    source: Source
    risk_score: Score | None
    severity: Severity
    unclassified_alerts: int


class Summary(BaseModel):
    no_risk_alerts: int
    priority_total: int
    events: int
    active_alerts: int
    open_incidents: int
    critical_alerts: int
    high_alerts: int
    medium_alerts: int
    low_alerts: int
    unclassified_alerts: int
    pending_scores: int
    risk_score: Score | None
    severity: Severity
    priority_devices: list[PriorityDevice]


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


Period = Literal["24h","7d","30d","all"]


class Activity(BaseModel):
    start: AwareDatetime
    events: int
    alerts: int


class Overview(BaseModel):
    period: Period
    source: Source | None
    as_of: AwareDatetime
    identities: int | None
    health: Health
    summary: Summary
    activity: list[Activity]
    categories: dict[str, int]
    recent_events: list[EventView]
    recent_alerts: list[Alert]


T = TypeVar("T")


class Page(BaseModel, Generic[T]):
    items: list[T]
    total: int
    limit: int
    offset: int


class RecordPage(Page[T]):
    categories: list[str] | None = None
    devices: list[str] | None = None
