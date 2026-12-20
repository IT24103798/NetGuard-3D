"""Read-only security views for the approved local dashboard."""
from fastapi import APIRouter, Depends, HTTPException, Query, Response

import integration
from local_access import require_dashboard
from . import event_service, repository, schemas as s


def no_cache(response: Response):
    response.headers["Cache-Control"] = "no-store"


router = APIRouter(prefix="/api/security", tags=["Security"],
                   dependencies=[Depends(require_dashboard), Depends(no_cache)],
                   responses={403: {"description": "Use the local dashboard"},
                              503: {"description": "Required records unavailable"}})


@router.get("/health")
def health() -> s.Health:
    """Check the security tables, integration inventory and internal validator."""
    try:
        repository.ready()
        database = "available"
    except repository.Unavailable:
        database = "unavailable"
    try:
        inventory = "available" if integration.devices() else "unavailable"
    except HTTPException:
        inventory = "unavailable"
    ready = database == inventory == "available" and event_service.ready()
    return s.Health(database=database, integration=inventory,
                    event_service="validation_only" if ready else "unavailable")


@router.get("/summary")
def summary(source: s.Source | None = None) -> s.Summary:
    """Count events, unresolved alerts, critical unresolved alerts and unclosed incidents."""
    return repository.summary(source)


class Filters:
    def __init__(self, source: s.Source | None = None, limit: int = Query(25, ge=1, le=100),
                 offset: int = Query(0, ge=0, le=9223372036854775807)):
        self.args = (source, limit, offset)


@router.get("/events", response_model=s.Page[s.Event])
def events(filters: Filters = Depends()):
    """List recorded events newest first. Evidence remains internal."""
    return repository.page("events", *filters.args)


@router.get("/rules", response_model=s.Page[s.Rule])
def rules(filters: Filters = Depends()):
    """List stored rule definitions. Rule execution is disabled."""
    return repository.page("rules", *filters.args)


@router.get("/alerts", response_model=s.Page[s.Alert])
def alerts(filters: Filters = Depends()):
    """List recorded alerts including resolved alerts."""
    return repository.page("alerts", *filters.args)


@router.get("/incidents", response_model=s.Page[s.Incident])
def incidents(filters: Filters = Depends()):
    """List recorded incidents including closed incidents."""
    return repository.page("incidents", *filters.args)


@router.get("/devices/{device_id}/status", responses={404: {"description": "Unknown device"}})
def status(device_id: str) -> s.DeviceStatus:
    """Report counts and telemetry freshness. No security assessment is performed."""
    row = integration.telemetry(device_id)
    source = row.device.data_source
    return s.DeviceStatus(**repository.summary(source, device_id).model_dump(),
                          device_id=device_id, source=source,
                          availability=row.device.availability_status,
                          network_freshness=row.probe.freshness,
                          resource_freshness=row.resource_sample.freshness)
