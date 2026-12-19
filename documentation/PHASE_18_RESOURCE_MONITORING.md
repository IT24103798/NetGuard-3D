# Phase 18 — Resource monitoring and virtual memory

Completed 19 December 2026. Resource Monitor gives students two views. **REAL LOCAL DATA** describes the FastAPI host. **SIMULATION DATA** models the Computing Lab using numeric calculations. No agent contacts the virtual PCs.

| Phase | Delivered |
|---|---|
| 18.1 | Architecture and separation of host and simulation data |
| 18.2 | Read-only local sampler, API and Local System dashboard |
| 18.3 | Deterministic lab inventory, workload model and availability |
| 18.4 | Memory overrides, controls, warnings and shared history |
| 18.5 | Regression testing, live checks and handover |

GitHub Kavindu was queried directly. The remote HEAD matched local ed14e69ba6b7b1f81b82c7ab09fb21dbc14a0d43 (18.4), with parent fcf5b6a56adee5516edd9a76edbb9ccc1c1ec710 (18.3). All 14 combined files matched development before the 18.5 test addition.

## Local System

In backend/main.py the FastAPI lifespan starts and stops two independent workers. backend/monitoring_service.py runs the existing registered local endpoint monitor at five-second intervals. backend/resources.py runs ResourceSampler on a separate thread, waiting three seconds after each collection. It reads psutil counters and keeps the latest usable sample under a lock in memory. Requests return a copy. Resource samples are never inserted into network history. backend/network/devices.py controls which local interfaces appear. No scan or remote telemetry is involved.

### GET /api/resources/local

backend/resource_routes.py defines the schema. backend/local_access.py requires a loopback client and an Origin of http://localhost:5173 or http://127.0.0.1:5173. Other requests receive 403. The handler sets Cache-Control no-store. A fresh snapshot returns 200, initial warm-up returns empty 202, and a missing or expired sample after ten seconds returns 503. The following table uses ? for nullable values.

| Field | Type and meaning |
|---|---|
| source | Literal local |
| measured_at_utc | ISO 8601 UTC timestamp |
| uptime_seconds | Integer? since host boot |
| cpu | Object with percent (number?), physical_cores and logical_processors (integer?) |
| ram | Object? with total_bytes, available_bytes, used_bytes (integers) and percent (number?) |
| swap, disk | Each an object? with total_bytes, free_bytes, used_bytes (integers) and percent (number?) |
| interfaces | Array? of objects with name (string), up (boolean?), rx_bytes and tx_bytes (integer?), rx_bytes_per_second and tx_bytes_per_second (number?) |

RAM used equals total minus available. Disk is the system volume. Swap follows the platform's psutil accounting. The first CPU reading primes the collector. Interface rates use nondecreasing counter differences divided by positive monotonic elapsed seconds up to ten. New, down or missing interfaces and counter resets can leave rates unavailable. Individual failed reads yield null. Zero is a valid measurement. UI conversions use bytes / 2^30 for GiB and bytes/s × 8 / 10^6 for Mbps.

In frontend/src/resources/, LocalSystem.jsx uses useLocalResources.js and localResources.mjs. Requests run serially every three seconds after completion with a five-second timeout. A failed request retains previous data, marked stale ten seconds after measurement. Retry delays double from three seconds to a maximum of 30. Retry now requests an earlier attempt. A 403 clears data and stops polling. Unmount cancels work. Simulation controls have no path to this worker.

## Virtual Computing Lab

frontend/src/resources/resourceModel.mjs uses the configured inventory in campus order. The 40 stable IDs run from com-lab-pcs-01 through com-lab-pcs-40. They represent the existing group within 105 wired PCs. Campus totals remain 28 nodes and 27 links.

| Capacity | One PC | Lab |
|---|---:|---:|
| Cores | 4 | 160 |
| RAM (GiB) | 8 | 320 |
| Swap (GiB) | 4 | 160 |
| Combined (GiB) | 12 | 480 |
| Storage (GiB) | 256 | 10,240 |

For PC number i (1–40) and simulated seconds t, let f = (1 + sin(t / 15 + i)) / 2. Storage used is 48 + 4 × (i − 1) GiB. Automatic demand rounds to the nearest MiB. Network workload operates independently.

| Resource workload | Active CPU % | Automatic demand GiB |
|---|---|---|
| Normal (default) | 15 + 30f | 2 + 3f |
| High | 65 + 30f | 7 + 4f |

MemoryPanel.jsx accepts finite numeric overrides from zero to 16 GiB in 0.5 GiB steps per PC. Zero overrides automatic demand. Clear override returns just that PC to the current profile. For active demand D, RAM = min(D, 8), swap = min(D − RAM, 4) and unallocated = D − RAM − swap. This educational model performs arithmetic only. It does not implement OS paging, allocate matching host resources or generate network traffic.

| Tested demand (GiB) | RAM | Swap | Unallocated |
|---:|---:|---:|---:|
| 0 | 0 | 0 | 0 |
| 4 | 4 | 0 | 0 |
| 8 | 8 | 0 | 0 |
| 10 | 8 | 2 | 0 |
| 12 | 8 | 4 | 0 |
| 14 | 8 | 4 | 2 |
| 16 | 8 | 4 | 4 |

### Availability regression matrix

Each automated case starts healthy. lab/configuredTopology.mjs and the analytics inventory distinguish device availability from reachability. A suspended device releases active CPU, RAM and swap, retains storage and installed capacity, and resumes its override upon recovery. Upstream loss leaves computation running.

| Case | Active | Reachable |
|---|---:|---:|
| Healthy | 40 | 40 |
| One disabled | 39 | 39 |
| Direct PC failure | 39 | 39 |
| Lab switch failure | 40 | 0 |
| Computing router failure | 40 | 0 |
| Core switch failure | 40 | 0 |
| One VLAN mismatch | 40 | 39 |
| One subnet mismatch | 40 | 39 |
| All suspended | 0 | 0 |

Active CPU ≥90%, RAM ≥85%, positive swap and positive unallocated demand trigger per-PC warnings. Storage ≥90% applies even during suspension. This threshold was tested synthetically because the virtual maximum is 204/256 GiB. Multiple warnings count once per affected PC. These indicators carry no security severity.

## Session and handover

frontend/src/App.jsx owns the shared clock and dispatches through analytics/useAnalyticsHistory.js and analytics/simulationSession.mjs. lab/simulation.mjs owns time, speed and failures. resources/resourceHistory.mjs handles profile, overrides and aggregate history. ResourceMonitor.jsx selects the view. VirtualResources.jsx, MemoryPanel.jsx, ResourceCharts.jsx and Resources.css present the model inside DashboardShell.

While running in virtual views with configuration loaded, the shared tick accepts at most one observation per two-second simulated bucket, retaining the latest 300. A delayed tick records only the observed bucket. analytics/history.mjs supplies chart gaps. Observations carry source simulation, epoch, UTC timestamp, bucket, elapsed seconds, workload, active and reachable counts, mean active CPU (null when none), RAM, swap and unallocated GiB. Recharts displays three aggregate plots. No independent resource timer exists.

Pause freezes sampling but allows explicit edits. In-app navigation retains state. The clock stops outside virtual views. Reset increments epoch, clears histories and overrides and restores Normal without changing saved device configurations. Reload starts a new session. Keep the existing inventory, clock and local access dependency when extending the module. Resource history and overrides remain in memory. Exports, discovery, packet capture, stress testing and security detection are outside scope.

## Validation evidence

- Full development suites passed with 123 backend and 181 frontend tests, 304 total, zero failures or skips. frontend/tests/resourceSession.test.mjs adds one regression above the 303 baseline. A five-second PC failure at 2× speed temporarily releases a 14 GiB request. Recovery restores the request and 2 GiB shortfall. Both histories share the observation timestamp.
- Lint produced no errors or warnings. Vite built 1,230 modules to a temporary directory using a loopback API override. Review the 1,849.78 kB JS chunk, Three.js Clock deprecation and Starlette TestClient httpx deprecation in Phase 21.
- Live FastAPI and headless Edge used temporary SQLite databases, port 49183 and dashboard port 5173. Both production workers operated simultaneously. Real monitoring displayed two online endpoints. Repeated HTTP 200 reads matched the cache, then the UTC timestamp advanced. CPU changed from null to 22.7% with 8 physical cores and 16 logical processors. RAM was 67.2%, swap 0.9%, disk 91.9%, uptime 31,500 seconds. One active interface returned cumulative counters and approximately 275,785 RX and 30,893 TX bytes/s. Missing Origin returned 403. These are point observations.
- Shutting down FastAPI triggered the unavailable indicator and one expected ERR_CONNECTION_REFUSED console entry. Restart restored fresh measurements automatically. No unexpected console errors. The 3D run logged the Clock warning. backend/tests/test_resources.py and frontend/tests/localResources.test.mjs use controlled fixtures for partial failures, zero counters, access cases, 202/503 and freshness timing.
- Browser checks covered Overview, sidebar navigation, Real Network Monitoring, Cybersecurity Center placeholder, both 3D canvases (rendered regions changed after drag and wheel input), 105/105 analytics and history, both resource views, 10 and 14 GiB requests, independent PC-02 settings, three charts, speed, pause/resume, navigation and reload. Lab switch and individual PC failures matched the matrix. An isolated configuration API update disabled and renamed PC-01 and survived reload and simulation reset. Resource charts fitted 1440 and 375 pixel viewport widths. Native fullscreen, physical mobile devices, other browsers and a full editor form walkthrough were not verified in this pass.

## Reproduction

1. Follow [Windows setup](../SETUP_GUIDE.md) in a disposable project copy with an empty data directory for mutation tests. Keep existing user databases separate. Start FastAPI on 127.0.0.1:8000 and the dashboard on port 5173.
2. Open Resource Monitor → Local System. Wait for two samples. Compare changing UTC times and interface rates with Real Network Monitoring. Stop and restart only the test backend to verify retry.
3. Open Virtual Computing Lab. Reset, select High and apply 14 GiB to PC-01 and 4 GiB to PC-02. Clear PC-01 and verify PC-02 still uses 4 GiB. Reapply 14 GiB. Try invalid 16.5 GiB and confirm rejection.
4. Start at 2× speed. Compare history with Network Analytics. Pause, edit demand, resume and check sample counts. Fail and restore the lab switch, then fail PC-01 with timed recovery. Compare the matrix, storage and override. Reset and verify Normal and empty history. Reload and check saved configurations independently.
5. From backend with the project environment active run `python -m pytest -q -ra`. From frontend run `node --test tests/*.test.mjs`, `npm.cmd run lint` and `npm.cmd run build` separately.
