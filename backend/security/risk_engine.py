"""Educational priorities for validated synthetic matches only."""
from datetime import datetime, timedelta, timezone

from pydantic import BaseModel, ConfigDict, ValidationError, model_validator

from . import repository, rules, simulation
from .schemas import Breakdown, Factor, Score, Severity


class Inputs(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)
    indicator: Score
    evidence: Score
    device: Score
    frequency: Score


class Weights(Inputs):
    @model_validator(mode="after")
    def total(self):
        if sum(self.model_dump().values()) != 100:
            raise ValueError("Weights must total 100")
        return self


# Change the version when revising these deployment defaults.
VERSION = "edu-1.0"
WEIGHTS = Weights(indicator=40, evidence=25, device=20, frequency=15)
INDICATORS = {"NG-001": 65, "NG-002": 95, "NG-003": 45, "NG-004": 60,
              "NG-005": 75, "NG-006": 15, "NG-007": 70}
IMPORTANCE = {"Firewall": 100, "Router": 95, "Server": 90, "Switch": 80,
              "Access Point": 60, "Workstation": 35}


def classify(score: int | None) -> Severity:
    if score is None:
        return "unclassified"
    if type(score) is not int or not 0 <= score <= 100:
        raise ValueError("Score must be an integer from 0 to 100")
    if score == 0:
        return "none"
    if score < 30:
        return "low"
    if score < 60:
        return "medium"
    return "high" if score < 80 else "critical"


def calculate(inputs: Inputs, weights: Weights = WEIGHTS):
    parts = {}
    total = 0
    for name, weight in weights.model_dump().items():
        value = getattr(inputs, name)
        total += value * weight
        parts[name] = Factor(value=value, weight=weight, contribution=value * weight / 100)
    return (total + 50) // 100, Breakdown(**parts)


def prior_sessions(db, row, sample):
    # Historical matched observations count even if their alerts were later resolved.
    end = datetime.fromisoformat(row["timestamp"])
    start = end - timedelta(hours=24)
    rows = db.execute("""SELECT ev.payload,e.timestamp FROM security_events e
        JOIN security_evaluations d ON d.event_id=e.id AND d.outcome='matched'
        JOIN security_evidence ev ON ev.id=d.evidence_id AND ev.event_id=e.id
        WHERE e.device_id=? AND e.source='simulation' AND e.category=? AND d.rule_id=?
        AND e.timestamp>=? AND e.timestamp<=?
        AND ev.source='simulation' AND ev.device_id=e.device_id
        ORDER BY e.timestamp DESC""",
        (row["device_id"], row["category"], row["rule_id"], start.isoformat(timespec="seconds")[:19],
         row["timestamp"]))
    sessions = set()
    for previous in rows:
        try:
            if not start <= datetime.fromisoformat(previous["timestamp"]) < end:
                continue
            prior = simulation.Evidence.model_validate_json(previous["payload"], strict=True)
        except (ValueError, TypeError):
            continue
        if (prior.session_id != sample.session_id and prior.scenario_id == sample.scenario_id
                and prior.metric == sample.metric
                and rules.RULES[sample.scenario_id].threshold <= prior.value <= simulation.CATALOG[sample.scenario_id].maximum):
            sessions.add(prior.session_id)
            if len(sessions) == 4:
                break
    return len(sessions)


def assess(db, row, devices):
    device = devices.get(row["device_id"])
    if device is None or device.device_type not in IMPORTANCE:
        return None, None, "Virtual device importance unavailable."
    if not row["payload"] or row["evidence_count"] != 1:
        return None, None, "Missing or ambiguous linked synthetic evidence."
    try:
        sample = simulation.Evidence.model_validate_json(row["payload"], strict=True)
    except ValidationError:
        return None, None, "Invalid synthetic evidence."
    rule = rules.RULES.get(sample.scenario_id)
    item = simulation.CATALOG.get(sample.scenario_id)
    if (not rule or not item or rule.id != row["rule_id"] or rule.version != row["rule_version"]
            or item.category != row["category"] or item.metric != sample.metric
            or not rule.threshold <= sample.value <= item.maximum):
        return None, None, "Evidence and detection rule do not agree."
    span = item.maximum - rule.threshold
    strength = 50 + (50 * (sample.value - rule.threshold) + span // 2) // span
    try:
        sessions = prior_sessions(db, row, sample)
    except (ValueError, OverflowError, TypeError):
        return None, None, "Invalid timestamp for the frequency window."
    factors = Inputs(indicator=INDICATORS[rule.id], evidence=strength,
                     device=IMPORTANCE[device.device_type], frequency=sessions * 25)
    score, parts = calculate(factors)
    reason = (f"{rule.id} indicator {factors.indicator}/100. Synthetic {sample.metric.replace('_', ' ')} "
              f"{sample.value} on a scale from {rule.threshold} to {item.maximum}. "
              f"{device.device_type} importance {factors.device}/100. "
              f"Prior matching sessions in 24 hours: {sessions} (capped at 4). "
              "Review priority only. No compromise established.")
    return score, parts, reason


class Report(BaseModel):
    evaluated: int
    scored: int
    unclassified: int


def evaluate(db, devices, limit, alert_ids=None):
    query = """SELECT a.id,a.device_id,a.rule_id,e.timestamp,e.category,d.rule_version,v.payload,
        (SELECT COUNT(*) FROM security_evidence x WHERE x.event_id=a.event_id) AS evidence_count
        FROM security_alerts a
        JOIN security_events e ON e.id=a.event_id AND e.source=a.source AND e.device_id=a.device_id
        LEFT JOIN security_evaluations d ON d.alert_id=a.id AND d.event_id=a.event_id
            AND d.rule_id=a.rule_id AND d.category=e.category AND d.outcome='matched'
        LEFT JOIN security_evidence v ON v.id=d.evidence_id AND v.event_id=e.id
            AND v.source=a.source AND v.device_id=a.device_id
        WHERE a.source='simulation' AND a.status IN ('active','acknowledged')
        AND NOT EXISTS (SELECT 1 FROM security_risk_scores s WHERE s.alert_id=a.id)"""
    params = []
    if alert_ids is not None:
        query += " AND a.id IN (" + ",".join("?" for _ in alert_ids) + ")"
        params.extend(alert_ids)
    rows = db.execute(query + " ORDER BY e.timestamp,a.id LIMIT ?", (*params, limit)).fetchall()
    scored = 0
    for row in rows:
        score, parts, explanation = assess(db, row, devices)
        db.execute("""INSERT INTO security_risk_scores
            (alert_id,score,severity,factors,explanation,model_version,evaluated_at)
            VALUES (?,?,?,?,?,?,?)""",
            (row["id"], score, classify(score), parts.model_dump_json() if parts else None,
             explanation, VERSION, datetime.now(timezone.utc).isoformat().replace("+00:00","Z")))
        scored += score is not None
    return Report(evaluated=len(rows), scored=scored, unclassified=len(rows)-scored)


def process(limit):
    with repository.connection(write=True) as db:
        return evaluate(db, {d.device_id:d for d in simulation.targets()}, limit)
