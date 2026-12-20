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
def connection(write=False):
    try:
        with closing(database.get_connection()) as db, db:
            db.execute("BEGIN IMMEDIATE" if write else "BEGIN")
            yield db
    except (sqlite3.Error, OSError, ValidationError) as exc:
        raise Unavailable("Security records unavailable") from exc


def ready():
    with connection() as db:
        for name in FIELDS:
            db.execute(f"SELECT id, source, timestamp FROM security_{name} LIMIT 0")
        db.execute("SELECT outcome FROM security_evaluations LIMIT 0")
        db.execute("SELECT version FROM security_rule_definitions LIMIT 0")


def store(event: s.EventInput):
    """Internal only. Save the validated event and its evidence atomically."""
    store_batch([event])


def store_batch(events: list[s.EventInput]):
    with connection() as db:
        for event in events:
            _insert(db, event)


def _insert(db, event):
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


def page(name, source, limit, offset, device_id=None, category=None):
    model = PUBLIC[name]
    table = f"security_{name} AS rec"
    fields = "rec.*"
    category_column = "rec.category"
    if name == "rules":
        table += " LEFT JOIN security_rule_definitions d ON d.rule_id=rec.id"
        fields += ", d.version, d.category, d.description"
        category_column = "d.category"
    elif name == "alerts":
        table += " LEFT JOIN security_evaluations d ON d.alert_id=rec.id"
        fields += ", d.category, d.rule_version, d.explanation, d.evidence_id"
        category_column = "d.category"
    conditions, params = [], []
    for column, value in (("rec.source", source), ("rec.device_id", device_id), (category_column, category)):
        if value is not None:
            conditions.append(column + "=?")
            params.append(value)
    where = " WHERE " + " AND ".join(conditions) if conditions else ""
    with connection() as db:
        total = db.execute(f"SELECT COUNT(*) FROM {table}" + where, params).fetchone()[0]
        rows = db.execute(f"SELECT {fields} FROM {table}" + where +
                          " ORDER BY rec.timestamp DESC, rec.id LIMIT ? OFFSET ?", (*params, limit, offset))
        return dict(items=[model.model_validate(dict(row)) for row in rows],
                    total=total, limit=limit, offset=offset)
