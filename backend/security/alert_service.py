"""Persist one review-only alert in the current evaluation transaction."""
from uuid import uuid4


def create(db, event, rule_id, stamp):
    alert_id = str(uuid4())
    # The Phase 22 schema requires severity. Low is a fixed review label, not a score.
    db.execute("""INSERT INTO security_alerts
        (id, source, timestamp, device_id, event_id, rule_id, severity, status)
        VALUES (?, 'simulation', ?, ?, ?, ?, 'low', 'active')""",
               (alert_id, stamp, event.device_id, event.id, rule_id))
    return alert_id
