# Phase 19 — University management

Completed locally on 19 December 2026. This work connects existing simulation views in DashboardShell. It adds no backend service, database table or dependency.

## What changed

- 19.1 inspected inventory, faculty counts and availability under failures. Existing faculty calculations and grouped staff and Engineering PCs were retained.
- 19.2 added case-insensitive partial and full search by stable ID, name or virtual IP. Surrounding whitespace is ignored. Clearing search retains the selected zone. Device and link analytics distinguish Core Reachability from administrative enablement, computational availability and resource warnings.
- 19.3 replaced unavailable PC traffic and resource placeholders with links to the existing views. Configure Device still opens the Phase 16 editor. The cybersecurity placeholder is unchanged.

## Using the links

Enter Virtual University → Computing Lab and select a workstation. For example, PC-01 uses these routes.

| Action | URL query | Result |
|---|---|---|
| View Network Activity | `?mode=analytics&device=com-lab-pcs-01` | Scroll to Device Activity, initialize search with the stable ID and highlight the exact row. |
| View Resources | `?mode=resources&tab=lab&device=com-lab-pcs-01` | Scroll to the selected memory panel with CPU, storage, RAM, swap, warnings and controls. |
| Return to Computing Lab | `?mode=computers&device=com-lab-pcs-01` | Reopen the selected workstation inspector. |

The room switch and aggregate group are ineligible. The ID must match a workstation in campus.computing.computers. Missing or invalid IDs leave analytics unfiltered and virtual resources on their ordinary first-PC default, without an invalid return link. Search filters can be changed after arrival. A new target initializes fresh device filters. Changing the resource selector updates the URL using replaceState and the return link follows the selected PC.

Phase 17 estimates demand and throughput by sharing the logical group's traffic among reachable PCs. Phase 18 computes simulated CPU, storage and memory. These values are educational simulations. Live Local System monitoring remains separate. The existing resource panel handles 0–16 GiB overrides in 0.5 GiB increments.

Same-tab links use DashboardShell navigation. App retains the Phase 15 simulation, Phase 16 configurations, network and resource workloads, failures, speed, histories and temporary overrides. Running simulations keep advancing. Pause freezes sampling. Reload or opening another tab starts a fresh simulation session. Saved configurations persist independently.

## Architecture checks

The campus still has 28 nodes, 27 logical links and 105 wired PCs. Computing has 40 lab and 20 staff PCs. Engineering has 30 lab and 15 staff PCs. The server room has five servers. Replacing the single logical group in the expanded inventory gives 28 − 1 + 40 = 67 distinct IDs. The expanded list contains zero aggregate rows and all 40 stable workstation IDs.

Independent simulation checks returned the following reachable counts.

| Scenario | Computing | Engineering | Servers |
|---|---:|---:|---:|
| Healthy | 60 | 45 | 5 |
| PC-01 failed | 59 | 45 | 5 |
| Computing Lab switch failed | 20 | 45 | 5 |
| Engineering router failed | 60 | 0 | 5 |
| Core switch failed | 0 | 0 | 0 |

## Verification

The final suites passed with 123 backend and 193 frontend tests, 316 total, zero failures or skips. Phase 19.2 added eight search cases. Phase 19.3 added four navigation cases covering round trips for all 40 IDs, invalid targets, renamed disconnected devices and shared paused session data. Frontend lint was clean. Vite production build passed with 1,232 modules in a temporary output folder.

Headless desktop Edge used the built frontend, loopback FastAPI and disposable SQLite databases.

1. Entered the room from Virtual University, selected PC-01 and verified the highlighted activity row and return selection.
2. Set speed to 2× and network workload to High. Started and paused at 5.0 simulated seconds. Both histories retained two samples. Set resource workload to High and applied 10 GiB to PC-01. The existing bars showed 8 GiB RAM and 2 GiB swap.
3. Returned, selected PC-02 and verified automatic allocation. Returned to PC-01 and confirmed its override, both workloads, pause, speed and history counts.
4. Saved the name Design Desk with Configure Device. Analytics located the renamed PC by unchanged ID and its resource allocation remained intact.
5. Failed the lab switch. PC-40 remained selectable and showed upstream disconnection with zero traffic. Resources reported 40 active and zero reachable. Browser Back restored PC-40. Invalid analytics and resource IDs opened their default views.
6. No console errors. Existing Three.js Clock, Vite large chunk (1,850.73 kB) and Starlette TestClient deprecation warnings remain. Physical mobile devices, native fullscreen and other browsers were outside this acceptance run.

## File map

Paths below are relative to frontend unless otherwise stated.

- Phase 19.2 introduced `src/lab/deviceSearch.mjs` and `tests/deviceSearch.test.mjs`. It updated `src/lab/VirtualLab.jsx`, `src/lab/ComputerLab.jsx`, `src/analytics/AnalyticsDetails.jsx` and `src/resources/resourceModel.mjs`.
- Phase 19.3 introduced `src/lab/pcNavigation.mjs` and `tests/pcNavigation.test.mjs`. It updated `src/App.jsx`, `src/lab/ComputerLab.jsx`, `src/lab/ComputerLab.css`, `src/analytics/NetworkAnalytics.jsx`, `src/analytics/AnalyticsDetails.jsx`, `src/analytics/Analytics.css`, `src/resources/ResourceMonitor.jsx`, `src/resources/VirtualResources.jsx` and `src/resources/MemoryPanel.jsx`.
- Project documentation includes this file and the root `KAVINDU_CSNE_PROGRESS.md`.
