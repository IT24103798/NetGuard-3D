"""Bound parameters for values. Table names come only from this fixed registry."""
from contextlib import closing, contextmanager
import json
import sqlite3

from pydantic import ValidationError

import database
from . import schemas as s
from .models import FIELDS

PUBLIC = {"events": s.Event, "rules": s.Rule, "alerts": s.Alert, "incidents": s.Incident}


class Unavailable(Exception):
    pass


@contextmanager
def connection():
    try:
        with closing(database.get_connection()) as db, db:
            db.execute("BEGIN")
            yield db
    except (sqlite3.Error, OSError, ValidationError) as exc:
        raise Unavailable("Security records unavailable") from exc


def ready():
    with connection() as db:
        for name in FIELDS:
            db.execute(f"SELECT id, source, timestamp FROM security_{name} LIMIT 0")


def store(event: s.EventInput):
    """Internal only. Save the validated event and its evidence atomically."""
    with connection() as db:
        stamp = event.timestamp.strftime("%Y-%m-%dT%H:%M:%S.%fZ")
        db.execute("""INSERT INTO security_events
            (id, source, timestamp, device_id, category, description) VALUES (?,?,?,?,?,?)""",
                   (event.id, event.source, stamp, event.device_id, event.category, event.description))
        if event.evidence:
            from uuid import uuid4
            db.execute("""INSERT INTO security_evidence
                (id, source, timestamp, device_id, event_id, payload) VALUES (?,?,?,?,?,?)""",
                       (str(uuid4()), event.source, stamp, event.device_id,
                        event.id, json.dumps(event.evidence, allow_nan=False)))


def summary(source=None, device_id=None):
    where, params = " WHERE 1=1", []
    if source:
        where += " AND source=?"
        params.append(source)
    if device_id:
        where += " AND device_id=?"
        params.append(device_id)
    with connection() as db:
        events = db.execute("SELECT COUNT(*) FROM security_events" + where, params).fetchone()[0]
        active, critical = db.execute(
            "SELECT COUNT(*), COUNT(*) FILTER (WHERE severity='critical') FROM security_alerts"
            + where + " AND status IN ('active','acknowledged')", params).fetchone()
        incidents = db.execute("SELECT COUNT(*) FROM security_incidents" + where +
                               " AND status IN ('open','investigating')", params).fetchone()[0]
        return s.Summary(events=events, active_alerts=active, critical_alerts=critical,
                         open_incidents=incidents)


def page(name, source, limit, offset):
    model = PUBLIC[name]
    where, params = (" WHERE source=?", (source,)) if source else ("", ())
    columns = ", ".join(model.model_fields)
    with connection() as db:
        total = db.execute(f"SELECT COUNT(*) FROM security_{name}" + where, params).fetchone()[0]
        rows = db.execute(f"SELECT {columns} FROM security_{name}" + where +
                          " ORDER BY timestamp DESC, id LIMIT ? OFFSET ?", (*params, limit, offset))
        return dict(items=[model.model_validate(dict(row)) for row in rows],
                    total=total, limit=limit, offset=offset)
