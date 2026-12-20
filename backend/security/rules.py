"""Deterministic educational conditions for the Phase 23 catalog only."""
from dataclasses import dataclass
from datetime import datetime, timezone


@dataclass(frozen=True)
class Rule:
    id: str
    scenario: str
    name: str
    threshold: int
    version: int = 1

    @property
    def category(self):
        from .simulation import CATALOG
        return CATALOG[self.scenario].category

    @property
    def description(self):
        from .simulation import CATALOG
        metric = CATALOG[self.scenario].metric.replace("_", " ")
        return f"Review synthetic {metric} at or above {self.threshold}. No compromise established."


RULES = {rule.scenario: rule for rule in (
    Rule("NG-001", "authentication", "Authentication anomaly", 8),
    Rule("NG-002", "malware", "Synthetic malware indicator", 1),
    Rule("NG-003", "network", "Abnormal network activity", 220),
    Rule("NG-004", "policy", "Access policy violation", 2),
    Rule("NG-005", "configuration", "Unexpected configuration change", 1),
    Rule("NG-006", "resource", "Resource utilization anomaly", 95),
    Rule("NG-007", "outbound", "Outbound traffic anomaly", 350),
)}


def initialize(db):
    stamp = datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
    for rule in RULES.values():
        db.execute("""INSERT INTO security_rules(id,source,timestamp,name,status)
            VALUES (?,'simulation',?,?,'enabled') ON CONFLICT(id) DO NOTHING""",
                   (rule.id, stamp, rule.name))
        db.execute("""INSERT INTO security_rule_definitions(rule_id,version,category,description)
            SELECT id,?,?,? FROM security_rules WHERE id=? AND name=? AND source='simulation'
            ON CONFLICT(rule_id) DO NOTHING""",
                   (rule.version, rule.category, rule.description, rule.id, rule.name))


def enabled(db):
    rows = db.execute("""SELECT r.id,r.name,d.version,d.category,d.description
        FROM security_rules r JOIN security_rule_definitions d ON d.rule_id=r.id
        WHERE r.source='simulation' AND r.status='enabled'""")
    actual = {tuple(row) for row in rows}
    return {r.id for r in RULES.values()
            if (r.id,r.name,r.version,r.category,r.description) in actual}
