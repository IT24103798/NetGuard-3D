# Phase 25 · Risk scoring and severity classification

Praween · 20 December 2026 · Praween branch

## Implementation

[Cybersecurity Center](http://127.0.0.1:5173/?mode=security) displays active severity counts and the top ten devices for the selected overview source. The detection list has separate source, category, severity and order controls. Open an alert to inspect the score, input values, weights, points, explanation, model version, UTC evaluation time and linked synthetic evidence. The device badge represents the current active maximum. The alert badge represents its saved assessment even after resolution.

The Phase 24 simulation workflow persists each match and assessment in the same SQLite transaction. Existing outstanding synthetic alerts without an assessment can be processed with Score pending simulations, 25 at a time, or the [bounded API](SECURITY_API_CONTRACT.md). There is no startup backfill. The model is described in [Security risk model](SECURITY_RISK_MODEL.md).

## Database and preservation

The additive migration created security_risk_scores keyed by alert_id referencing security_alerts. Columns store score, severity, serialized factor breakdown, explanation, model_version and evaluated_at in UTC. SQLite checks enforce the score bands and the pairing of null scores with null factors. Indexes support score sorting and device/source/category/time lookups. No legacy row was overwritten. The original required severity column remains a compatibility field. Consumers must use the API or join the assessment table, since the original low placeholder is not the model result.

A temporary Phase 24 upgrade and restore check ran first. The verified live backup is `backend/data/backups/before-security-20261220T132922Z-ce2c02e3d40447cd8e9006fc5d15dba3.db`. Comparing every original table against this snapshot using EXCEPT found no missing or changed original rows, including 5,964 monitoring samples, 11,928 measurements and seven rules. Repeated initialization made no further migration. Integrity returned ok and foreign-key checks returned no rows. No test findings were created in live storage.

The writer transaction selects only active or acknowledged simulation alerts with no saved assessment. The alert primary key prevents concurrent duplicate results. Repeated calls skip even saved unclassified decisions. A later correction or model version requires a separate reviewed reassessment strategy. No endpoint edits or deletes history. There is no real-local scoring path.

## Verification

- Before changes, all 35 Phase 24 detection and simulation tests passed. They are included in the final suite.
- Backend pytest passed 204 tests, including 23 dedicated risk tests. Covered boundaries, alternate validated weights, invalid inputs, evidence failures, frequency caps and expiry, concurrent processing, migration, persistence, source isolation, sorting and resolution.
- Node passed 189 frontend tests. Lint and production build exited 0. Existing Starlette httpx deprecation and Vite bundle size warnings remain.
- Four headless Chrome scripts passed. check_phase23.py used temporary SQLite and intercepted local security API requests to test the alert breakdown, filters, mobile layout, priority list and an unclassified historical alert followed by explicit scoring. check_phase20.py, check_navigation.py and check_phase14.py exercised dashboard navigation, existing resource and simulation controls, 3D campus, lab PC selection, animated markers and camera controls. Mobile checks used viewport emulation.
- Final live GETs verified CSNE, integration, simulation catalogs, security summary, filtered alert history, device status, Swagger registration and dashboard HTTP 200. Seven rules enabled, no live events, alerts, incidents or risk scores. No simulated examples were injected into the running database.

## Files changed in this phase

- Backend security package added risk_engine.py and updated detection_engine.py, models.py, repository.py, routes.py and schemas.py.
- Backend tests added test_risk.py and updated test_detection.py, test_security.py and test_security_simulation.py.
- Frontend components added Risk.jsx and Risk.css and updated Cybersecurity.jsx and Detection.jsx. The service and tests changed in frontend/src/services/securityApi.js and frontend/tests/securityApi.test.mjs.
- Documentation updated check_phase23.py, SECURITY_API_CONTRACT.md and PRAWEEN_CYBERSECURITY_PROGRESS.md alongside this report and SECURITY_RISK_MODEL.md.

## Phase 26 handover

Ready for dashboard planning after approval. Use source-aware priority groups, preserve unclassified results and distinguish current device maxima from historical scores. Render explanations and model versions without recomputing the score in the browser. The list is limited to ten devices, with independently paginated alerts. Plan additional pagination if a full device inventory is needed. Model values are educational and session-dependent. Do not infer confirmed compromise, incident creation or device isolation from any band. Full SOC views, 3D overlays and automated responses remain out of scope.
