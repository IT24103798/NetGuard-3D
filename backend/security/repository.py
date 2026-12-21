"""Bound parameters for values. Table names come only from this fixed registry."""
from contextlib import closing, contextmanager, nullcontext
import json
import sqlite3

from pydantic import ValidationError

import database
from . import schemas as s
from .models import FIELDS

PUBLIC = {"events": s.EventView, "rules": s.Rule, "alerts": s.Alert, "incidents": s.Incident}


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
        db.execute("SELECT score FROM security_risk_scores LIMIT 0")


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


def summary(source=None, device_id=None, *, window=None, db=None, priority_offset=0, priority_limit=10):
    from .risk_engine import classify
    where, params = " WHERE 1=1", []
    if source:
        where += " AND source=?"
        params.append(source)
    if device_id:
        where += " AND device_id=?"
        params.append(device_id)
    if window:
        where += " AND unixepoch(timestamp) >= ? AND unixepoch(timestamp) < ?"
        params.extend(window)
    with (nullcontext(db) if db is not None else connection()) as db:
        events = db.execute("SELECT COUNT(*) FROM security_events" + where, params).fetchone()[0]
        active_rows = """ FROM security_alerts a LEFT JOIN security_risk_scores r
            ON r.alert_id=a.id AND a.source='simulation'""" + where + " AND status IN ('active','acknowledged')"
        totals = db.execute("""SELECT COUNT(*) AS active_alerts,
            COUNT(*) FILTER(WHERE r.severity='none') AS no_risk_alerts,
            COUNT(*) FILTER(WHERE r.severity='critical') AS critical_alerts,
            COUNT(*) FILTER(WHERE r.severity='high') AS high_alerts,
            COUNT(*) FILTER(WHERE r.severity='medium') AS medium_alerts,
            COUNT(*) FILTER(WHERE r.severity='low') AS low_alerts,
            COUNT(*) FILTER(WHERE r.score IS NULL) AS unclassified_alerts,
            COUNT(*) FILTER(WHERE r.alert_id IS NULL AND source='simulation') AS pending_scores,
            MAX(r.score) AS risk_score""" + active_rows, params).fetchone()
        priority_total = db.execute("SELECT COUNT(*) FROM (SELECT 1" + active_rows +
                                    " GROUP BY a.device_id,a.source)", params).fetchone()[0]
        priorities = db.execute("""SELECT a.device_id,a.source,COUNT(*) AS active_alerts,MAX(r.score) AS risk_score,
            COUNT(*) FILTER(WHERE r.score IS NULL) AS unclassified_alerts""" + active_rows +
            " GROUP BY a.device_id,a.source ORDER BY risk_score DESC,a.device_id,a.source LIMIT ? OFFSET ?",
            (*params,priority_limit,priority_offset))
        devices = [s.PriorityDevice(**dict(row),severity=classify(row["risk_score"])) for row in priorities]
        case_where = where
        case_params = list(params)
        if device_id:
            case_where = where.replace("AND device_id=?", """AND (device_id=? OR id IN (
                SELECT l.incident_id FROM security_case_links l JOIN security_alerts a ON a.id=l.alert_id
                WHERE a.device_id=?))""")
            case_params.insert(int(bool(source))+1, device_id)
        incidents = db.execute("SELECT COUNT(*) FROM security_incidents" + case_where +
                               " AND status IN ('open','investigating')", case_params).fetchone()[0]
        data = dict(totals)
        if not data["active_alerts"]:
            data["risk_score"] = 0
        return s.Summary(events=events, open_incidents=incidents, priority_total=priority_total, **data,
                         severity=classify(data["risk_score"]), priority_devices=devices)


def page(name, source, limit, offset, device_id=None, category=None, severity=None, sort="newest",
         *, search=None, status=None, window=None, db=None, items_only=False, options=False, case_id=None):
    model = PUBLIC[name]
    table = f"security_{name} AS rec"
    fields = "rec.*"
    order = "rec.timestamp DESC, rec.id"
    category_column = "rec.category"
    if name == "events":
        table += " LEFT JOIN security_evaluations d ON d.event_id=rec.id AND rec.source='simulation'"
        fields += ", d.outcome, d.explanation AS detection_explanation, d.rule_id, d.alert_id"
    elif name == "rules":
        table += " LEFT JOIN security_rule_definitions d ON d.rule_id=rec.id"
        fields += ", d.version, d.category, d.description"
        category_column = "d.category"
    elif name == "alerts":
        table += " LEFT JOIN security_evaluations d ON d.alert_id=rec.id"
        table += " JOIN security_events e ON e.id=rec.event_id"
        table += " LEFT JOIN security_rules ru ON ru.id=rec.rule_id LEFT JOIN security_rule_definitions rd ON rd.rule_id=ru.id"
        table += " LEFT JOIN security_risk_scores r ON r.alert_id=rec.id AND rec.source='simulation'"
        table += " LEFT JOIN security_case_links cl ON cl.alert_id=rec.id"
        fields = """rec.id,rec.timestamp,rec.source,rec.device_id,rec.rule_id,rec.event_id,
            COALESCE(rec.incident_id,cl.incident_id) AS incident_id,rec.status,e.category,d.rule_version,d.explanation,d.evidence_id,
            ru.name AS rule_name,rd.description AS rule_description,
            r.score AS risk_score,COALESCE(r.severity,'unclassified') AS severity,
            CASE WHEN r.score IS NULL THEN 'unclassified' ELSE 'scored' END AS risk_status,
            r.factors,COALESCE(r.explanation,'No stored risk assessment.') AS risk_explanation,
            r.model_version,r.evaluated_at AS scored_at"""
        if sort in ("risk_desc", "risk_asc"):
            direction = "DESC" if sort == "risk_desc" else "ASC"
            order = f"r.score IS NULL, r.score {direction}, " + order
        category_column = "e.category"
    conditions, params = [], []
    if window:
        conditions.append("unixepoch(rec.timestamp) >= ? AND unixepoch(rec.timestamp) < ?")
        params.extend(window)
    if source:
        conditions.append("rec.source=?")
        params.append(source)
    scope = " WHERE " + " AND ".join(conditions) if conditions else ""
    scope_params = tuple(params)
    if case_id:
        conditions.append("COALESCE(rec.incident_id,cl.incident_id)=?")
        params.append(case_id)
    if status == "outstanding":
        conditions.append("rec.status IN ('active','acknowledged')")
    elif status:
        conditions.append("rec.status=?")
        params.append(status)
    if search:
        terms = ["rec.id", "rec.device_id", category_column, "d.explanation"]
        terms += ["rec.event_id","rec.rule_id","ru.name"] if name == "alerts" else ["rec.description","d.rule_id"]
        conditions.append("(" + " OR ".join(f"instr(lower({term}),lower(?))>0" for term in terms) + ")")
        params.extend([search] * len(terms))
    if severity is not None:
        conditions.append("COALESCE(r.severity,'unclassified')=?")
        params.append(severity)
    for column, value in (("rec.device_id", device_id), (category_column, category)):
        if value is not None:
            conditions.append(column + "=?")
            params.append(value)
    where = " WHERE " + " AND ".join(conditions) if conditions else ""
    with (nullcontext(db) if db is not None else connection()) as db:
        if not items_only:
            total = db.execute(f"SELECT COUNT(*) FROM {table}" + where, params).fetchone()[0]
        rows = db.execute(f"SELECT {fields} FROM {table}" + where +
                          f" ORDER BY {order} LIMIT ? OFFSET ?", (*params, limit, offset))
        items = []
        for row in rows:
            data = dict(row)
            if data.get("factors"):
                data["factors"] = s.Breakdown.model_validate_json(data["factors"])
            items.append(model.model_validate(data))
        if items_only:
            return items
        result = dict(items=items, total=total, limit=limit, offset=offset)
        if options:
            for key, column in (("categories",category_column),("devices","rec.device_id")):
                result[key] = [row[0] for row in db.execute(
                    f"SELECT DISTINCT {column} FROM {table}" + scope + " ORDER BY 1 LIMIT 250", scope_params)]
        return result
