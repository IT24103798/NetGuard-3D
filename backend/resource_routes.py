"""Local dashboard only. No synchronous OS reads in the request path."""
from datetime import datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel

from local_access import require_dashboard
from resources import resource_sampler


class CPU(BaseModel):
    percent: float | None
    physical_cores: int | None
    logical_processors: int | None


class RAM(BaseModel):
    total_bytes: int
    used_bytes: int
    available_bytes: int
    percent: float | None


class Capacity(BaseModel):
    total_bytes: int
    used_bytes: int
    free_bytes: int
    percent: float | None


class Interface(BaseModel):
    name: str
    up: bool | None
    rx_bytes: int | None
    tx_bytes: int | None
    rx_bytes_per_second: float | None
    tx_bytes_per_second: float | None


class Snapshot(BaseModel):
    source: Literal["local"]
    measured_at_utc: datetime
    uptime_seconds: int | None
    cpu: CPU
    ram: RAM | None
    swap: Capacity | None
    disk: Capacity | None
    interfaces: list[Interface] | None


router = APIRouter(tags=["Local resources"], dependencies=[Depends(require_dashboard)])


@router.get("/api/resources/local", response_model=Snapshot, responses={202: {}, 503: {}})
async def local_resources(response: Response):
    response.headers["Cache-Control"] = "no-store"
    try:
        sample = resource_sampler.snapshot()
    except TimeoutError:
        raise HTTPException(503, "Measurements unavailable", headers={"Cache-Control": "no-store"})
    if sample is None:
        return Response(status_code=202, headers={"Cache-Control": "no-store"})
    return sample
