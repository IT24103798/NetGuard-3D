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


# Phase 16.1 — Virtual device management inspection (2026-12-18)

Inspection only. No migration, configuration endpoint or UI change. The active NetGuard_3D_Phase_14 project has no .git directory. All 64 compared source, snapshot, style and test files under frontend/src, frontend/tests and backend matched their counterparts in the sibling publish-kavindu checkout (Kavindu, 14adfa7, Phase 15.10) after newline normalization. The sibling checkout was left untouched.

## Verified architecture

- frontend/src/App.jsx owns URL navigation, shared useReducer state and the clock while a virtual view is active. components/DashboardShell.jsx hosts overview, real monitoring, lab and security. The computers mode stays under lab. Preserve query parameters including view=logical and device, the shell and the Cybersecurity Center placeholder.
- Under frontend/src/lab, VirtualLab.jsx loads the campus, manages selection, logical view, failure controls and traffic. LabScene.jsx renders Campus.jsx, links, LabDeviceModel.jsx status indicators and SimulationMarkers.jsx. ComputerLab.jsx projects shared simulation results onto room coordinates and calculates PC counts. ComputerLabScene.jsx renders room devices and cables.
- frontend/src/services/labApi.js clones lab/campus.json locally. backend/export_campus.py builds this offline snapshot from lab/routes.py, devices.py, topology.py and computers.py. Keep export deterministic and independent of saved overrides. services/api.js uses VITE_API_BASE_URL for backend requests.
- backend/main.py registers FastAPI lab routes under /api/lab with GET /devices, /topology, /stats, /computers and /computers/{group_id}. Separate real endpoints include /api/devices, /api/network/{topology,stats,history} and GET/PUT /api/interfaces. Keep monitoring_service.py and network/ independent. Never pass virtual addresses to monitoring, adapters, ping, sockets or request URLs.

## Verified inventory and the Phase 15.8 question

28 campus nodes, 27 links, all online. Workstation counts are Computing lab 40, Computing staff 20, Engineering lab 30 and Engineering staff 15, totaling 105 wired PCs. Laptop groups are excluded. Preserve each group and expand only the Computing lab in the detailed graph.

28 campus IDs plus 40 child IDs give 68 unique keys. The room repeats com-lab-switch by design (41 nodes, 40 links). computers.py generates zero-padded IDs from the group and ordinal. Verified every ID com-lab-pcs-01 through com-lab-pcs-40 in order, with addresses 192.168.31.10 through 192.168.31.49, mask 255.255.255.0 and VLAN 31. Never derive identity from an editable name or address.

Campus nodes omit subnet_mask. internet-01 has null IP and VLAN. Other campus nodes use 192.168.V.host with V equal to VLAN 10, 20, 30, 31, 32, 33, 40, 41, 42 or 43. The com-lab-pcs group repeats PC-01's .10 address. Treat it as a summary with no independent address reservation.

Individual integration exists but is partial. getCombinedTopology removes the aggregate and its link, deduplicates the switch and adds room links (67 nodes, 66 links). ComputerLab expands aggregate failures to children. failureScenarios.mjs includes children in manual inventory but limits custom scenarios to logical nodes. failureAnalysis.mjs uses static campus nodes and device_count. A PC-01 failure produced one unreachable child in the combined graph and zero affected PCs in campus analyze(). This probe supplied the same JSON in memory because plain Node requires an import attribute for labApi.js's Vite JSON import.

## Simulation compatibility and proposed behavior

- simulation.mjs starts unless reduced motion is requested. Start/resume enable ticks, pause freezes simulated time. failureHistory.mjs records incidents, handles manual and scenario restoration, cancellation and automatic deadlines in speed-scaled time. Reset cancels outstanding jobs, retains history, increments epoch and pauses. Keep saved settings outside the reducer. Neither reset nor recovery should write configuration.
- simulationTopology.mjs currently combines online status with failedDevices, checks both link endpoints and uses breadth-first traversal from core-switch. An available node without a path is disconnected. trafficSimulation.mjs uses time, workload, capacity and reachable links for throughput, utilization, latency and loss. Disconnected paths carry no demand.
- Proposed shared selector in App.jsx overlays settings by ID before both projections. Availability requires baseline online, administratively enabled and no temporary failure. Keep disabled, simulatedFailure and networkReachable separate. An automatic recovery clears only the failure. Keep failure counters independent of administrative state.
- For simple connectivity, check addressed leaf devices against their attached access segment's expected VLAN and subnet using the mask. A mismatch blocks the simulated path while the device stays available. Preserve backbone links across different management subnets. Do not infer routing from management IPs or emulate protocols.
- Compute lab impact once from distinct children, including upstream and aggregate failures. Roll up reachable count, partial status and demand on the existing campus group link. Keep 28/27 campus totals and 105 as denominator. Weight other workstation groups once. Feed the same projection into 3D indicators, statistics, traffic, scenario previews and history. Compare incident impact against the configured no-failure baseline to avoid attributing disabled PCs to an outage.

## Proposed Phase 16.2 persistence and API

backend/main.py lifespan calls database.py init_db(). Read-only inspection of backend/data/netguard.db confirmed monitoring_samples, device_measurements, sqlite_sequence and the sample time and measurement sample indexes. Reuse get_connection() and additive initialization later. Preserve all monitoring rows and keep virtual settings outside retention cleanup.

~~~sql
CREATE TABLE IF NOT EXISTS virtual_device_config (
    device_id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    ip_address TEXT,
    subnet_mask TEXT,
    vlan_id INTEGER CHECK (vlan_id BETWEEN 1 AND 4094),
    enabled INTEGER NOT NULL CHECK (enabled IN (0, 1)),
    updated_at TEXT NOT NULL
);
~~~

Store one complete override per edited ID with server UTC timestamp. No bulk seed. Build defaults from backend lab definitions and generated PCs, normalize device_id/id, ip/ip_address and vlan/vlan_id, default enabled to true for this inventory. Use /24 for addressed campus devices as an explicit proposed convention pending confirmation. Keep child defaults independent of edits. Merge by immutable ID. If backend is offline, retain the simulation with clearly marked read-only snapshot defaults or last loaded settings. Never report unsaved changes as persisted.

Use the existing lab router and GET/PUT CORS allowance. Reuse the backend base URL and existing local write restrictions.

| Method and path | Behavior |
|---|---|
| GET /api/lab/configurations | Return effective records keyed by ID with edit capabilities. |
| PUT /api/lab/configurations/{device_id} | Validate the complete applicable fields, upsert one override and return effective state. |
| PUT /api/lab/configurations/{device_id}/defaults | Idempotently restore just this device by clearing its override after conflict checks. Return effective defaults. |

### Proposed field and validation rules

- Allow name and enabled for individual PCs, servers, APs, switches, routers and firewall. Allow IPv4 and mask as host or management settings. Allow VLAN for PCs, servers, APs and switches as a single access or management VLAN. Keep router and firewall segment assignments fixed. Keep cloud and Computing aggregate read-only. Other workstation and laptop groups can support name and enabled as a unit with representative network fields fixed.
- Reject unknown IDs (404), unsupported edits, invalid types and invalid values (422). Trim names to 1–64 printable characters. Require strict boolean enabled, integer editable VLAN 1–4094 and paired canonical dotted IPv4 plus contiguous mask. For this LAN model use /1–/30 and reject unspecified, loopback, multicast, reserved, network and broadcast addresses.
- In one serialized SQLite write transaction compare the candidate against all effective address owners, including unedited defaults, disabled devices and fixed representatives. Exclude self, cloud and the Computing group alias. Return 409 on collision, including restore conflicts, leaving prior state intact. A unique index on overrides alone cannot cover defaults.

## Suggested delivery order and risks

1. Start with backend/database.py, a small backend/lab/configurations.py, lab/routes.py and isolated backend/tests for fallback, persistence, conflicts, restore and monitoring preservation.
2. Add configuration calls in frontend/src/services/labApi.js, shared state in App.jsx and a reusable form in VirtualLab.jsx and ComputerLab.jsx. Preserve offline startup and navigation.
3. Update simulationTopology.mjs, failureAnalysis.mjs, failureHistory.mjs, failureScenarios.mjs as needed for configured inputs, trafficSimulation.mjs, TrafficStatistics.jsx and scene status consumers. Extend frontend/tests for one PC, overlapping group outages, full Core outage, VLAN/subnet mismatch, reset and recovery while disabled. Verify the partial group display and unchanged 105-PC total. Avoid stale snapshot names in history and stale counts in campus stats.

## Baseline executed

| Check | Result |
|---|---|
| node --test frontend/tests/*.test.mjs | 53 passed, 0 failed, skipped or cancelled across four files. No npm test script. |
| From backend, .\.venv\Scripts\python.exe -B -m pytest -q -p no:cacheprovider | 25 passed, 0 failed in 0.92 s. One Starlette TestClient httpx deprecation warning. System Python lacked pytest, so the existing backend environment was used. Tests use temporary SQLite fixtures and include a real localhost-only check at 127.0.0.1. |
| npm.cmd --prefix frontend run lint | Oxlint exited successfully with 0 reported errors and 0 warnings. |
| npm.cmd --prefix frontend run build -- --configLoader runner --outDir (unique temporary directory) | Vite 8.4.1 succeeded, 1,206 modules in 728 ms. JS 1,804.11 kB (490.78 kB gzip). Chunk exceeds 500 kB. Additional warnings concerned the deprecated runner loader and external output directory. Existing dist preserved. |

All discovered automated suites ran. No browser or visual regression check in this inspection. No dependencies installed. Phase 16.2 awaits approval.



# Phase 16.2 — Essential virtual device configuration and validation

Completed the in-memory model and validation only. The Phase 16.1 persistence and API proposal remains deferred.

## Files and usage

- Created backend/lab/configurations.py with a frozen DeviceConfig holding device_id, name, ip_address, subnet_mask, vlan_id and enabled. Administrative enabled defaults to true independently of runtime failures and reachability.
- Created backend/tests/test_configurations.py with 58 pytest cases including parameterized boundaries, field permissions, duplicate ownership, restore conflicts and unchanged topology.
- Updated KAVINDU_CSNE_PROGRESS.md. No edits to existing application code, topology, frontend, database or routes.

get_default(id) reads defaults from the inventory built from get_lab_devices() and get_all_computers() at module load. editable_fields(id) returns allowed changes. Start with an empty dictionary, retain the new dictionary returned by apply_override(overrides, id, patch) or restore_default(overrides, id), and call resolve_configs(overrides) for validated effective records. Partial edits preserve previous fields. Restoration rechecks ownership before returning. Unknown IDs and invalid edits raise ValueError. No global edit state or disk writes.

## Validation and topology

- Trim names to 1–64 printable characters. Accept only actual booleans for enabled. Reject identity, position, simulation fields and other unsupported changes.
- Individual PCs, servers, switches and APs support all five editable fields. Routers and the firewall retain fixed VLANs. Other workstation and laptop groups allow name and enabled only. Cloud and Computing aggregate are read-only. Cloud network fields remain null. VLANs on editable addressed devices require integers 1–4094, excluding booleans.
- Use Python ipaddress locally for dotted IPv4 and contiguous dotted masks /1 through /30 for ordinary LANs. Reject zero range, loopback, multicast, reserved, link-local and network/broadcast addresses. Preserve the existing explicit PC masks. Missing campus masks remain null with /24 assumed only for host checks. Addresses are not restricted to a particular VLAN subnet at this stage.
- Check the final set of effective addresses once per ID across one virtual campus, including disabled owners and unchanged defaults. The Computing aggregate mirrors the original PC-01 address and owns no address itself. A moved PC releases its former address. A conflicting restore fails without altering the supplied overrides.
- Verified 28 campus nodes, 27 links, 105 wired PCs and all 40 IDs com-lab-pcs-01 through com-lab-pcs-40. The 68 configuration records include the summary. Count the 40 children once alongside the remaining 65 grouped PCs. No new expansion or position changes.

## Executed checks

| Separate command | Result |
|---|---|
| From backend, .\.venv\Scripts\python.exe -B -m pytest -q -p no:cacheprovider | 83 passed in 0.82 s including 25 existing and 58 new. One existing Starlette TestClient httpx deprecation warning. |
| node --test frontend/tests/*.test.mjs | 53 passed, 0 failed, skipped or cancelled. |
| npm.cmd --prefix frontend run lint | Oxlint exited successfully, 0 errors and 0 warnings reported. |
| npm.cmd --prefix frontend run build -- --configLoader native --outDir (new temporary folder) | Vite 8.4.1 succeeded in 605 ms, 1,206 modules, JS 1,804.11 kB (490.78 kB gzip). Warnings for the external output folder and chunks above 500 kB. Existing dist preserved. |

136 automated tests passed, 0 failed, up from 78. Existing monitoring tests use isolated test storage and a localhost-only real measurement. No virtual network requests or adapter changes.

## Limitations and Phase 16.3 preparation

Overrides last only as long as the caller retains them. No persistence, API, UI, reducer or connectivity changes. The previously observed campus failure analysis limitation for individual PCs remains. No browser checks performed. Before persistence work, confirm the campus mask convention and how to store partial patches. Revalidate changes and restores against the latest effective inventory in a single transaction and test with isolated SQLite fixtures. Phase 16.3 awaits approval.


# Phase 16.3 - SQLite persistence and FastAPI integration

Implemented in the development project only. No Git changes to branches or publishing clone. Virtual configuration remains separate from real monitoring and from simulation failures, recovery and reachability.

## Persistence and files

- Modified backend/database.py to extend init_db() in the existing FastAPI startup path. Existing backend/data/netguard.db, get_connection(), five-second timeout, foreign keys and monitoring retention behavior are preserved.
- Modified backend/lab/configurations.py to distinguish UnknownDevice and DuplicateIP as ValueError subclasses while retaining Phase 16.2 validation.
- Created backend/lab/configuration_repository.py. get_overrides() loads validated patches, get_configs() resolves defaults with overrides, get_config(id) returns one effective record, update_config(id, patch) merges edits and reset_config(id) restores one device.
- Created backend/lab/configuration_routes.py and backend/local_access.py. Modified backend/main.py to register the router and share the existing dashboard policy with interface writes.
- Created backend/tests/test_configuration_storage.py. Updated documentation/api-contract.md and KAVINDU_CSNE_PROGRESS.md.

~~~sql
CREATE TABLE IF NOT EXISTS virtual_device_configs (
    device_id TEXT PRIMARY KEY NOT NULL,
    overrides_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
~~~

Explicit NOT NULL on the SQLite text primary key prevents null IDs. The JSON patch holds only supplied, validated fields. Defaults stay in the topology. updated_at uses ISO 8601 UTC. No bulk seed or changes to monitoring records. The additive table is created on next normal initialization. No live application startup during tests.

Each write acquires BEGIN IMMEDIATE before loading and validating the complete saved inventory. Reuse apply_override or restore_default inside that transaction. Parameterized upsert or single-ID delete commits on success. Exceptions roll back and connections close. Invalid existing data blocks reads and edits without deletion. Address ownership includes disabled devices and excludes the Computing aggregate. Campus masks remain nullable with /24 used only for validation. All 40 individual IDs remain intact. Campus counts stay at 28 nodes, 27 links and 105 wired PCs.

## Virtual configuration API (Phase 16.3)

Use http://127.0.0.1:8000. All addresses in these payloads are simulation data only. Writes require a loopback client and Origin http://localhost:5173 or http://127.0.0.1:5173. CORS permits PATCH and POST alongside GET and PUT for the same origins.

| Method | Path | Successful result (200) |
|---|---|---|
| GET | /api/virtual/configurations | source plus configurations keyed by all 68 stable IDs |
| GET | /api/virtual/configurations/{device_id} | Effective configuration and editable fields |
| PATCH | /api/virtual/configurations/{device_id} | Saved effective detail after applying a nonempty JSON object |
| POST | /api/virtual/configurations/{device_id}/reset | Default detail after removing this override only. No body required. |

Example PATCH body for com-lab-pcs-01

~~~json
{"name":"Desk 1","enabled":false}
~~~

Example successful response (same structure for individual GET and reset)

~~~json
{
  "source": "simulation",
  "configuration": {
    "device_id": "com-lab-pcs-01",
    "name": "Desk 1",
    "ip_address": "192.168.31.10",
    "subnet_mask": "255.255.255.0",
    "vlan_id": 31,
    "enabled": false
  },
  "editable_fields": ["enabled", "ip_address", "name", "subnet_mask", "vlan_id"]
}
~~~

Send only editable fields. Omitted fields keep their previous values. Explicit null clears an optional campus mask. A required PC mask cannot be cleared. An empty editable_fields list indicates a read-only record. Disabled devices still own addresses. The Computing summary owns no address.

Errors use the FastAPI detail field. Expect 403 for disallowed writes, 404 for unknown IDs, 409 for IP conflicts including reset, 422 for invalid edits or request bodies and 500 for inconsistent stored data or storage errors. Body parsing errors may include a list of field diagnostics.

~~~json
{"detail":"Duplicate IP 192.168.31.11 on com-lab-pcs-01 and com-lab-pcs-02"}
~~~

## Verification

| Separate check | Actual result |
|---|---|
| From backend, .\.venv\Scripts\python.exe -B -m pytest -q -p no:cacheprovider | 107 passed in 2.59 s including 24 new cases. Existing Starlette TestClient httpx deprecation warning. |
| node --test frontend/tests/*.test.mjs | 53 passed, zero failed, skipped or cancelled. |
| npm.cmd --prefix frontend run lint | Oxlint exited successfully, no errors or warnings. |
| npm.cmd --prefix frontend run build -- --configLoader native --outDir (unique temporary folder) | Vite 8.4.1 built 1,206 modules in 624 ms. JS 1,804.11 kB, 490.78 kB gzip. External output directory notice and existing chunk warning above 500 kB. |

160 passed, 0 failed. Tests redirected database paths to pytest temporary directories and used in-process API requests without monitoring startup. Covered simultaneous duplicate claims, invalid storage, SQL rollback, optional nulls, reset conflicts, monitoring preservation and local access. Existing localhost measurement remains loopback only. The development database SHA-256 before and after matched 683D46F09BCEA9C3860C746046927925D73C5C1A0591EEE8B3C55591848AE7C4.

## Limitations and preparation for Phase 16.4

No frontend editor, browser integration, reducer or connectivity changes. The API reads the full small inventory for validation. Invalid saved rows require manual review. SQLite lock timeouts return a controlled storage error. Future client work should use editable_fields, distinguish omission from null, handle 409 and unavailable storage without claiming a save, and retain offline topology defaults. Phase 16.4 awaits approval.

# Phase 16.4 - Essential virtual device management UI

## Implementation and usage

- Added frontend/src/services/configurationApi.mjs for the existing VITE_API_BASE_URL convention, a five-second timeout, structured HTTP error handling, per-device write protection, field differences and presentation-only node copies.
- Added frontend/src/lab/useConfigurations.js, DeviceEditor.jsx and DeviceEditor.css. Modified frontend/src/App.jsx to share one inventory and modal across virtual views. Modified frontend/src/lab/VirtualLab.jsx and ComputerLab.jsx for inventory search, labels and details including the fullscreen room inspector. Added frontend/tests/configurationApi.test.mjs. Updated SETUP_GUIDE.md and this progress document. No backend, API contract, simulation or navigation changes.
- Select a campus device or any individual PC and choose Configure Device. GET /api/virtual/configurations supplies the inventory. GET /api/virtual/configurations/{device_id} supplies the current configuration and editable_fields. The simulation label and stable ID are read-only. The cloud and Computing summary remain read-only. Staff and Engineering groups remain aggregated.
- Save Configuration sends PATCH with changed permitted values only. Clearing the optional campus mask sends null. Required PC masks remain required. Restore Defaults confirms before POST to the device reset path. A successful response updates that ID and closing reloads the inventory. Cancel or Escape checks unsaved edits. A native modal blocks background selection, stays mounted across in-app navigation and warns before leaving with pending edits.
- HTTP 409 and 422 allow correction. Access, unknown device, storage and connection failures display feedback and block writes until retry. Cached records or topology defaults support offline inspection. Simulated failures and derived availability remain independent of the saved administrative state.

## Checks performed

| Separate check | Result |
|---|---|
| Backend .\.venv\Scripts\python.exe -B -m pytest -q -p no:cacheprovider | 107 passed in 2.85 s. Existing Starlette TestClient httpx deprecation warning. |
| node --test frontend/tests/*.test.mjs | 66 passed, 0 failed, skipped or cancelled. 13 new cases including the 40 individual PC identities, requests, errors, patch permissions, timeout and duplicate submission prevention. |
| npm.cmd --prefix frontend run lint | Final Oxlint run reported zero errors and warnings. |
| npm.cmd --prefix frontend run build -- --configLoader native --outDir (temporary directory) | Vite 8.4.1 built 1,210 modules in 584 ms. JS 1,811.21 kB, 493.23 kB gzip. External output directory notice and existing chunk warning above 500 kB. |

173 automated tests passed, 0 failed. Headless Edge used an isolated production build on 127.0.0.1:5173 and a temporary backend on 127.0.0.1:18763 with monitoring lifespan disabled and a temporary checks.db. Verified room canvas and 41 inventory entries, PC-01 rename and administrative disable, refresh, backend shutdown and offline retry, persistence after backend process restart, only one disabled device, duplicate PC-02 IP error, declining discard, confirmed reset and original name after refresh. Also opened the logical campus Core Switch editor and verified the read-only Computing aggregate.

The existing development backend was already listening when inspected. The live database hash changed during the session. Its last write time matched the latest monitoring sample to the second. Read-only inspection found 1,178 samples and zero virtual overrides. No test edited the live database or stopped the existing services.

## Limitations and Phase 16.5 preparation

No manual cross-browser, mobile, assistive technology or fullscreen visual certification. Browser persistence was exercised on one isolated PC. The editor does not poll for other clients' edits. Saved settings do not affect connectivity, traffic, failure history or simulation statistics. Future integration should derive availability independently of temporary failure and compute child impact once while preserving 28 campus nodes, 27 links and 105 wired PCs. Phase 16.5 has not started.


# Phase 16.5 - Virtual device configuration and simulation integration

## Scope and files

The pre-edit baseline was 107 backend and 66 frontend tests passing (173 total). Inspection covered the existing App, simulation reducer and graph, both virtual views and scenes, offline campus snapshot, shared settings hook, API services, backend model, storage and routes. No backend, topology snapshot, real monitoring, DashboardShell, cybersecurity, database schema or dependency changes.

Created frontend/src/lab/configuredTopology.mjs and frontend/tests/configuredTopology.test.mjs.

Modified files grouped by responsibility

- frontend/src/App.jsx and frontend/src/services/labApi.js share saved settings with event processing, expose offline configuration status and reuse one graph composition function.
- Under frontend/src/lab, simulationTopology.mjs, trafficSimulation.mjs and SimulationMarkers.jsx handle administrative state, affected PCs, compatible links, scaled synthetic demand and marker filtering.
- VirtualLab.jsx, ComputerLab.jsx, ComputerLabScene.jsx, LabDeviceModel.jsx, VirtualLab.css, DeviceEditor.jsx and SimulationControls.jsx show configured names and addressing, state reasons, labels, room links and PC counts.
- failureAnalysis.mjs, failureHistory.mjs, FailureScenarioPanel.jsx, FailureImpact.jsx and RecoveryStatistics.jsx include configured impact in previews, zone totals, event snapshots and device names.
- SETUP_GUIDE.md and KAVINDU_CSNE_PROGRESS.md document the behavior and checks.

## Model and assumptions

Shared effective configurations overlay fresh node copies by ID. A device must be originally online, administratively enabled and free of temporary failure to be available. A compatible path through the existing breadth-first graph from core-switch determines reachability. Reasons distinguish disabled, failed, configuration mismatch, upstream disconnection and online. When states overlap, disabled takes display priority and the temporary failure is still recorded. Reset, manual restore and timed recovery affect only simulation state. Failed and disabled counts can overlap. Offline use is read-only for settings, with cached data or labeled topology defaults and retry.

Servers, workstations, laptops and access points use their original access VLAN and network prefix. The model requires the original mask and matching masked IP network. Missing masks use /24 only for the comparison. An incompatible endpoint stays available but loses its path. An access point mismatch can isolate its downstream laptop group. Router, firewall and switch management addresses do not define transit segments. There is no routing protocol or packet transmission.

The combined 67-node, 66-link graph replaces the Computing summary with 40 stable children. Campus results project back to 28 logical nodes and 27 links. A group with 1 to 39 reachable children is partial and counts as one reachable logical node. Losses are counted per child once, plus 20 Computing staff, 30 Engineering lab and 15 Engineering staff as whole groups. Wireless clients are excluded from the 105 wired PCs. Faculty and scenario impact include existing configuration issues and failures together. Affected PC counts do not add independent incident totals.

Synthetic demand on the current directed campus tree scales by reachable downstream endpoint weight. The summary uses its reachable child count. Links with no modeled clients retain the synthetic baseline when reachable. Unavailable and disconnected links have no demand or moving markers. Markers illustrate activity rather than packet volume. The weighting assumes the existing acyclic campus hierarchy.

## Verification

| Final separate command | Result |
|---|---|
| From backend, .\.venv\Scripts\python.exe -B -m pytest -q -p no:cacheprovider | 107 passed in 2.77 s. Existing Starlette TestClient httpx deprecation warning. |
| node --test frontend/tests/*.test.mjs | 83 passed, 0 failed, skipped or cancelled. 17 new tests. |
| npm.cmd --prefix frontend run lint | Oxlint succeeded with zero reported warnings or errors. |
| npm.cmd --prefix frontend run build -- --configLoader native --outDir (temporary directory) | Vite 8.4.1 succeeded in 577 ms, 1,211 modules, JS 1,814.87 kB (494.54 kB gzip). External output directory notice and existing chunk warning over 500 kB. |

190 automated tests passed and 0 failed. Node checks cover default topology, immutability, single and multiple PC losses, full group loss, overlapping failures, VLAN, subnet and mask mismatch, valid restoration, management VLAN independence, server isolation, demand, reset, manual restoration and automatic recovery. Both disablement and failure produced the expected PC impacts for the lab switch (40), Computing router (60), Engineering router (45) and Core (105). Overlapping outages remained capped at 105.

Headless Edge used a separate temporary build on 127.0.0.1:5173, isolated SQLite checks.db and backend on 127.0.0.1:18763 with monitoring lifespan off. The first navigation run exposed a label cleanup error. Reusing SceneLabel fixed it. After correcting the test button selector, the complete final round trip ran without runtime exceptions.

- Verified 41 room entries and canvas, PC-01 rename and disable, refresh, reset and start/pause/resume. Room showed 39 reachable, 1 disabled and 39 active links. Campus showed 39/40 in the group, 104 reachable PCs, 1 affected PC and 28 nodes/27 links.
- Verified offline fallback, retry and saved changes after backend restart, duplicate IP rejection, discard prompt and default restoration. VLAN 32 on PC-01 left 40 available but 39 reachable, 1 disconnected and 39 active links. Reset to defaults restored Online.
- Opened the logical Core editor and read-only Computing summary. Entered the room, disabled its switch and observed 40 available PCs, 40 disconnected, zero reachable and zero active links. Restored the switch and returned to campus with canvas present.

No production database writes for verification. Browser tests were automated DOM and canvas-presence checks. No manual cross-browser, mobile, pixel-level marker or fullscreen certification. Router outages, subnet changes, timed recovery and branch demand were exercised in automated model tests. Phase 16.6 has not started.


# Phase 16.6 - Final regression testing and documentation

See [Phase 16 virtual device management](documentation/PHASE_16_VIRTUAL_DEVICE_MANAGEMENT.md) for the full configuration, schema, API, simulation, validation and acceptance record.

- Created documentation/PHASE_16_VIRTUAL_DEVICE_MANAGEMENT.md. Updated SETUP_GUIDE.md and this log. Fixed "1 nodes found" in frontend/src/lab/VirtualLab.jsx and ComputerLab.jsx. Rebuilt and checked both searches in Edge. No backend, API, schema, model or navigation changes in 16.6.
- Initial and final runs passed 107 backend and 83 frontend tests (190 unique tests, 0 failed). The separate 24-case storage/API rerun also passed. Final Oxlint reported zero diagnostics. Vite built 1,211 modules in 633 ms. JS 1,814.93 kB, 494.57 kB gzip. Retain the large chunk warning for Phase 21. Starlette TestClient and THREE.Clock deprecation warnings remain.
- Confirmed 28/27 campus and 67/66 combined nodes/links, 68 configuration IDs and 40 stable individual PC IDs. Normal, single PC, lab switch, Computing router, Engineering router and Core cases yielded 105, 104, 65, 45, 60 and 0 reachable wired PCs. Overlapping failures capped at 105 affected.
- Isolated headless Edge verified configuration changes, validation, refresh and process restart persistence, restore, offline cached/default fallback and retry. Confirmed navigation, faculty and logical scenes, search, configuration-aware status and traffic, camera reset, expanded scene fallback, simulation controls, preview, manual and timed recovery, event history and the Cybersecurity placeholder. Reviewed screenshots. No uncaught exceptions in completed runs. Deliberate validation and downtime produced expected HTTP errors. Overview monitoring stats returned 503 with live monitoring disabled in the test backend.
- Functional acceptance passed using the supported fullscreen fallback. Native fullscreen was denied in headless Edge during that run.

## Phase 16 completed - manual acceptance

Kavindu manually verified native fullscreen in both the campus and Computing Lab views, camera rotation, zoom, fullscreen exit and navigation. All checks passed. This manual sign-off is separate from the automated results and the headless Edge fallback check.

The publication rerun passed all 107 backend and 83 frontend tests, with zero failures. Oxlint reported no diagnostics. Vite built 1,211 modules in 956 ms. The existing bundle warning remains for Phase 21. Phase 17 has not started.
