"""Security views and explicit simulation for the approved local dashboard."""
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Query, Response

import integration
from local_access import require_dashboard
from . import local_monitor, analytics_service, report_service, response_service, incident_service, detection_engine, event_service, repository, schemas as s, simulation, risk_engine, overview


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
                    detection_enabled=ready and detection_engine.stats().enabled_rules > 0,
                    event_service="validation_only" if ready else "unavailable")


@router.get("/detection/health")
def detection_health() -> detection_engine.Stats:
    """Report persistent synthetic processing counts and executable rules."""
    return detection_engine.stats()


@router.post("/detection/evaluate")
def evaluate(request: detection_engine.EvaluationRequest) -> list[detection_engine.Result]:
    """Evaluate the oldest 1–50 unevaluated simulation records. Never reads real events."""
    return detection_engine.process(request.limit)


@router.post("/risk/evaluate")
def evaluate_risk(request: detection_engine.EvaluationRequest) -> risk_engine.Report:
    """Assess up to 50 outstanding synthetic alerts with no saved assessment."""
    return risk_engine.process(request.limit)


@router.get("/overview")
def dashboard(source: s.Source | None = None, period: s.Period = "24h") -> s.Overview:
    """One UTC snapshot of events and outstanding alerts, recent records and current inventory."""
    return overview.snapshot(source, period)


@router.get("/summary")
def summary(source: s.Source | None = None, period: s.Period = "all",
            priority_offset: int = Query(0, ge=0, le=9223372036854775807),
            priority_limit: int = Query(10, ge=1, le=100)) -> s.Summary:
    """Outstanding counts by risk level and paginated priority devices, separated by source."""
    return repository.summary(source,window=overview.window(period),priority_offset=priority_offset,
                              priority_limit=priority_limit)


class Filters:
    def __init__(self, source: s.Source | None = None, limit: int = Query(25, ge=1, le=100),
                 offset: int = Query(0, ge=0, le=9223372036854775807)):
        self.args = (source, limit, offset)


@router.get("/events", response_model=s.RecordPage[s.EventView], response_model_exclude_unset=True)
def events(filters: Filters = Depends(), device_id: s.Identifier | None = None,
           period: s.Period = "all", search: str | None = Query(None,max_length=128),
           category: str | None = Query(None, min_length=1, max_length=64), options: bool = False):
    """List recorded event metadata newest first with optional exact filters."""
    return repository.page("events", *filters.args, device_id=device_id, category=category,
                           window=overview.window(period),search=search,options=options)


@router.get("/simulation/scenarios")
def scenarios() -> list[simulation.Scenario]:
    """Synthetic scenario definitions. No actions are performed on devices."""
    return list(simulation.CATALOG.values())


@router.get("/simulation/devices")
def targets() -> list[integration.Device]:
    """Eligible virtual inventory. Browser-session availability is unknown."""
    return list(simulation.targets())


@router.post("/simulation/events", status_code=201)
def generate(request: simulation.Request) -> simulation.Batch:
    """Atomically store and evaluate 1–10 synthetic events. Seed controls evidence values only."""
    return simulation.generate(request)


@router.get("/simulation/events/{event_id}/evidence", responses={404: {"description": "No synthetic evidence"}})
def evidence(event_id: s.Identifier) -> simulation.Evidence:
    """Only validated synthetic scenario evidence is returned."""
    return simulation.evidence(event_id)


@router.get("/rules", response_model=s.Page[s.Rule])
def rules(filters: Filters = Depends(), category: str | None = Query(None, min_length=1,max_length=64)):
    """List stored rules with registered educational conditions and versions."""
    return repository.page("rules", *filters.args, category=category)


@router.get("/alerts", response_model=s.RecordPage[s.Alert], response_model_exclude_unset=True)
def alerts(filters: Filters = Depends(), category: str | None = Query(None, min_length=1,max_length=64),
           period: s.Period = "all", search: str | None = Query(None,max_length=128),
           status: Literal["active","acknowledged","resolved","outstanding"] | None = None,
           device_id: s.Identifier | None = None, severity: s.Severity | None = None,
           sort: Literal["newest","risk_asc","risk_desc"] = "newest", options: bool = False):
    """Historical assessments including resolved alerts. Missing scores sort last by risk."""
    return repository.page("alerts", *filters.args, category=category, device_id=device_id,
                           severity=severity, sort=sort,search=search,status=status,window=overview.window(period),options=options)


router.include_router(incident_service.router)
router.include_router(response_service.router)
router.include_router(local_monitor.router)
router.include_router(analytics_service.router)
router.include_router(report_service.router)


@router.get("/devices/{device_id}/status", responses={404: {"description": "Unknown device"}})
def status(device_id: str) -> s.DeviceStatus:
    """Highest active score and separate telemetry freshness. Zero never verifies safety."""
    row = integration.telemetry(device_id)
    source = row.device.data_source
    return s.DeviceStatus(**repository.summary(source, device_id).model_dump(),
                          device_id=device_id, source=source,
                          availability=row.device.availability_status,
                          network_freshness=row.probe.freshness,
                          resource_freshness=row.resource_sample.freshness)
