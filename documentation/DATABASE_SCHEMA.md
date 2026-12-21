# SQLite schema

The backend stores data in backend/data/netguard.db. The following table inventory was read from the Phase 32 database. No data values are included. See [security schema](SECURITY_DATABASE_SCHEMA.md) for the original migration and [case history](PHASE_28_INCIDENT_MANAGEMENT.md) for compatibility details.

| Table | Columns | Referenced tables |
|---|---|---|
| device_measurements | measurement_id (PK), sample_id, device_id, device_name, ip_address, status, latency_ms, checked_at, source, reason | monitoring_samples |
| monitoring_samples | sample_id (PK), checked_at, total_devices, online_devices, unreachable_devices, unknown_devices, average_latency_ms | - |
| security_alerts | id (PK), source, timestamp, device_id, event_id, rule_id, incident_id, severity, status | security_events, security_incidents, security_rules |
| security_audit_logs | id (PK), source, timestamp, device_id, action_id, operation, status | security_response_actions |
| security_case_history | seq (PK), incident_id, audit_id, status, severity, note | security_audit_logs, security_incidents |
| security_case_links | alert_id (PK), incident_id | security_alerts, security_incidents |
| security_evaluations | event_id (PK), evaluated_at, outcome, rule_id, rule_version, category, explanation, evidence_id, alert_id | security_alerts, security_events, security_evidence, security_rules |
| security_events | id (PK), source, timestamp, device_id, category, description | - |
| security_evidence | id (PK), source, timestamp, device_id, event_id, payload | security_events |
| security_incidents | id (PK), source, timestamp, device_id, title, status | - |
| security_response_actions | id (PK), source, timestamp, device_id, incident_id, action, status | security_incidents |
| security_response_history | seq (PK), action_id, alert_id, target, reason, actor, previous, resulting, reviewed, audit_id | security_alerts, security_audit_logs, security_response_actions |
| security_risk_scores | alert_id (PK), score, severity, factors, explanation, model_version, evaluated_at | security_alerts |
| security_rule_definitions | rule_id (PK), version, category, description | security_rules |
| security_rules | id (PK), source, timestamp, name, status | - |
| virtual_device_configs | device_id (PK), overrides_json, updated_at | - |

Stable IDs join the inventory to telemetry and evidence. Source and device constraints separate local and simulated rows. The latest case history gives the four-state lifecycle. The original incident row projects resolved to closed. Multi-device responses use the actual target from security_response_history. The primary incident device anchors the old composite key.

Use SQLite backup on a consistent connection. Check integrity_check for ok and foreign_key_check for no rows, restore to a new scratch database and compare logical contents before considering a restore. Never overwrite the running database. No schema changes were required in Phase 32.
