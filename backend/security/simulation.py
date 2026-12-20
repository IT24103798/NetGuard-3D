"""Educational records only. No network or device operations."""
from datetime import datetime, timezone
from random import Random
from typing import Literal
from uuid import UUID, uuid4

from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator

import integration
from . import event_service, repository
from .schemas import Identifier

MAX_BATCH = 10


class Scenario(BaseModel):
    id: str
    category: str
    description: str
    metric: str
    minimum: int
    maximum: int
    source: Literal["simulation"] = "simulation"


def scenario(key, category, description, metric, low, high):
    return Scenario(id=key, category=category, description=description,
                    metric=metric, minimum=low, maximum=high)


CATALOG = {item.id: item for item in (
    scenario("authentication", "Authentication anomaly", "Model an unusual count of rejected sign-ins.",
             "rejected_sign_ins", 5, 15),
    scenario("malware", "Malware indicator", "Model a fictional file inspection flag.",
             "flagged_items", 1, 3),
    scenario("network", "Abnormal network activity", "Model a rise in concurrent connections.",
             "concurrent_connections", 150, 300),
    scenario("policy", "Access policy violation", "Model denied access to a restricted resource.",
             "policy_denials", 1, 5),
    scenario("configuration", "Unexpected configuration change", "Model a configuration review with unexpected differences.",
             "changed_fields", 1, 4),
    scenario("resource", "Resource utilization anomaly", "Model high CPU usage independently of live readings.",
             "cpu_percent", 90, 100),
    scenario("outbound", "Outbound traffic anomaly", "Model a rise in outbound data volume.",
             "outbound_mib", 200, 500),
    scenario("benign", "Normal benign activity", "Model routine activity for comparison.",
             "routine_operations", 1, 10),
)}


class Request(BaseModel):
    model_config = ConfigDict(extra="forbid")
    scenario_id: Identifier
    device_id: Identifier
    count: int = Field(1, strict=True, ge=1, le=MAX_BATCH)
    seed: int | None = Field(None, strict=True, ge=0, le=2**32-1)


class Evidence(BaseModel):
    model_config = ConfigDict(extra="forbid")
    synthetic: Literal[True]
    scenario_id: str
    session_id: UUID
    sequence: int = Field(ge=1, le=MAX_BATCH)
    metric: str
    value: int

    @field_validator("synthetic", mode="before")
    @classmethod
    def explicit_simulation(cls, value):
        if value is not True:
            raise ValueError("Expected the JSON boolean true")
        return value


class Batch(BaseModel):
    session_id: UUID
    source: Literal["simulation"] = "simulation"
    count: int
    event_ids: list[str]
    matched: int
    outcomes: dict[str, str]


def targets():
    for row in integration.virtual_rows():
        d = row.device
        if (d.data_source == "simulation" and d.availability_status != "disabled"
                and d.device_type not in {"Cloud", "Laptop"}
                and (d.device_type != "Workstation" or d.represented_pc_count == 1)):
            yield d


def generate(request: Request) -> Batch:
    item = CATALOG.get(request.scenario_id)
    if item is None:
        raise HTTPException(422, "Unknown simulation scenario")
    if not any(d.device_id == request.device_id for d in targets()):
        raise HTTPException(422, "Choose an enabled individual virtual device from the simulation inventory")
    session = uuid4()
    rng = Random(request.seed)
    events = []
    for index in range(1, request.count + 1):
        sample = Evidence(synthetic=True, scenario_id=item.id, session_id=session, sequence=index,
                          metric=item.metric, value=rng.randint(item.minimum, item.maximum))
        try:
            event = event_service.normalize(dict(
                source="simulation", device_id=request.device_id, category=item.category,
                timestamp=datetime.now(timezone.utc),
                description=f"Simulation · {item.category} on {request.device_id}. "
                            f"Synthetic {sample.metric.replace('_', ' ')} = {sample.value}.",
                evidence=sample.model_dump(mode="json")))
        except ValueError:
            raise HTTPException(422, "The synthetic event could not be validated") from None
        events.append(event)
    from . import detection_engine
    results = detection_engine.process(len(events), events)
    return Batch(session_id=session, count=len(events), event_ids=[e.id for e in events],
                 matched=sum(r.outcome == "matched" for r in results),
                 outcomes={r.event_id: r.outcome for r in results})


def evidence(event_id: str) -> Evidence:
    # Never return arbitrary stored payloads, including legacy or real evidence.
    with repository.connection() as db:
        row = db.execute("""SELECT payload FROM security_evidence
                            WHERE event_id=? AND source='simulation' LIMIT 1""", (event_id,)).fetchone()
    if row:
        try:
            data = Evidence.model_validate_json(row["payload"])
            item = CATALOG.get(data.scenario_id)
            if item and data.metric == item.metric and item.minimum <= data.value <= item.maximum:
                return data
        except ValidationError:
            pass
    raise HTTPException(404, "No synthetic evidence for this event")
