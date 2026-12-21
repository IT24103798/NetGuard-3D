# Final test report · 21 December 2026

Tested on Windows 11, Python 3.14.3, Node 24.14.0, npm 11.13.0, Vite 8.4.1 and Chrome via Playwright 1.66.1. The working branch was Praween at 2121ff3 before the Phase 32 edits. Counts are distinct tests per run. Repeated executions are excluded from totals.

| Check | Passed | Failed | Skipped |
|---|---:|---:|---:|
| Backend pytest including service, database and API tests | 228 | 0 | 0 |
| Node frontend tests | 201 | 0 | 0 |
| Chrome regression scripts | 7 | 0 | 0 |

Frontend lint and production build succeeded. Starlette warned about the TestClient httpx integration. Vite warned about the shared 3D chunk. See [setup](../SETUP_GUIDE.md) for reproduction commands.

## Browser evidence

| Script | Observed result |
|---|---|
| check_navigation.py | Desktop and mobile navigation passed with zero horizontal overflow on tested routes |
| check_phase14.py | Campus, faculties, server inventory, logical topology, PC selection, camera, fullscreen and history passed. Animated room marker draw rate 60.0/s at 668 × 648 canvas pixels |
| check_phase20.py | Real monitoring, virtual controls, analytics, local and virtual resources and SOC source comparisons passed at widths 1440 and 390 |
| check_phase23.py | Temporary benign and matched records, retry, evidence, search, pagination, risk and mobile persistence passed |
| check_phase27.py | Complete Phase 32 PC-40 workflow passed including recovery, case resolution, audit references and downloaded CSV. Includes 1280 × 800 laptop check, 1440 desktop and 390 mobile |
| check_phase30.py | Charts, 90 intervals, source and faculty filters, CSV contents and empty mobile state passed |
| check_phase31.py | Mocked host collection, denied permissions, warning display, disabling and evidence passed |

## Data and installation

An isolated directory .phase32-install received tracked project source, a new venv, pinned requirements, Playwright and npm ci (123 packages). pip check and npm ls passed. The isolated build, database initialization, OpenAPI generation, 228 Python tests and 201 Node tests passed. Its initial lint invocation exited 1 because the parent ignores that scratch directory. Explicit npm run lint -- --no-ignore src tests vite.config.js from the isolated frontend passed. Browser runs used the working production build. No existing environment was deleted.

A read-only SQLite connection copied the live database to a temporary backup, then restored into a second temporary file. Integrity and foreign key checks passed on both. Logical SQL dumps matched. The snapshot held 9,116 monitoring samples, 18,230 device measurements, seven synthetic rules and no security findings. The live collector continues normal monitoring. No schema migration was needed. Synthetic relationships, duplicate rejection, invalid actions, scoring and audit history were tested on isolated fixtures.

The live integration inventory had 70 distinct IDs including 40 Computing Lab PCs. Both pc-01 and interface-01 had addresses. The lab API returned 28 nodes, 27 links, five servers and 105 represented PCs. Local telemetry exposed CPU, RAM, swap and storage counters. A separate read-only Windows observation returned OS, RAM, network counters and aggregate authentication data. CPU and cached updates were unavailable on that observation. Firewall and Defender returned restricted. The persistent security collector stayed disabled.

## Performance observations

| Local GET | Median ms | Maximum ms |
|---|---:|---:|
| /api/network/stats | 2.8 | 7.3 |
| /api/security/overview | 68.8 | 82.6 |
| /api/security/analytics/summary | 56.8 | 81.1 |
| /api/security/local/health | 3.6 | 5.1 |

Five sequential reads per endpoint with empty security history. API process working set was 39.3 MiB at sampling. Desktop dashboard/campus/room browser timings were 486/441/170 ms, mobile 148/339/212 ms. JS heap readings went from 20.95 to 21.18 MiB on desktop and 24.81 to 25.07 MiB on mobile. The scene-removal check verified zero canvases after returning to the SOC. These short runs do not establish long-term memory stability.

The Phase 31 single JavaScript entry measured 1,956.61 kB minified and 531.08 kB gzip. Loading views on demand reduced the entry to 309.45 kB and 91.04 kB gzip. The deferred shared 3D chunk measured 924.00 kB and 244.66 kB gzip. These are build sizes, not total transfer across all views.
