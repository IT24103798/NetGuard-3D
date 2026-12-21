# Phase 31 · Real local security monitoring

Real Local Security Monitoring is an opt-in, single-backend-process collector. The API reuses the local Origin policy, stable pc-01 identity, integration telemetry, validated security events, SQLite transactions, SOC and analytics. The page separates current readings from saved history and recent local alerts. No database migration or new dependency is required.

## Data flow

The session starts disabled. Enable schedules a background timer. Each completed attempt schedules the next after the configured delay. Collection is serialized. Disabling cancels future attempts and invalidates pending results. The bounded Windows query may finish after disable but its result is discarded. Shutdown disables monitoring. A browser refresh reads state without restarting collection.

The latest in-memory snapshot updates after successful validation. The collector writes a real_local event and structured evidence on first observation or a firewall, Defender or update status change. Other changing observations are saved at most hourly. Identical snapshots are suppressed across restarts. Event timestamps can therefore precede the latest collection time. Existing records remain intact.

## Defensive rule

LOCAL-FW-01 version 1 is registered on a qualifying observation. It requires three explicit false values from Windows Firewall ActiveStore for Domain, Private and Public. Partial results, denied access and missing profiles cannot trigger it. The first match writes a review alert, evaluation, evidence reference and rule definition atomically. An outstanding alert suppresses duplicates. Later readings do not automatically resolve an alert. The original table requires a low review label. The public risk value remains unclassified with no score. Synthetic evaluation counters and scoring exclude local records.

Only confirmed readings of these policy flags are reported. The rule cannot establish compromise or whether another product protects the host. Analysts may investigate the advisory using the existing real-local incident workflow. Local data cannot launch virtual response actions or open unrelated campus objects. CSV exports retain identifiers and omit raw evidence.

## Verification and handoff

Tests in backend/tests/test_local_monitor.py and documentation/check_phase31.py use mocked collection and temporary SQLite. The standalone read-only smoke check used Windows 11 with the existing sampler. It returned utilization and network counters. Firewall and Defender were restricted. The Windows queries returned zero recorded logons in their window and zero matching offline updates. Neither result proves full coverage.

Phase 32 requires a separate approved scope. Retain the default-off setting, bounded reads, stable identity, evidence minimization and source-specific risk handling. Evaluate retention, access controls and single-process scheduling before any deployment beyond this local dashboard.
