# Phase 20 integration report

Praween · 20 December 2026 · master

## Baseline and implementation

Inspection started with existing VirtualLab.jsx and VirtualLab.css edits for the collapsible bottom panel. They were preserved. No branch switch, commit or push. The implementation adds a read-only FastAPI router, Pydantic response models and an optional browser adapter. See the [contract and JSON examples](CSNE_CYBERSECURITY_API_CONTRACT.md).

| Area inspected | Evidence and boundaries |
| --- | --- |
| Earlier CSNE work through 14 | React/Vite App and DashboardShell provide overview, local monitoring, campus and room navigation. FastAPI starts independent network and resource workers. The existing monitor checks loopback and approved local interfaces and saves samples. Campus and room use React Three Fiber with the campus.json snapshot. Individual completion criteria for every early phase were unavailable. |
| Campus | 28 logical nodes, 27 links, Computing and Engineering with nine nodes each, Server Room with six nodes including five servers, four Core nodes. Computing Lab expands into one switch and com-lab-pcs-01 through com-lab-pcs-40. Other PC groups have no individual inventories. |
| 15–16 | Simulation controls, failures, recovery and connectivity are browser state. Saved device edits, enablement and reset use validated configuration overrides. Browser configuration and real host inventory stay separate. |
| 17 | Network Analytics derives simulated traffic, congestion, latency, loss, reachability and session history. No real link utilization or measured local packet loss series was found. |
| 18 | Local CPU, RAM, swap, system disk, uptime and interface rates come from the psutil sampler. Browser models implement independent Computing Lab CPU, RAM, swap, unmet demand, workload, storage, warnings and history. No independent modeled PC uptime or live server-side simulation feed was found. |
| 19 | Progress notes end at 18.5. No separate Phase 19 specification or completion evidence was located. No completion inferred. |

## API and SQLite

Existing GET routes include /, /api/health, /api/devices, /api/network/{topology,stats,history}, /api/interfaces, /api/resources/local, /api/lab/{devices,topology,stats,computers}, /api/lab/computers/{group_id}, /api/virtual/configurations and its device detail route. Existing interface PUT, configuration PATCH and POST reset remain unchanged.

Five new GET routes under /api/integration expose capabilities, devices, devices/{device_id}, devices/{device_id}/telemetry and telemetry. Existing health is reused. Bulk reads use one configuration query, current inventory and cached measurements. Local-only reads skip virtual storage. No new discovery or measurements occur on the request path. The browser adapter is available for future consumers without changing the dashboard or Coming Soon placeholder.

SQLite monitoring_samples and device_measurements continue storing real history. virtual_device_configs supplies validated overrides. No resource history table or cybersecurity tables were added. No migration, backup requirement, reset or retention change. Live read-only integrity_check returned ok before and after. Sample counts increased from 5,108 to 5,163 during monitoring. An isolated database with a saved override remained byte-identical across integration reads.

## Verification

| Check | Observed result |
| --- | --- |
| backend, python -m pytest -q | 127 passed. One Starlette TestClient httpx deprecation warning. |
| node --test frontend/tests/*.test.mjs | 182 passed, zero skipped |
| npm --prefix frontend run lint and run build | Both exited 0. Vite warned about the existing large JS chunk (1,850.13 kB). |
| Local API and UI | All five new routes validated against Pydantic. Live collection had 68 virtual and two local records. Health running and dashboard HTTP 200. |
| Adapter interoperability | Node evaluated default simulation state against live API rows. Pydantic accepted all 68 virtual rows with 40 PC CPU readings and 27 logical throughput values. |
| documentation/check_phase20.py | Headless Chrome passed at 1440 and 390 px widths with local reads only. Checked dashboard navigation, campus canvas, three zone counts, panel toggle, lab canvas, 41 entries, PC-40 details, analytics, resources and placeholder. |
| documentation/check_navigation.py | Failed at its no-request assertion. The older check blocked loopback API reads including virtual configurations. |
| documentation/check_phase14.py | Campus mesh, zone inventories, logical topology and lab entry passed. Two attempts failed the minimum marker frame assertion. Later checks in this script remain unverified. The current smoke check does not measure animation speed. |

Playwright was installed in .venv-local for Chrome checks. No runtime dependency changed. The backend was restarted to load the router. The local sampler indicated low free system disk space during verification.

## File inventory and handover

- Updated backend/main.py to register backend/integration.py.
- Added backend/tests/test_integration.py, frontend/src/services/integration.mjs, frontend/tests/integration.test.mjs and documentation/check_phase20.py.
- Added this report, documentation/CSNE_CYBERSECURITY_API_CONTRACT.md and PRAWEEN_CYBERSECURITY_PROGRESS.md.

Phase 21 can use version 1.0 after approval. Confirm the Phase 19 handover and decide whether browser-only simulated data meets the next consumer's requirements. Treat missing and stale values explicitly and keep resource warnings independent. Investigate the legacy animation regression before claiming full 3D acceptance. For Phase 22 agree on persistence scope, privacy, source keys, timestamp semantics and retention, then plan SQLite backup, non-destructive migration and integrity tests. No detection, incidents, isolation or security storage implemented.
