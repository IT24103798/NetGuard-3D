# NetGuard 3D | CSNE Phase 15.10
Kavindu · Local development checkpoint

## Objective and scope
Explore reversible campus failures, Core connectivity and simulated recovery without touching real devices. Phases 15.10.1–15.10.7 are implemented locally. The baseline has 28 logical nodes, 27 links and 105 represented wired computers. No backend, monitoring, database, DashboardShell, security, individual lab or publishing changes were made. Phase 15.8 individual PC integration remains deferred. No Phase 15.11 or 16 work.

## Files
New files under frontend/src/lab/
- failureScenarios.mjs defines the catalog and validates selections.
- failureAnalysis.mjs compares the healthy campus with the current or preview graph.
- FailureScenarioPanel.jsx and FailureScenarioPanel.css provide the collapsible controls and shared responsive styles.
- FailureImpact.jsx shows campus, zone and device impact. Select a device to open its logical view.
- failureHistory.mjs records events, device incidents, schedules and duration statistics.
- FailureEventHistory.jsx provides filters, search and history clearing.
- RecoveryStatistics.jsx provides recovery management and statistics.

New tests are frontend/tests/failureAnalysis.test.mjs and frontend/tests/recoverySimulation.test.mjs. This progress file is new.

Modified frontend/src/App.jsx owns the shared timer and dispatch timestamps. Modified frontend/src/lab files are simulation.mjs (reducer), VirtualLab.jsx (traffic time and dashboard), SimulationControls.jsx (link terminology) and SimulationMarkers.jsx (frame interpolation).

## Model and controls
The existing reducer keeps failedDevices authoritative. An open incident captures the first failure owner and simulated start time per device. Scenario application adds only new failures. Previously failed targets keep ownership and deadlines. Restore Scenario Devices targets the selected scenario's outstanding additions, including prior applications of the same custom scenario. Clear Scenario resets the form only. Restore All Devices explicitly restores every failure. Preview adds prospective targets to current failures without dispatching. Normal Operation adds no failures. Restore all first to reproduce a clean baseline.

| Scenario | Expected teaching outcome |
|---|---|
| Normal Operation | Baseline comparison with no added outage |
| Computing Lab Switch | Lab group loses its Core path |
| Computing Faculty Router | Computing branch isolated |
| Engineering Faculty Router | Engineering branch isolated |
| Server Room Switch | Server endpoints isolated |
| DNS Server | DNS endpoint unavailable |
| Web Server | Web endpoint unavailable |
| Firewall | WAN side loses Core access |
| Edge Router | Internet endpoint isolated |
| Core Switch | No Core paths remain |
| Multiple Device Failures | Core and Computing Lab switches fail together |
| Custom | Selected logical devices fail together |

The existing undirected graph uses core-switch as its reference. An available link needs two available endpoints. Core reachability also requires a path to the reference. Orange indicates isolation, red indicates unavailability, green indicates reachability and cyan indicates selection. Traffic colors also encode utilization. Only logical Workstation groups contribute device_count to wired PC impact. Affected computers have lost connectivity and are not counted as additional failed devices. No routing protocols or application dependencies are emulated.

## Time and events
App samples elapsed time every 250 ms while running in virtual views. Traffic and recovery share simulated seconds. Marker frames interpolate between samples. Pause freezes countdowns, speed scales elapsed time and leaving virtual mode suspends the timer. Browser throttling can delay the displayed update. Deadlines crossed within a tick are processed in order at their simulated times. Choose 5, 10, 15, 30 or 60 seconds before applying or schedule individual open incidents later. Cancel leaves the device down. Recover Now manually closes the incident and cancels any pending job.

Event history keeps the latest 100 entries with local wall timestamps, simulated time, device identities, source and before/after reachability. Clearing history leaves incident statistics intact. Reset pauses, clears incidents and schedules, resets statistics and time, and preserves history with cancellation/reset entries. Refresh clears in-memory data. Completed incidents are retained for the session until reset. One failure action can open multiple device incidents. Completion is completed incidents divided by completed plus open incidents. Recovered devices are distinct IDs. Durations run from failure to restoration, including time before scheduling. No durations display until a recovery completes.

## Actual validation
From frontend, each command ran separately.

~~~powershell
node --test tests/failureAnalysis.test.mjs
node --test tests/recoverySimulation.test.mjs tests/simulation.test.mjs tests/trafficSimulation.test.mjs
npm.cmd run lint
npm.cmd run build
~~~

7 and 46 tests passed respectively. Total 53 passed, 0 failed, skipped or cancelled. Existing 30 plus 23 new. Oxlint reported no diagnostics. Vite built 1,206 modules in 583 ms. JavaScript 1,804.11 kB (490.78 kB gzip). Non-blocking chunk warning above 500 kB remains.

| Case | Available / failed / reachable / disconnected nodes | Available / unavailable / disconnected / Core-reachable links | Wired PCs affected |
|---|---|---|---|
| Normal | 28 / 0 / 28 / 0 | 27 / 0 / 0 / 27 | 0 |
| Lab switch | 27 / 1 / 26 / 1 | 25 / 2 / 0 / 25 | 40 |
| Core | 27 / 1 / 0 / 27 | 23 / 4 / 23 / 0 | 105 |
| Both | 26 / 2 / 0 / 26 | 21 / 6 / 21 / 0 | 105 |
| Restore all | 28 / 0 / 28 / 0 | 27 / 0 / 0 / 27 | 0 |

The Core outage test confirmed zero throughput and null average latency and loss. Headless Edge against the local production build confirmed canvas presence, normal state, non-mutating preview with 40 PCs, lab and combined failure counts, selective Core restoration, full restoration, reset, paused progress and automatic Core recovery after resuming at 5x. This was a DOM smoke test, not a visual certification. Backend tests were not run.

## Run and manual checks
From the development root containing frontend and backend with existing installed dependencies, use PowerShell.

~~~powershell
npm.cmd --prefix frontend run dev -- --host 127.0.0.1 --port 5173 --strictPort
~~~

Open http://127.0.0.1:5173/?mode=lab&view=logical . The virtual view needs no backend. For the full app use the existing SETUP_GUIDE.md environment and a separate terminal.

~~~powershell
.\.venv-local\Scripts\python.exe -m uvicorn main:app --app-dir backend --host 127.0.0.1 --port 8000
~~~

Manual visual and interaction checks still outstanding
1. Inspect branches, selected rings, labels, link inspector, congestion colors, fullscreen and camera controls across the cases above.
2. Fail DNS manually, preview and apply a custom DNS plus Web scenario, restore the scenario and verify DNS remains failed.
3. Schedule a recovery, pause, change speed, resume, cancel and recover manually. Compare history filters and duration metrics. Clear history and check statistics persist.
4. Navigate between campus, logical topology and Computing Lab. Verify shared failures and history, then restore all.
5. Check narrow screens, keyboard focus, reduced motion and long-session rendering performance.
