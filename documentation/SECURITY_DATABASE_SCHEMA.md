# Security database schema · Phase 22

The existing backend/data/netguard.db remains the only live database. No security rows are seeded. The original monitoring_samples, device_measurements and virtual_device_configs tables remain unchanged.

## Migration and recovery

After the existing initializer, security.models.initialize acquires BEGIN IMMEDIATE. It compares expected named tables and indexes against sqlite_master and refuses conflicting definitions. When objects are missing, a separate reader uses SQLite backup into a new timestamped database under backend/data/backups. Integrity and foreign keys are checked before DDL. Creation and final checks share a transaction, with rollback on exception. Repeated initialization returned None without another backup or additional records. Schema definition changes require an explicit future migration.

The verified pre-migration file is `backend/data/backups/before-security-20261220T124707Z-dba9563542434e7ea30f66881bdf69b8.db`. Treat this local ignored file as sensitive monitoring history. It is intentionally excluded from Git. The lifecycle test triggered this backed-up migration before the planned standalone run. Comparing each original table with the live database using EXCEPT found no missing or changed original rows across 5,477 samples, 10,954 measurements and zero virtual overrides. New monitoring rows continue normally. PRAGMA integrity_check returned ok and foreign_key_check returned no rows. All seven new tables were empty.

An isolated test restored a temporary backup into memory and checked original data, integrity and absence of the new tables. For future recovery stop writers, preserve a separate snapshot of the current database, restore the chosen backup with SQLite's backup API to a separate file and verify integrity, foreign keys and expected history before considering a swap. The live database was never restored or reset. Restarting this version applies missing Phase 22 definitions.

## Tables

All rows have a nonblank TEXT primary key id (up to 128 characters), source restricted to real_local or simulation, and timestamp as UTC text ending in Z. The internal writer uses six fractional digits. All tables except rules carry device_id. Device identity comes from the existing integration inventory instead of a duplicate device table. Historical rows survive interface selection changes. Device validation occurs at event ingestion. Relationship keys include source and, where applicable, device_id to prevent mixing contexts. SQLite foreign keys are enabled on project connections.

| Table | Additional fields and constraints |
|---|---|
| security_events | category 1–64 characters, description 1–1000, unique id/source/device tuple |
| security_rules | name, status draft, disabled or enabled. No rule execution |
| security_incidents | title, status open, investigating or closed. One device per record |
| security_alerts | required event_id, optional rule_id and incident_id, severity low/medium/high/critical, status active/acknowledged/resolved |
| security_evidence | event_id, payload checked as a JSON object. Multiple rows per event allowed |
| security_response_actions | incident_id, action, status pending/cancelled/completed/failed. Storage only |
| security_audit_logs | optional action_id, operation, status success/failure |

Indexes cover newest-first reads with and without source, device/source lookups on device-bound tables, and source/status for incidents and alerts. Foreign keys use SQLite's default no-action behavior. No cascade deletes or retention job were added. The existing CSNE history cleanup operates separately.
