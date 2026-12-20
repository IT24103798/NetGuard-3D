# Phase 23 · Security event simulation

Praween · 20 December 2026 · Praween branch

## Using the simulator

Open [Cybersecurity Center](http://127.0.0.1:5173/?mode=security). In Security simulation select a scenario and an eligible device, set the number of records from 1 to 10 and press Generate synthetic event. The default scenario is benign. Each deliberate submission persists one batch. The overview refreshes after success. A real-only overview switches to simulation so the new count is visible. The recent log resets to simulation and supports exact device ID, category and source filters, ten rows per page, UTC times and expandable details. Refresh log reloads history. Refresh at the top also reloads the inventory.

No startup events or background producer exist. No login, malware, device operation, network traffic to virtual addresses or host resource allocation is performed by the scenario generator. The existing local CSNE monitoring service remains independent. A failed response may follow a successful commit, so check history before submitting again.

## Data flow and limits

1. The Phase 20 virtual inventory supplies device identities. The observed catalog had 61 eligible targets including com-lab-pcs-01 through com-lab-pcs-40. The Internet cloud, grouped wireless clients, grouped workstations and administratively disabled devices are excluded. Live simulation failures and browser resource usage are unavailable to the backend.
2. The [scenario catalog](SECURITY_SCENARIO_CATALOG.md) supplies bounded synthetic values. The server chooses the simulation source, generates a UUID per request and event, and records UTC timestamps. A request-local random seed can repeat numeric values only.
3. Phase 22 event_service.normalize validates each event and device reference. The repository commits the batch as one transaction across security_events and security_evidence. Each evidence payload includes a synthetic flag, scenario and session identifiers, sequence, metric and value. No schema change, migration or new dependency was needed.
4. GET /events reuses existing pagination with added filters. Only the dedicated evidence route returns validated simulator fields. See the [API contract](SECURITY_API_CONTRACT.md). Counts include stored records only. An event is not a detection or verification of device security.

## Verification

- Backend pytest from backend passed 170 tests including the eight scenarios, invalid requests, real and unknown devices, disabled devices, deterministic evidence, unique IDs, UTC, persistence and atomic rollback. Node passed 187 frontend tests. No skipped tests. Lint and production build exited 0. The Starlette test client deprecation and Vite chunk size warnings remain.
- Four headless Chrome scripts passed. check_phase23.py routes API calls to a FastAPI TestClient with temporary SQLite storage. A forced 503 followed by manual retry verified a two-event benign batch, summary updates, evidence, filtering and persistence after mobile-width reload. An initial label selector timeout was corrected using combobox roles. The other scripts were check_navigation.py, check_phase14.py and check_phase20.py covering existing CSNE flows. The marker test observed 60 draws per second. Mobile coverage used viewport emulation.
- Live GETs verified four Swagger operations, dashboard availability, 28 campus nodes, 27 links and 105 represented PCs. SQLite integrity returned ok and no foreign key violations. At verification there were 5,671 existing monitoring samples and 11,342 device measurements. Events, evidence, alerts, incidents and response actions remained empty. No live generation request was made.
- Files added or updated include backend/security/{simulation,repository,routes}.py, backend/tests/{test_security,test_security_simulation}.py, frontend/src/components/{Cybersecurity.jsx,Cybersecurity.css,SecuritySimulation.jsx}, frontend/src/services/securityApi.js, frontend/tests/securityApi.test.mjs, documentation/check_phase23.py, this report, the catalog, API contract and PRAWEEN_CYBERSECURITY_PROGRESS.md.

## Phase 24 handover

Await approval before implementing detection. A future consumer should read persisted events by unique ID, maintain source separation, validate evidence units and provenance, and avoid duplicate processing across restarts. Include the benign scenario in comparison tests. Keep synthetic values independent of actual device health. Decide on retention and workload limits before sustained use. Current bounds apply per submission, with no automatic cleanup or background generation. No detection, scoring, alerts, incident creation, isolation or 3D security overlays were implemented.
