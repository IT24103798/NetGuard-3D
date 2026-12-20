# Phase 22 · Cybersecurity architecture

Praween · 20 December 2026 · master

## Scope

The Phase 21 baseline left two planning questions open. Kavindu's Phase 19 sign-off remains unconfirmed, and live virtual measurements belong to each browser session. Neither blocks local record storage. No simulated measurements are imported. The Phase 20 adapter continues to operate in the browser. The backend uses integration.devices for inventory readiness, integration.device for event validation and integration.telemetry for device status. The live inventory retained 70 unique IDs including 68 virtual identities and 105 represented PCs.

## Components

| File | Responsibility |
|---|---|
| backend/main.py | Initialize CSNE then security storage before workers, register router, convert repository failures to 503 |
| backend/security/__init__.py | Package boundary |
| backend/security/models.py | SQLite definitions, verified backup and transactional migration |
| backend/security/schemas.py | Typed internal inputs and validated public responses |
| backend/security/event_service.py | Internal normalization, identity and source checks, explicit recording only |
| backend/security/repository.py | Parameterized reads and atomic event/evidence persistence |
| backend/security/routes.py | Seven GET operations under the existing local dashboard policy |
| frontend/src/components/DashboardShell.jsx, Cybersecurity.jsx, Cybersecurity.css and frontend/src/App.css | Replace placeholder and sidebar badge with responsive overview, service statuses and counts |
| frontend/src/services/securityApi.js | Fetch and validate health and filtered summary, cancel stale requests |
| backend/tests/test_security.py, backend/tests/test_resources.py, frontend/tests/securityApi.test.mjs and documentation/check_phase20.py | Temporary database tests, lifecycle isolation, service and browser regression coverage |

Open [Security Overview](http://127.0.0.1:5173/?mode=security). The overview reads on entry, source change and Refresh. It clears old counts while loading. A failed request offers Retry and does not manufacture zeros. Database unavailability leaves service status visible when health is reachable. Detection remains disabled. Empty lists and an unassessed device carry no assurance of safety.

## Internal event flow

Only a future trusted internal producer can call event_service.record(payload). It runs normalize first. A valid event requires an existing source-matched device, nonblank category and description, a timezone-aware timestamp and optional JSON object evidence. IDs default to UUID4. Explicit IDs are supported. Input fields outside the schema are rejected. Evidence is limited to 65,536 serialized bytes. Duplicate IDs roll back. Evidence stays internal. Producers must minimize descriptions and evidence and exclude credentials. No producer, polling worker, detection engine, risk calculation, event generator or response executor was added.

## Verification

- Backend pytest 146 passed. Frontend Node 185 passed. Lint and production build exited 0. Starlette warned about its httpx test client and Vite reported a large JS chunk (1,853.89 kB). No new dependencies.
- Chrome check_navigation.py, check_phase14.py and check_phase20.py passed. Coverage includes both navigation widths, campus zones, logical topology, room PC selection, camera reset, fullscreen, markers at 60 draws/s in this run, simulation pause/resume/reset and workload, virtual memory, security filters and live totals. Mobile is viewport emulation. A separate browser-only health failure check confirmed hidden counts and successful Retry.
- Swagger published seven GET-only security routes. Live responses validated for all seven, both device sources and unknown-device 404. The five integration routes, CSNE health, network statistics, lab statistics, individual computers, configuration and resource APIs responded successfully.
- During the first full suite the existing lifecycle test mocked only the CSNE initializer and triggered the backed-up live migration earlier than intended. It now mocks both initializers. Security fixtures used temporary databases. The full suite was rerun. No test records were inserted into live tables. See [database verification](SECURITY_DATABASE_SCHEMA.md).
- Updated PRAWEEN_CYBERSECURITY_PROGRESS.md and the [API contract](SECURITY_API_CONTRACT.md).

## Handover

Ready for Phase 23 planning after approval. Keep real and simulated inputs separate. Agree on future event provenance, retention and browser session boundaries before adding a producer. Local Origin policy does not provide remote user authentication. Health checks establish current table access and validator readiness only. Phase 23 simulation, Phase 24 detection and the Phase 26 SOC interface remain out of scope.
