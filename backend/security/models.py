"""Additive security migrations and built-in simulation rule registration."""
from contextlib import closing
from datetime import datetime, timezone
import sqlite3
from uuid import uuid4

import database
from . import rules

# Composite references enforce source and device agreement between related rows.
FIELDS = {
    "events": """
        device_id TEXT NOT NULL,
        category TEXT NOT NULL CHECK(length(trim(category)) BETWEEN 1 AND 64),
        description TEXT NOT NULL CHECK(length(trim(description)) BETWEEN 1 AND 1000),
        UNIQUE(id, source, device_id)""",
    "rules": """
        name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 128),
        status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','disabled','enabled')),
        UNIQUE(id, source)""",
    "incidents": """
        device_id TEXT NOT NULL,
        title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 200),
        status TEXT NOT NULL CHECK(status IN ('open','investigating','closed')),
        UNIQUE(id, source, device_id)""",
    "alerts": """
        device_id TEXT NOT NULL,
        event_id TEXT NOT NULL,
        rule_id TEXT,
        incident_id TEXT,
        severity TEXT NOT NULL CHECK(severity IN ('low','medium','high','critical')),
        status TEXT NOT NULL CHECK(status IN ('active','acknowledged','resolved')),
        FOREIGN KEY(event_id,source,device_id) REFERENCES security_events(id,source,device_id),
        FOREIGN KEY(rule_id,source) REFERENCES security_rules(id,source),
        FOREIGN KEY(incident_id,source,device_id) REFERENCES security_incidents(id,source,device_id)""",
    "evidence": """
        device_id TEXT NOT NULL,
        event_id TEXT NOT NULL,
        payload TEXT NOT NULL CHECK(json_valid(payload) AND json_type(payload)='object'),
        FOREIGN KEY(event_id,source,device_id) REFERENCES security_events(id,source,device_id)""",
    "response_actions": """
        device_id TEXT NOT NULL,
        incident_id TEXT NOT NULL,
        action TEXT NOT NULL CHECK(length(trim(action)) BETWEEN 1 AND 128),
        status TEXT NOT NULL CHECK(status IN ('pending','cancelled','completed','failed')),
        UNIQUE(id, source, device_id),
        FOREIGN KEY(incident_id,source,device_id) REFERENCES security_incidents(id,source,device_id)""",
    "audit_logs": """
        device_id TEXT NOT NULL,
        action_id TEXT,
        operation TEXT NOT NULL CHECK(length(trim(operation)) BETWEEN 1 AND 128),
        status TEXT NOT NULL CHECK(status IN ('success','failure')),
        FOREIGN KEY(action_id,source,device_id) REFERENCES security_response_actions(id,source,device_id)"""
}


def definitions():
    for name, fields in FIELDS.items():
        table = "security_" + name
        yield table, f"""CREATE TABLE {table} (
            id TEXT PRIMARY KEY NOT NULL CHECK(length(trim(id)) BETWEEN 1 AND 128),
            source TEXT NOT NULL CHECK(source IN ('real_local','simulation')),
            timestamp TEXT NOT NULL CHECK(timestamp GLOB '????-??-??T??:??:??*Z'
                AND julianday(timestamp) IS NOT NULL),
            {fields})"""
        keys = ["source, timestamp DESC, id", "timestamp DESC, id"]
        if name != "rules":
            keys.append("device_id, source")
        if name in ("alerts", "incidents"):
            keys.append("source, status")
        for i, key in enumerate(keys):
            index = f"idx_{table}_{i}"
            yield index, f"CREATE INDEX {index} ON {table} ({key})"
    yield "security_rule_definitions", """CREATE TABLE security_rule_definitions (
        rule_id TEXT PRIMARY KEY NOT NULL REFERENCES security_rules(id),
        version INTEGER NOT NULL CHECK(version>0),
        category TEXT NOT NULL,
        description TEXT NOT NULL)"""
    yield "security_evaluations", """CREATE TABLE security_evaluations (
        event_id TEXT PRIMARY KEY NOT NULL REFERENCES security_events(id),
        evaluated_at TEXT NOT NULL,
        outcome TEXT NOT NULL CHECK(outcome IN ('matched','benign','ambiguous','invalid','disabled')),
        rule_id TEXT REFERENCES security_rules(id),
        rule_version INTEGER,
        category TEXT,
        explanation TEXT NOT NULL,
        evidence_id TEXT REFERENCES security_evidence(id),
        alert_id TEXT UNIQUE REFERENCES security_alerts(id),
        CHECK((outcome='matched') = (alert_id IS NOT NULL)))"""
    yield "idx_evidence_event", "CREATE INDEX idx_evidence_event ON security_evidence (event_id, source)"
    yield "security_risk_scores", """CREATE TABLE security_risk_scores (
        alert_id TEXT PRIMARY KEY NOT NULL REFERENCES security_alerts(id),
        score INTEGER CHECK(typeof(score)='integer' OR score IS NULL),
        severity TEXT NOT NULL CHECK(severity=CASE
            WHEN score IS NULL THEN 'unclassified' WHEN score=0 THEN 'none'
            WHEN score BETWEEN 1 AND 29 THEN 'low' WHEN score BETWEEN 30 AND 59 THEN 'medium'
            WHEN score BETWEEN 60 AND 79 THEN 'high' WHEN score BETWEEN 80 AND 100 THEN 'critical'
            ELSE '' END AND severity!=''),
        factors TEXT CHECK(factors IS NULL OR json_valid(factors)),
        explanation TEXT NOT NULL,
        model_version TEXT NOT NULL,
        evaluated_at TEXT NOT NULL CHECK(evaluated_at LIKE '%Z' AND julianday(evaluated_at) IS NOT NULL),
        CHECK((score IS NULL)=(factors IS NULL)))"""
    yield "idx_risk_score", "CREATE INDEX idx_risk_score ON security_risk_scores(score DESC)"
    yield "idx_risk_history", "CREATE INDEX idx_risk_history ON security_events(device_id,source,category,timestamp)"


    yield "security_case_links", """CREATE TABLE security_case_links (
        alert_id TEXT PRIMARY KEY NOT NULL REFERENCES security_alerts(id),
        incident_id TEXT NOT NULL REFERENCES security_incidents(id))"""
    yield "idx_case_links", "CREATE INDEX idx_case_links ON security_case_links(incident_id)"
    yield "security_case_history", """CREATE TABLE security_case_history (
        seq INTEGER PRIMARY KEY,
        incident_id TEXT NOT NULL REFERENCES security_incidents(id),
        audit_id TEXT NOT NULL UNIQUE REFERENCES security_audit_logs(id),
        status TEXT NOT NULL CHECK(status IN ('open','investigating','resolved','closed')),
        severity TEXT NOT NULL CHECK(severity IN ('unclassified','none','low','medium','high','critical')),
        note TEXT NOT NULL CHECK(length(trim(note)) BETWEEN 1 AND 4000))"""
    yield "idx_case_history", "CREATE INDEX idx_case_history ON security_case_history(incident_id,seq)"


    yield "security_response_history", """CREATE TABLE security_response_history (
        seq INTEGER PRIMARY KEY,
        action_id TEXT NOT NULL UNIQUE REFERENCES security_response_actions(id),
        alert_id TEXT NOT NULL REFERENCES security_alerts(id),
        target TEXT NOT NULL,
        reason TEXT NOT NULL CHECK(length(trim(reason)) BETWEEN 1 AND 2000),
        actor TEXT NOT NULL,
        previous TEXT NOT NULL,
        resulting TEXT NOT NULL,
        reviewed INTEGER NOT NULL CHECK(reviewed IN (0,1)),
        audit_id TEXT NOT NULL UNIQUE REFERENCES security_audit_logs(id))"""
    yield "idx_response_target", "CREATE INDEX idx_response_target ON security_response_history(target,seq)"


def verify(conn):
    if conn.execute("PRAGMA integrity_check").fetchone()[0] != "ok" or conn.execute(
            "PRAGMA foreign_key_check").fetchone():
        raise sqlite3.DatabaseError("Database verification failed")


def backup():
    folder = database.DB_PATH.parent / "backups"
    folder.mkdir(exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    path = folder / f"before-security-{stamp}-{uuid4().hex}.db"
    with closing(database.get_connection()) as reader, closing(sqlite3.connect(path)) as copy:
        reader.backup(copy)
        verify(copy)
    return path


def initialize():
    """Reserve the writer lock while a second connection backs up committed data."""
    with closing(database.get_connection()) as conn, conn:
        conn.execute("BEGIN IMMEDIATE")
        existing = dict(conn.execute("SELECT name, sql FROM sqlite_master WHERE sql IS NOT NULL"))
        missing = []
        for name, sql in definitions():
            if name not in existing:
                missing.append(sql)
            elif existing[name] != sql:
                raise sqlite3.DatabaseError("Unexpected security schema, migration cancelled")
        path = backup() if missing else None
        for statement in missing:
            conn.execute(statement)
        rules.initialize(conn)
        if missing:
            verify(conn)
        return path
