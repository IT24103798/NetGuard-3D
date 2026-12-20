# Phase 21 test results · 20 December 2026

Windows 11, 8 logical processors, 7.8 GiB usable RAM, Python 3.14.3 in .venv-local, FastAPI 0.166.0, Pydantic 2.14.4, psutil 7.2.2, Node 24.14.0, React 19.3.1, Three 0.187.0, Vite 8.4.1. Local production build on 5173 and API on 8000. Chrome headless through Playwright 1.66.1 with SwiftShader enabled. Mobile checks use viewport emulation.

## Automated checks

| Command | Final outcome |
|---|---|
| python -m pytest -q from backend | 130 passed including three added regressions, one Starlette httpx deprecation warning |
| node --test --test-reporter=spec frontend/tests/*.test.mjs | 182 passed |
| npm.cmd --prefix frontend run lint | Exit 0 |
| npm.cmd --prefix frontend run build | Exit 0 in 1.76 s, 1,850.13 kB JS chunk, 504.24 kB gzip |
| python -m pip check and npm.cmd --prefix frontend ls --depth=0 | No broken Python requirements or reported missing direct npm dependencies |
| python documentation/check_navigation.py | Passed repeated desktop and mobile navigation, including reopening the room and checking overflow |
| python documentation/check_phase14.py | Passed mesh selection, zones, logical topology, marker animation and pause, room details, PC-40, switch, fullscreen, camera reset and history |
| python documentation/check_phase20.py | Passed both viewports including simulation controls, analytics, local and virtual resources and Coming Soon |

Final suite total 312 unit/API/model tests and three standalone browser scripts, 315 passed, zero failed or skipped. Browser scripts are counted once each. Two interim runs of the expanded check_phase20 script timed out targeting a hidden option and then an exact label. Scoping to the visible inventory and the appropriate select resolved both. Retries, dependency checks, lint, build and live measurements are separate from the 315.

## Live API measurements

Ten consecutive GETs per path via a reused httpx client with approved Origin. Milliseconds include the local HTTP round trip and successful status check. Pydantic validation occurred after timing and passed for all 50 responses. This sample does not characterize concurrent load.

| Path under /api/integration | Median ms | Max ms |
|---|---:|---:|
| /capabilities | 3.46 | 6.04 |
| /devices | 47.66 | 54.37 |
| /devices/com-lab-pcs-40 | 8.72 | 69.51 |
| /devices/pc-01/telemetry | 34.29 | 55.39 |
| /telemetry | 48.69 | 133.86 |

Unknown device returned 404. OpenAPI regression asserts exactly five GET-only paths. Tests cover 403, 405, nulls, invalid ranges and times, stale probes at the 10-second boundary, expired resources, byte/s to decimal Mbps, source isolation and saved settings. Three bulk reads produced three configuration SELECTs. Local-only telemetry produced none.

## Local counters and storage

Compared the cached local sample to subsequent Windows reads via psutil, the same library used by the sampler. This checks collection and conversion with timing differences. It is not an independent hardware calibration.

| Reading | Dashboard API | OS comparison |
|---|---:|---:|
| CPU | 26.0% | 27.5% over 0.5 s |
| RAM | 94.99% | 95.0% |
| Uptime | seconds | 2 s difference |
| RAM, swap and system volume | all capacities equal | absolute usage differences 1.5, 0.0 and 0.1 MiB |
| Selected interface | RX and TX rates present | counters advanced 320 and 176 bytes |

Host and selected interface both online with fresh probes. Network history returned 30 samples. SQLite mode=ro integrity_check returned ok twice, foreign_key_check returned no violations. At first read 5,388 monitoring_samples matched 10,776 real device_measurements across two IDs, zero per-sample count mismatches and zero virtual_device_configs. Reopening showed 5,403 samples with ID 1 still present. Temporary database tests exercised saved configuration and confirmed byte preservation on integration reads. No persisted resource history table.

## Browser and model measurements

| Viewport | Dashboard hero ms | Campus building ms | Room canvas + inventory ms | JS heap before/after 14 GiB demand |
|---|---:|---:|---:|---:|
| 1440 × 900 | 601 | 407 | 127 | 17.40 / 17.63 MiB |
| 390 × 900 | 355 | 514 | 98 | 22.07 / 22.33 MiB |

One pass each, desktop first in a shared browser page. These are elapsed times to selectors including navigation actions, not full scene paint or sustained memory profiling. No uncaught page errors, console errors, HTTP errors or unexpected request failures in the final expanded run. Navigation cancellations are excluded. Separate 1440 × 1000 marker run observed 60.0 instanced draws/s over three seconds on a 668 × 648 canvas. This assumes 40 reachable PCs at normal workload.

Pause, 3× speed, high workload, resume and reset to 1× normal passed. Applying 14 GiB to PC-40 showed 2 GiB unallocated and clearing the override succeeded. The model uses numeric byte arithmetic. The small JS heap change supports that behavior but does not measure whole-system memory. Node evaluated both profiles against live integration rows. Pydantic accepted 68 unique virtual rows per profile, 40 PC resource records and 27 link throughputs. CPU ranged from 15–45% normal and 65–95% high. RAM, swap and storage stayed within capacities.
