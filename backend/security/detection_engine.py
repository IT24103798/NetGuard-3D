"""Evaluate only persisted simulation records under a single SQLite writer lock."""
from datetime import datetime, timezone
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError

from . import alert_service, repository, rules, schemas, simulation, risk_engine


class EvaluationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    limit: int = Field(default=25, strict=True, ge=1, le=50)


class Result(BaseModel):
    event_id: str
    outcome: Literal["matched", "benign", "ambiguous", "invalid", "disabled"]
    explanation: str
    rule_id: str | None = None
    rule_version: int | None = None
    alert_id: str | None = None


class Stats(BaseModel):
    processed: int
    pending: int
    enabled_rules: int
    generated_alerts: int


def stats():
    with repository.connection() as db:
        processed, alerts = db.execute(
            "SELECT COUNT(*), COUNT(alert_id) FROM security_evaluations d JOIN security_events e ON e.id=d.event_id WHERE e.source='simulation'").fetchone()
        total = db.execute("SELECT COUNT(*) FROM security_events WHERE source='simulation'").fetchone()[0]
        return Stats(processed=processed, pending=total-processed,
                     enabled_rules=len(rules.enabled(db)), generated_alerts=alerts)


def classify(row, evidence, devices, enabled):
    result = Result(event_id=row["id"], outcome="invalid", explanation="Invalid synthetic record.")
    try:
        event = schemas.Event.model_validate(dict(row))
        if event.device_id not in devices or event.device_id != row["device_id"]:
            result.explanation = "Unknown or ineligible virtual device."
            return result
        if len(evidence) != 1:
            result.outcome = "ambiguous"
            result.explanation = "Expected exactly one synthetic evidence record."
            return result
        sample = simulation.Evidence.model_validate_json(evidence[0]["payload"], strict=True)
    except ValidationError:
        return result
    item = simulation.CATALOG.get(sample.scenario_id)
    if (not item or item.category != event.category or sample.metric != item.metric
            or not item.minimum <= sample.value <= item.maximum):
        result.explanation = "Evidence does not agree with the scenario catalog."
        return result
    if item.id == "benign":
        result.outcome = "benign"
        result.explanation = "Routine comparison scenario."
        return result
    rule = rules.RULES[item.id]
    if rule.id not in enabled:
        result.outcome = "disabled"
        result.explanation = f"{rule.id} is disabled or unavailable."
        return result
    result.rule_id, result.rule_version = rule.id, rule.version
    matched = sample.value >= rule.threshold
    result.outcome = "matched" if matched else "ambiguous"
    relation = "meets or exceeds" if matched else "is below"
    result.explanation = (f"Synthetic {sample.metric.replace('_', ' ')} of {sample.value} "
                          f"{relation} the educational threshold of {rule.threshold}. "
                          "This observation does not establish compromise.")
    return result


def evaluate(db, rows):
    devices = {d.device_id: d for d in simulation.targets()}
    enabled = rules.enabled(db)
    results = []
    for row in rows:
        event_id = row["id"]
        evidence = db.execute("""SELECT id,payload FROM security_evidence
            WHERE event_id=? AND source='simulation' AND device_id=? LIMIT 2""",
                              (event_id, row["device_id"])).fetchall()
        result = classify(row, evidence, devices, enabled)
        stamp = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%fZ")
        if result.outcome == "matched":
            result.alert_id = alert_service.create(db, schemas.Event.model_validate(dict(row)),
                                                   result.rule_id, stamp)
        db.execute("""INSERT INTO security_evaluations
            (event_id,evaluated_at,outcome,rule_id,rule_version,category,explanation,evidence_id,alert_id)
            VALUES (?,?,?,?,?,?,?,?,?)""",
                   (event_id, stamp, result.outcome, result.rule_id, result.rule_version,
                    row["category"], result.explanation,
                    evidence[0]["id"] if len(evidence) == 1 else None, result.alert_id))
        results.append(result)
    matches = [result.alert_id for result in results if result.alert_id]
    if matches:
        risk_engine.evaluate(db, devices, len(matches), matches)
    return results


def process(limit, events=None):
    # Serialize selection and insertion. Roll back the whole batch on any failure.
    with repository.connection(write=True) as db:
        query = """SELECT e.* FROM security_events e
            WHERE e.source='simulation' AND NOT EXISTS
            (SELECT 1 FROM security_evaluations d WHERE d.event_id=e.id)"""
        params = []
        if events is not None:
            for event in events:
                repository._insert(db, event)
                params.append(event.id)
            query += " AND e.id IN (" + ",".join("?" for _ in params) + ")"
        rows = db.execute(query + " ORDER BY e.timestamp,e.id LIMIT ?", (*params,limit)).fetchall()
        return evaluate(db, rows) if rows else []
