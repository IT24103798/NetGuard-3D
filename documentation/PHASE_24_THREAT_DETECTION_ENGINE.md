# Phase 24 · Rule-based threat detection

Praween · 20 December 2026 · Praween branch

## What changed

The [Cybersecurity Center](http://127.0.0.1:5173/?mode=security) now shows synthetic detection status, processed events, enabled rules and generated alerts. Expand Detection rules to read each version and condition. Use alert source and category filters and expand a record to see its explanation, affected device, UTC time, event ID and synthetic evidence. Overview totals may be scoped independently. Detection totals always describe the simulation engine. An empty alert list makes no claim about real security.

Phase 23 generation now returns a match count and per-event outcomes. The simulator, existing event validator and Phase 20 inventory remain in use. The new engine reads only persisted simulation records inside the write transaction. It records an outcome for each, linking matches to the original evidence, event and new alert. All batch writes roll back together if processing fails.

Use Evaluate pending to process up to 25 earlier records at a time. The [API](SECURITY_API_CONTRACT.md) allows 1–50 per call. No background job runs. A SQLite immediate transaction serializes selection and persistence. The event primary key on the evaluations table prevents duplicate processing across refreshes, concurrent requests and restarts. Outcomes are terminal. See the [rule catalog](SECURITY_DETECTION_RULES.md) for the evidence checks and limits.

## Storage and recovery

The Phase 22 backup mechanism verified `backend/data/backups/before-security-20261220T131430Z-db40983dc7a64ff5bbaf599f12564359.db` before the additive migration. The SQLite integrity check returned ok and foreign_key_check returned no violations. Comparing each original table against the backup using EXCEPT found no lost or changed original rows, including 5,792 monitoring samples and 11,584 measurements. Reinitialization required no additional migration. Keep the backup local and sensitive. Follow the [database recovery procedure](SECURITY_DATABASE_SCHEMA.md) before any restoration.

- security_rules now has seven built-in simulation definitions with preserved status on restart.
- security_rule_definitions extends each registered rule with a version, event category and human-readable condition.
- security_evaluations stores one outcome per event, UTC evaluation time, rule and version where applicable, category, explanation, original evidence ID and optional unique alert reference.
- security_alerts and security_evidence are reused. The evidence lookup index covers event_id and source. No legacy tables or device identifiers were replaced.

## Validation

Before development all 24 Phase 23 synthetic tests passed. The final backend suite had 181 passes, the frontend suite had 188 passes and four headless Chrome scripts passed. No skipped or failing tests in the final runs. Frontend lint and production build exited zero. Existing Starlette httpx deprecation and Vite bundle size warnings remain.

Temporary database tests cover all seven inclusive rule boundaries, benign and ambiguous observations, invalid numbers and labels, disabled rules across startup, unknown devices, real-source exclusion, atomic rollback, repeated evaluation and concurrent processing. A numeric 1 initially passed the synthetic literal check. An explicit boolean check and regression test now reject it.

The extended check_phase23.py uses an isolated database. It verified a benign batch, a fictional flagged-item match, overview updates, mobile alert explanation, device status, evidence and filters. check_phase20.py, check_navigation.py and check_phase14.py passed including desktop/mobile navigation, resource monitoring, playback controls, 3D campus and room interactions. Mobile was viewport emulation. Live read-only checks found all seven rules enabled and zero events, evaluations, alerts and incidents. No live test findings were generated.

## Files

- backend/security/alert_service.py, detection_engine.py and rules.py implement simulation-only evaluation.
- backend/security/models.py, repository.py, routes.py, schemas.py and simulation.py implement persistence, APIs and batch integration.
- backend/tests/test_detection.py, test_security.py and test_security_simulation.py cover the updated contract.
- frontend/src/components/Detection.jsx, Cybersecurity.jsx, Cybersecurity.css, SecuritySimulation.jsx and useSecurityRead.js implement the dashboard and shared reads. frontend/src/services/securityApi.js and frontend/tests/securityApi.test.mjs cover client requests.
- documentation/check_phase20.py and check_phase23.py update the regression checks. This report, SECURITY_DETECTION_RULES.md, SECURITY_API_CONTRACT.md and PRAWEEN_CYBERSECURITY_PROGRESS.md document the handover.

## Phase 25 boundary

Ready for Phase 25 planning after approval. Use stable alert, rule version and event references to keep any future assessments traceable and avoid duplicate scoring. Define a scoring policy and input provenance separately. The fixed low legacy severity is not a calibrated score. Risk remains unclassified. Current rules use single synthetic observations and do not correlate sessions or consume browser or real telemetry. No incident creation, response automation, isolation or 3D security overlays were added.
