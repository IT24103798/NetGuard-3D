# Phase 17 — Network Analytics

Kavindu · CSNE · NetGuard 3D

## Purpose and delivery

Network Analytics (`?mode=analytics`) shows how workload, configuration, outages and recovery affect the simulated university. All rates, quality estimates and comparisons are simulation data. The dashboard does not measure real packets or contact virtual IP addresses.

| Phase | Outcome |
| --- | --- |
| 17.1 | Inspected architecture and defined measurement scopes |
| 17.2 | Implemented deterministic snapshots and metric tests |
| 17.3 | Added the dashboard, shared controls and four history charts |
| 17.4 | Added faculty comparisons, device activity and link diagnostics |
| 17.5 | **Kavindu intentionally skipped CSV Export. It was not implemented.** |
| 17.6 | Completed final regression testing and documentation within the available environment |

## Data flow and ownership

Paths below are relative to `frontend/src/` unless marked otherwise.

| File | Responsibility |
| --- | --- |
| `components/DashboardShell.jsx`, `App.jsx` | Sidebar, URL navigation, shared state and one 250 ms clock across campus, room and analytics |
| `lab/simulation.mjs`, `lab/failureHistory.mjs` | Phase 15 controls, elapsed time, temporary failures, scheduled recovery and reset epoch |
| `lab/useConfigurations.js`, `services/configurationApi.mjs` | Phase 16 effective records and cached/default fallback |
| `lab/campus.json`, `services/labApi.js` | Original campus and combined device inventory |
| `lab/configuredTopology.mjs`, `lab/simulationTopology.mjs` | Administrative state, failures, endpoint VLAN/subnet compatibility and core reachability |
| `lab/trafficSimulation.mjs` | Independent synthetic link loads, capacities, quality and statistics |
| `analytics/metrics.mjs` | Ordered campus snapshot, endpoint summary, diagnostics and availability |
| `analytics/useAnalyticsHistory.js`, `analytics/history.mjs` | Wrap the shared reducer, sample ticks, bound history and mark chart gaps |
| `analytics/NetworkAnalytics.jsx`, `analytics/AnalyticsCharts.jsx`, `analytics/Analytics.css` | Eight current cards, shared controls, Recharts history and responsive layout |
| `analytics/breakdowns.mjs`, `analytics/AnalyticsDetails.jsx` | Faculty summaries, comparison bars, per-device allocations, attached links and filtered tables |
| `frontend/tests/analyticsMetrics.test.mjs`, `analyticsHistory.test.mjs`, `analyticsBreakdowns.test.mjs` | Snapshot, history and breakdown regression coverage alongside the simulation and configuration suites |

The effective graph applies saved configuration and temporary failures separately. A locally available device can still lose its path to the core. The dashboard builds the complete 27-link snapshot in campus order before selecting any rows. The original link index affects demand. Search and sorting operate only on display arrays. Failure previews and marker visibility do not change measured traffic.

## Metric definitions

For elapsed simulation seconds `t`, original zero-based link index `i` and modeled capacity `C` in Mbps, the Phase 15 model uses the following calculations.

- Variation `v = (sin(0.8t + 1.7i) + 1) / 2`. Profile limits `[a,b]` are [0.15, 0.45] for Normal and [0.65, 0.98] for High.
- Offered demand in Mbps is `D = round2(round2(C × (a + (b − a)v)) × demandScale)`. The scale reflects reachable endpoints below a branch and defaults to one. Disconnected links carry zero demand and delivery.
- Delivered throughput `T = min(D,C)` Mbps. Loss is a separate estimate and is never deducted twice.
- Utilization `U = 100T/C` percent. Scope utilization is `100 × sum(T) / sum(C)` over the same connected links including idle links. Designed capacity also includes unreachable links. With no eligible capacity the result is N/A.
- Simulated link latency is `2 + 50 × (U/100)^4` ms. Congestion loss `G = max(0,(U − 85)/15) × 5` percent. For positive demand, overload loss `E = 100 × max(D − C,0)/D`. Combined loss is `min(100, E + (100 − E)G/100)` percent. Bandwidth and quality values use the existing engine's two-decimal rounding.
- Normal is below 60%, moderate is at least 60% and below 85%, congested starts at 85%. Congestion loss begins above 85%. Diagnostics cover all 27 links, including capacities, source, destination, availability, congestion and peak utilization. Designed capacity across these links is 60,200 Mbps.
- Each quality mean uses only its finite observations. Idle links retain zero rates, zero utilization and 2 ms base latency with no loss observation. Unreachable links have zero delivered throughput and unavailable quality and utilization. Missing traffic rows leave measurements unknown. The UI renders unavailable values as N/A.

### Accounting boundaries

The 28-node campus has 11 disjoint logical endpoint access links with 9,600 Mbps designed capacity. Their demand and throughput form campus totals. Transit links are excluded from these sums. Each link has its own synthetic load. The model does not enforce flow conservation, infer exact end-to-end traffic or trace packets.

| Zone | Access links | Availability inventory | Normal throughput at 0 s (Mbps) | High throughput at 0 s (Mbps) |
| --- | ---: | --- | ---: | ---: |
| Computing | 3 | 40 lab + 20 staff wired PCs | 608.26 | 1,784.57 |
| Engineering | 3 | 30 lab + 15 staff wired PCs | 825.42 | 2,023.45 |
| University Server Room | 5 | 5 servers | 1,346.47 | 3,906.12 |
| Campus | 11 | 105 wired PCs and 5 servers | 2,780.15 | 7,714.14 |

Faculty rows select endpoint links by destination zone and reuse the campus summary helper. Wireless groups contribute traffic only to the rate calculations. Wired availability excludes them. The two comparison charts show throughput and weighted utilization.

Device Activity replaces the single Computing Lab group with 40 configurable PCs, yielding 28 − 1 + 40 = 67 records. IDs remain `com-lab-pcs-01` through `com-lab-pcs-40`. Engineering and staff groups stay aggregated. With R reachable lab PCs, each reachable PC receives group demand/R and group throughput/R. Unreachable PCs receive zero. When R is zero there is no division. Rounding displayed values to four decimals can cause small differences. No individual latency, loss or physical capacity is inferred. Infrastructure rows expand to show attached logical links.

## Shared state and history

Only running simulation ticks with configuration loading resolved can append samples. Each epoch uses `floor(elapsedSeconds / 2)`, starting at bucket one. Record at most one observation per bucket, retaining the latest 300 (roughly ten simulated minutes at regular cadence). Samples include actual elapsed seconds, UTC ISO timestamp, workload, epoch and endpoint rates, utilization, latency and loss. Missed buckets break chart lines without backfill. Charts use elapsed seconds and show demand/delivery, mean latency, utilization and mean loss.

Pause freezes collection. Resume and speed changes use shared simulation time. Campus, room and analytics navigation preserves the session. Leaving virtual modes suspends ticking. Reset advances the epoch, clears analytics history and temporary failures, and leaves saved settings intact. Reload starts a fresh session and reloads configuration. If configuration loading fails the existing banner identifies cached settings or topology defaults.

## Phase 17.6 verification

| Check | Actual outcome |
| --- | --- |
| Backend, from backend with `.venv\Scripts\python.exe -B -m pytest -q -ra -p no:cacheprovider` | 107 passed, 0 failed, 0 skipped, 3.38 s. One Starlette TestClient httpx deprecation warning |
| Frontend, `node --test frontend/tests/*.test.mjs` | 138 passed, 0 failed, 0 skipped, 0 cancelled |
| Combined | **245 passed, 0 failed, 0 skipped** |
| `npm.cmd --prefix frontend run lint` | Oxlint exited successfully, 0 errors and 0 warnings |
| `npm.cmd --prefix frontend run build -- --configLoader native` with temporary output and loopback API URL | Vite 8.4.1 passed in 1.22 s, 1,219 modules. JS 1,831.76 kB (499.04 kB gzip). External directory notice and chunk warning above 500 kB |

Independent Node checks started each scenario from healthy defaults under both workloads. Faculty rates summed to campus rates and individual lab allocations summed to the logical lab link in every case. These checks are additional observations outside the 245 test count.

| Scenario | Reachable wired PCs | Affected wired PCs |
| --- | ---: | ---: |
| Healthy | 105 | 0 |
| PC-01 administratively disabled | 104 | 1 |
| Computing Lab switch failed | 65 | 40 |
| Computing router failed | 45 | 60 |
| Engineering router failed | 60 | 45 |
| Core switch failed | 0 | 105 |

| Healthy at 0 s | Offered / delivered Mbps | Weighted utilization | Mean latency | Mean loss | Congested links |
| --- | ---: | ---: | ---: | ---: | ---: |
| Normal | 2,780.15 / 2,780.15 | 28.96% | 2.57 ms | 0% | 0 / 27 |
| High | 7,714.14 / 7,714.14 | 80.36% | 23.92 ms | 0.88% | 12 / 27 |

The automated suites also cover synthetic overload, threshold boundaries, VLAN and subnet mismatches, overlapping failures, allocations with 40/39/1/0 reachable PCs, pause, speed, reset, recovery and the 300-sample bound.

### Automated browser checks

Headless Microsoft Edge used the production build, a temporary loopback server and isolated data. These were automated browser exercises, not a human acceptance test.

- Overview, Real Network Monitoring with synthetic API responses, Cybersecurity Center placeholder, Virtual University, Computing Lab and Network Analytics were reached. An initial empty monitoring fixture correctly showed no topology. A one-node fixture rendered the canvas. Live monitoring, adapter changes and physical endpoint activity were excluded.
- Campus and room rendered. Screenshot comparisons confirmed drag rotation and wheel zoom. The reset-camera buttons were exercised. Both scenes entered and exited the expanded fallback. Native fullscreen was unavailable in this headless session.
- Checked faculty charts, 40 lab rows, ID search, congested-link filtering and descending utilization, normal/high selection, speed 5×, pause, resume, reset and start. History survived virtual navigation, remained steady while paused, cleared on reset and restarted on reload. The timed lab failure recovered from 65 to 105 reachable PCs after five simulated seconds.
- At 1440 × 1000 and 375 × 812 the analytics view was exercised. Narrow tables scrolled inside their containers without page-wide overflow.
- A fresh temporary SQLite checks.db supplied saved configuration responses through the repository. With PC-01 disabled the browser retained 104 reachable PCs after reset and reload. A separate database reopen confirmed the disabled flag. Browser responses were fixtures. No live FastAPI browser write or server restart was tested here.
- Initial favicon 404 came from the temporary server omitting a built asset. Serving the existing SVG resolved it. Final runs logged no console errors or uncaught exceptions. THREE.Clock emitted a deprecation warning. No confirmed Phase 17 application defect required a source change.

## Manual acceptance checklist

1. Follow SETUP_GUIDE.md and open Network Analytics. Reset to time zero, compare Normal and High to the reference table, then start. Change speed, pause and resume. Check the charts after two simulated seconds.
2. Visit Virtual University and Computing Lab, then return to verify history continuity. Orbit, zoom, reset the camera, enter native fullscreen and exit in both scenes on a desktop browser.
3. Pause and compare faculty rates with campus totals. Search PC-01 by stable ID, filter Lab PC, then clear filters. Sort congested links by utilization and inspect attached links on a switch. Confirm campus cards remain unchanged.
4. From healthy defaults apply each outage separately, compare with the table and restore before the next. Apply a timed lab failure and let simulated time reach the recovery deadline.
5. Only in an isolated configuration database, save a disabled PC-01, reset simulation and refresh. Confirm 104 reachable PCs and zero PC-01 allocation. Restore the test PC, then separately test VLAN and subnet mismatch. Check history clears on reload while saved settings reload.
6. Check Overview, the monitoring page and the Cybersecurity Center placeholder. Inspect the browser console and repeat narrow-screen checks.

## Limits and follow-up

Phase 21 should review the large JavaScript bundle and dashboard reload behavior. In-memory charts and simulation state are lost on full reload and there is no historical replay. No changes to bundling or reload semantics were made here. Cross-browser, physical phone and native fullscreen checks remain manual. CSV export was intentionally skipped by Kavindu. No persistent analytics API, database history, packet transmission, discovery or cybersecurity features were added. Phase 18 has not started.
