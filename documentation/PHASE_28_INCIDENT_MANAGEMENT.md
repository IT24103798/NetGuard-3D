# Phase 28 · Incident investigation and management

The existing local security router mounts incident_service.py. DashboardShell opens the investigation queue. Analysts select existing alerts in Security Alerts and explicitly create or extend a case. The server derives affected IDs from linked alerts and verifies their integration source. It accepts up to 50 alerts per case. Each alert can belong to one case, including after closure. Concurrent writes serialize with BEGIN IMMEDIATE. Invalid selections roll back as a unit.

## Storage and compatibility

The existing initialization process verifies a SQLite backup before adding security_case_links and security_case_history with lookup indexes. The first table links multiple devices through distinct alert IDs. The second associates each change with a security_audit_logs entry and stores a decision note, status and severity. The creation note supplies the description. UTC creation time comes from security_incidents and update time from the latest audit entry. Legacy cases without history retain their original status and have unavailable descriptions and unclassified severity.

The original security_incidents row keeps one primary device for compatibility. The old status constraint permits open, investigating and closed. Resolved projects to closed in that table. The latest history entry distinguishes the two final states in the API. Device summaries include secondary devices. New associations leave original alert rows unchanged. Alert reads combine legacy and new incident references.

## Evidence and limits

Case severity uses the highest stored Phase 25 severity at association time. Unscored alerts remain unclassified. The UI combines original event and alert times with chronological audit entries and shows saved rule explanations, factors and model versions. The existing evidence endpoint exposes validated synthetic evidence only. Real payloads remain private. The case stores references and decision history, without duplicating original scores or evidence. The detail view loads complete history. Large histories may need incremental rendering.

The local dashboard access policy provides no individual analyst identity. Notes are append-only in the UI. There is no unlink, delete, automated escalation or remediation. A future Phase 29 needs separate approval, authorization, action scope, audit and recovery requirements before any response work.

## Verification

The isolated backend tests exercise lifecycle decisions, duplicates, reference validation, rollback, evidence preservation, audit entries and persistence. documentation/check_phase27.py also exercises multi-device creation, evidence review, decision notes, list recovery, filters and 3D return navigation with temporary SQLite. See the [guide](INCIDENT_INVESTIGATION_USER_GUIDE.md) and [API contract](SECURITY_API_CONTRACT.md).
