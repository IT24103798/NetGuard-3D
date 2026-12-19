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

# Phase 17.1 - Network Analytics inspection and plan (18 December 2026)

**Decision:** use the existing virtual graph, traffic snapshot and simulation clock. Add a read-only Network Analytics view in DashboardShell in a later phase. Keep a small in-memory history for the current run. No new persistence, backend route, polling clock, dependency or chart library is needed. This entry is the only project change in 17.1. Everything below labeled proposed is future work.

## Verified baseline and scope

Reviewed the Phase 16 progress and manual acceptance, SETUP_GUIDE.md, documentation/api-contract.md and documentation/PHASE_16_VIRTUAL_DEVICE_MANAGEMENT.md against the development sources. The last Phase 16 entry describes status at that earlier sign-off.

| Separate command | Phase 17.1 result |
|---|---|
| From backend, .\.venv\Scripts\python.exe -B -m pytest -q -p no:cacheprovider | 107 passed in 3.03 s. Existing Starlette TestClient httpx deprecation warning. |
| node --test frontend/tests/*.test.mjs | 83 passed in 240.55 ms, 0 failed, skipped or cancelled. |
| npm.cmd --prefix frontend run lint | Oxlint succeeded, 0 reported warnings or errors. |
| npm.cmd --prefix frontend run build -- --configLoader native --outDir "$env:TEMP\netguard-171-$([guid]::NewGuid())" | Vite 8.4.1 built 1,211 modules in 697 ms. JS 1,814.93 kB (494.57 kB gzip). Temporary output directory notice and existing chunk warning above 500 kB. Keep bundle work for Phase 21. |

190 unique automated tests passed, 0 failed. Existing isolated test fixtures ran without starting a live monitoring service. No new browser checks or analytics UI were part of this inspection.

Read-only probes of campus.json, combineTopology, resolve_configs and editable_fields verified 28 campus nodes / 27 links, 67 combined nodes / 66 links, 68 configuration IDs and all 40 individually editable IDs com-lab-pcs-01 through com-lab-pcs-40. Computing has 40 lab + 20 staff and Engineering has 30 lab + 15 staff, totaling 105 wired PCs. Wireless groups and the five Server Room servers are outside that denominator.

## Existing architecture and reuse

- frontend/src/App.jsx owns URL navigation, useConfigurations, simulationReducer and the 250 ms interval. Only lab and computers currently tick when running. Tick actions include effective records, elapsed performance.now() delta and wall time. lab/simulation.mjs supports start, pause, resume, reset, 0.5/1/2/3/5x speed, normal/high workload and marker visibility. Reduced motion can start paused. Marker animation time and marker counts must never drive analytics.
- Under frontend/src, services/labApi.js clones offline campus data and combines the room without its duplicate switch or summary. lab/configuredTopology.mjs applies effective records and temporary failures via configuredGraph, checks endpoint VLAN, original subnet and mask (/24 fallback), then campusGraph summarizes reachable children and scales branch demand by reachable endpoint weight. Switch management settings do not define transit segments.
- lab/simulationTopology.mjs derives local availability (originally online, administratively enabled, no simulated failure), compatible links and breadth-first reachability from core-switch. A locally available link can still be isolated. getSimulationStats.activeLinks means available links. getTrafficStatistics.activeLinks additionally requires Core reachability. Show both labels precisely. A mismatch can mark an access link failed in the traffic field without a simulated device failure. Use the device reason.
- lab/VirtualLab.jsx currently owns the memoized campusGraph, buildTrafficSnapshot and getTrafficStatistics calls and renders TrafficStatistics.jsx and LinkInspector.jsx. ComputerLab.jsx uses configuredGraph on the combined inventory and preserves room coordinates. Reuse those selectors. Do not generate a second independent 66-link traffic series for the room.
- lab/failureAnalysis.mjs provides analyze and non-mutating preview with zone and wired PC impact. lab/failureHistory.mjs holds the last 100 events, pending deadlines, completed incident durations and recoveryStats. Tick advances by delta times speed and processes crossed deadlines in order. Reset increments epoch, pauses, clears run counters and retains event history. Clearing the event list is separate. Use events for context, never as periodic performance samples. Preview must not enter history.
- components/DashboardShell.jsx maps query modes to sections and maps computers to lab. The overview uses sections.slice(1,3) and the brand icon uses sections[3]. Preserve their behavior. components/NetworkCharts.jsx already says Network Analytics for real monitoring and uses Recharts (^3.11.3 in frontend/package.json). Reuse ResponsiveContainer, line/bar patterns, axes, legend, tooltip and existing colors. Keep its real measurements and live/stale semantics separate.
- backend/main.py registers lab and configuration routers. backend/database.py initializes monitoring_samples, device_measurements and virtual_device_configs. /api/network/stats and /api/network/history serve real monitoring. /api/lab provides topology data. /api/virtual/configurations provides current effective settings and per-device edits/reset. Overrides are not a time series. No change to these endpoints, dashboard origins, retention or SQLite is proposed.

## Proposed measurement contract

Consume the complete, ordered campus snapshot once per sampling instant. Filter after computing it because linkIndex changes demand. Use source and target IDs as the stable link key. Preserve raw numeric values through aggregation and format only for display, respecting the existing engine's two-decimal outputs.

**Counting boundary.** For campus demand and delivered throughput cards and trends, select the 11 logical links whose target is a Workstation, Laptop or Server. Assign each to the target zone exactly once. This excludes backbone, distribution, AP uplinks and perimeter hops. Include wireless endpoint traffic but exclude it from wired PC counts. Keep the full 27-link table for diagnostics. A sum across every link represents link load and can include multiple hops. Even the 11-link sum is a modeled access-link total, not deduplicated end-to-end flows. The simulator generates independent link loads and has no packet or flow identities.

Observed using only existing functions at normal workload, elapsed 0 s and default configuration

| Scope | Active links | Active capacity Mbps | Throughput Mbps | Capacity-weighted load | Mean link latency ms |
|---|---:|---:|---:|---:|---:|
| All logical links | 27 | 60,200 | 18,297.43 | 30.39% | 2.71 |
| Computing endpoints | 3 | 2,300 | 608.26 | 26.45% | 2.32 |
| Engineering endpoints | 3 | 2,300 | 825.42 | 35.89% | 2.88 |
| Server Room endpoints | 5 | 5,000 | 1,346.47 | 26.93% | 2.54 |
| All endpoints | 11 | 9,600 | 2,780.15 | 28.96% | 2.57 |

Default loss was 0% and no links were congested. With Core failed the existing snapshot had 4 unavailable links, 23 disconnected links, 0 active links, 0 Mbps throughput and null mean latency, loss and utilization. Use these as reference fixtures, not hard-coded UI data.

### Formulas, units and missing data

Reuse lab/trafficSimulation.mjs. The following describes existing calculations unless a reporting rule is explicitly proposed.

- Capacity C in Mbps from getLinkCapacity is positive. Current campus has four Core links at 10,000, four AP-adjacent links at 300 and nineteen other links at 1,000 including server, access, distribution and Internet. Capacity is modeled per link.
- generateTrafficDemand uses v = (sin(0.8t + 1.7i) + 1)/2 for simulated seconds t and original link index i. Base load is min + (max - min) times v, 15-45% normal or 65-98% high. buildTrafficSnapshot applies demandScale s in [0,1] (default 1). Offered D = C times load times s in Mbps on reachable links, otherwise 0. This is offered load after reachability gating. There is no counterfactual blocked demand.
- calculateBandwidth returns delivered T = min(D,C), 0 <= T <= C, remaining C - T and excess E = max(0,D - C), all Mbps. D must be finite and nonnegative. Force zero delivery on unavailable or disconnected paths. Utilization U = 100T/C, bounded 0-100%. Report capacity-weighted utilization as 100 sum(T)/sum(C) on active links in scope. The arithmetic mean is separate. Exclude invalid measurements and return null for an empty denominator.
- calculateLinkQuality uses latency L = 2 + 50(U/100)^4 ms (2-52 ms with default base). It is a synthetic link delay, not a ping or path RTT. Use the mean of finite active link delays within the selected endpoint scope and show the sample count.
- Overload loss O = 100E/D for D > 0 else 0. Congestion loss G = 5 max(0,U - 85)/15. Predicted loss P = min(100, O + (100 - O)G/100), 0-100%. T is the existing capacity-limited delivery metric. Do not subtract P again. Current workloads stay below capacity, so test overload with synthetic helper inputs. For the loss chart use the mean finite P over active positive-demand links, labeled mean simulated link loss. No packet-weighting claim.
- Count active links with trafficStatus congested, 0-27 campus-wide. Thresholds are below 60% normal, 60% to below 85% moderate, 85% and above congested. At exactly 85% the congestion loss term is still zero. Use the engine's classification before display rounding.
- Online idle means valid zero demand, throughput and utilization. Base latency remains modeled. For idle loss show N/A when no traffic was offered. For locally unavailable and upstream-disconnected links show distinct reasons, zero delivered Mbps and gaps for quality and utilization. The quality helper can return 100% on an unreachable link with explicit positive demand, while the standard snapshot gates demand to zero. Never create loss from an outage alone. A missing snapshot is unknown, not a zero-load sample. Use null and blank CSV fields, no connected chart lines across gaps.
- Wired impact is getSimulationStats(campusGraph).affectedPCs, 0-105. Reachable = 105 minus affected, with total from the snapshot. Use zone counts from analyze. Computing denominator 60, Engineering 45, Server Room N/A for wired PCs and 5 servers for availability. Count the summary's reachablePCs once. Never add the room children a second time. Distinguish partial groups, unique affected PCs and logical nodes. Failed and disabled counts can overlap.
- Individual activity is a current connectivity reason plus attributed access demand and throughput. For the Computing group divide the single parent link D and T evenly among its r reachable PCs when r > 0. Others receive zero. Never divide by zero or include these shares in campus totals again. Label equal shares as estimates. Round at presentation. A server shows its own access link. Other PC and laptop groups stay grouped. Infrastructure displays attached link states and highest utilization with a link reference, not invented device traffic. Keep parent-link quality labeled as shared. No marker counts become packets or measurements.

## Proposed page and history

Add ?mode=analytics within DashboardShell and include analytics in App's virtual flag for configuration loading and ticking. Preserve overview, real, lab, computers, security, deep links and back/forward navigation. Use an explicit Simulation label, elapsed seconds, speed, workload, running state and configuration freshness (saved, cached or defaults). Reuse controls or the existing dispatch actions. Never mount a second 3D scene, real chart data feed or timer.

1. Top cards show endpoint offered and delivered Mbps, weighted utilization, mean link delay and loss, congested logical links out of 27 and reachable/affected wired PCs out of 105. Label different denominators. Keep current values live while filters only narrow clearly marked sections.
2. Responsive Recharts panels show delivered versus offered throughput, mean latency, weighted utilization and mean loss over simulation time. Use explicit units, zero-based percent scales, accessible numeric summaries, gaps for missing data and a waiting state. Distinguish all-links figures from endpoint trends.
3. Compare Computing, Engineering and Server Room with endpoint throughput bars, utilization, active/total links and relevant reachability counts. Keep Core transit in the diagnostic table. Search names, IDs or displayed virtual IPs. Filter zone, device type, state and congestion. Key selections by ID through renames.
4. Show all logical links with endpoints, capacity, demand, throughput, utilization, latency, loss, status and reason. Reuse LinkInspector for details. Offer a current device view for the 67 combined devices and link to the original campus or room selection. The group stays a summary. Use text as well as color and support keyboard navigation and narrow screens.
5. Two explicit exports are sufficient: retained network/zone trends and current filtered link/device rows. Use a local Blob and release its URL. Include simulation source, scope, epoch, elapsed seconds, UTC capture time, workload, speed, configuration freshness, IDs, reasons and unit-bearing column names. Use UTF-8, stable column order, decimal numbers, CRLF, escaped quotes and quoted text. Protect spreadsheet formula-like text, preserve zero, leave null blank and disable empty exports. Export no monitoring records or configuration secrets.

**History policy.** Keep one bounded buffer owned by App above page mounts. Store only campus and three zone summaries plus metadata every 2 simulated seconds, at most 300 samples (about 10 simulated minutes). Link and device details are current only. No SQLite history table, browser storage or new API. Reconsider persistence only if a later requirement calls for cross-session comparison.

- Derive the live snapshot from simulation.time, workload, failedDevices and effective records. Memoize graph work separately from time. Sample after a committed running tick and after due recoveries. Start at the first crossed 2 s boundary with usable settings or explicitly labeled fallback. Suppress the initial loading placeholder.
- Key by (epoch, floor(time/2)). Accept only increasing buckets within an epoch, including under React StrictMode. Use actual elapsed time and new Date().toISOString() at capture. At 5x the nominal wall interval is 0.4 s, at 0.5x it is 4 s. Wall time is not simulation time. On a long delayed tick store the latest observed state once, mark skipped buckets as a gap and never backfill invented measurements.
- Pause, marker visibility changes and preview do not append samples. Resume continues the clock without catch-up. Actual edits update cards immediately, including while paused. History changes only on the next eligible tick. Keep samples across lab, room and analytics navigation. Leaving virtual modes freezes sampling as the existing timer stops. Reset clears the performance buffer and bucket cursor on epoch change even when paused. Preserve saved settings and existing failure history semantics. Browser refresh starts a new run and reloads saved settings. Label this in the UI and export before refresh.

## Proposed delivery and gates

Paths below are suggestions relative to frontend/src unless prefixed by frontend/tests. No files in this roadmap were created in 17.1.

| Stage | Proposed work and dependencies | Verification and main risk |
|---|---|---|
| 17.2 Performance metrics | analytics/metrics.mjs and frontend/tests/analyticsMetrics.test.mjs. Compose campusGraph, buildTrafficSnapshot, getTrafficStatistics and getSimulationStats. Return scoped summaries from the full ordered snapshot. | Verify 11 versus 27 links, reference totals, 0/60/85/100% boundaries, overload, zero demand, nulls, complete Core outage and 105-PC cap. Risk of changing deterministic demand by sorting first or counting multiple hops. |
| 17.3 Page and history charts | App.jsx, components/DashboardShell.jsx, analytics/NetworkAnalytics.jsx, AnalyticsCharts.jsx, Analytics.css, history.mjs and useAnalyticsHistory.js. Use 17.2, existing Recharts and the shared clock. Implement the basic bounded sampler now so charts use genuine observations. | frontend/tests/analyticsHistory.test.mjs and browser checks for empty data, responsive axes, route changes, reduced motion, paused/resumed sampling and one clock. Protect section indexes, Overview and the real charts. |
| 17.4 Device and faculty analysis | analytics/breakdowns.mjs, DeviceActivity.jsx, FacultyComparison.jsx and LinkTable.jsx. Reuse configuredGraph, combineTopology, zone impact, LinkInspector and existing device deep links. | frontend/tests/analyticsBreakdowns.test.mjs. Check equal-share sums for 40, 39, 1 and 0 reachable PCs, group omissions, 60/45/5 denominators, VLAN mismatch, disabled switch, overlapping failures, rename/search and filtering. Risk of false per-device precision. |
| 17.5 History and CSV | Harden analytics/history.mjs and useAnalyticsHistory.js. Add analytics/exportCsv.mjs and ExportControls.jsx using browser APIs. | Extend history tests and frontend/tests/analyticsCsv.test.mjs for 301st sample, clock jumps, epoch reset, navigation, duplicate renders, UTC, blank vs zero, commas, quotes, Unicode, formula-like names and filtered rows. Bound memory and avoid stale exports. |
| 17.6 Regression and documentation | Extend frontend/tests and document operation in documentation/PHASE_17_NETWORK_ANALYTICS.md, SETUP_GUIDE.md and KAVINDU_CSNE_PROGRESS.md. | Rerun full backend and frontend suites, lint, production build and isolated browser checks. Compare charts, tables and exported values at the same simulated timestamp. Verify offline retry, recovery, reset, no real-data mixing, fullscreen, dashboard navigation, accessibility, bundle impact and long-session memory. |

Approval gate: Phase 17.1 inspection and planning ends here. Phase 17.2 has not started.


## Phase 17.2 - Network Performance Metrics Engine (completed)

Created `frontend/src/analytics/metrics.mjs` and `frontend/tests/analyticsMetrics.test.mjs`. Updated this progress log. No existing application code changed.

### Current simulation snapshot

- `buildAnalyticsSnapshot(simulation, records = {})` uses the effective configuration map and failed device IDs with configuredTopology.mjs campusGraph. It generates the full trafficSimulation.mjs buildTrafficSnapshot once in campus order at the supplied workload and elapsed time. Filtering earlier would change index-dependent demand.
- `summarizeAnalytics(topology, traffic, simulation = {})` accepts that logical graph and its matching snapshot directly. Join keys are directed source and target IDs. Expanded room inputs are rejected to avoid double counting. The caller must supply measurements from the same simulation step.
- The result carries source "simulation", epoch, elapsedSeconds, workload, endpoint, diagnostics, availability and links. Each ordered link has source, target, zone, endpoint flag, available, reachable, state, reason, capacityMbps, demandMbps, throughputMbps, utilizationPercent, latencyMs, packetLossPercent and trafficStatus.
- Endpoint selection follows links to Workstation, Laptop and Server targets, independent of display names. Computing contributes three links, Engineering three and Server Room five. These are modeled endpoint-link totals. Adding backbone throughput would count transit traffic again.
- Both scopes report total, connected, disconnected, active (positive demand), idle, unavailable (local) and isolated (available but unreachable) link counts. Disconnected includes unavailable and isolated. Designed capacity includes every link in scope. Active capacity includes connected links, including idle links. Endpoint weighted utilization divides their combined throughput by their combined capacity and multiplies by 100.
- Existing getLinkCapacity and getTrafficStatistics supply capacity and statistics. The traffic engine scales demand by reachability, caps delivery at capacity and models link latency as 2 + 50 × (utilizationPercent / 100)^4 ms. Its congestion and excess-demand loss estimate is reported separately without another deduction. Normal is below 60%, moderate starts at 60% and congested starts at 85%.
- Diagnostics cover 27 links, including congestion count, maximum utilization and the top five measured source>target keys in descending utilization with campus order breaking ties. No all-link throughput total is exposed.
- Availability uses simulationTopology.mjs getSimulationStats and the campus summary of individual lab PCs. wiredPCs, computingPCs, engineeringPCs and labPCs expose total, reachable and affected. The 40 lab PCs belong to Computing's 60 within 105 wired PCs. Engineering contributes 45. Servers have total and reachable counts.

### Missing measurements and availability

Administrative disable, simulated failure, configuration mismatch and upstream disconnection use effective graph reasons. Disconnected samples have zero throughput and null utilization, latency and loss. Online idle samples retain zero utilization and base latency with null loss. Missing rows retain topology facts with null measurements. Incomplete scope totals requiring full traffic coverage are null and incomplete rankings are empty. Each simulated endpoint-link quality average uses only finite valid observations, preserving measured zero. The complete flag tracks link traffic coverage, independent of optional quality measurements.

### Generated snapshots at epoch 0 and elapsedSeconds 0

| Workload | Endpoint demand Mbps | Delivered Mbps | Weighted utilization | Mean simulated latency ms | Mean loss | Congested links of 27 | Peak utilization |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| normal | 2780.15 | 2780.15 | 28.96% | 2.57 | 0% | 0 | 45% |
| high | 7714.14 | 7714.14 | 80.36% | 23.92 | 0.88% | 12 | 98% |

Both runs have 9,600 Mbps endpoint capacity and 60,200 Mbps diagnostic capacity with 105 reachable wired PCs and five reachable servers. Disabling com-lab-pcs-01 reduces normal lab demand from 353.86 to 345.01 Mbps and leaves 104 wired PCs reachable. Core failure leaves four unavailable and 23 isolated links, zero delivery and no measurable utilization.

### Verification and limitations

Before edits, 107 backend and 83 frontend tests passed (190). All 29 new Node tests passed independently. Final pytest run passed 107 with one Starlette TestClient httpx deprecation warning. Full Node suite passed 112 with zero skipped or cancelled. Combined result was 219 passed and zero failed. Frontend oxlint exited successfully with no diagnostics. Vite production build passed in 1.18 s using the native config loader and a fresh temporary output directory. Vite reported the external directory and a minified chunk above 500 kB.

The engine assumes the current directed logical topology and unique directed pairs. Measurements describe simulated links without packet tracing or exact end-to-end attribution. Overload coverage uses synthetic demand. Node tests exercise this standalone module directly. The application build has no dashboard consumer yet. No history, timers, persistence, API, real monitoring integration or individual attribution was added.


## Phase 17.3 - Network Analytics Dashboard and History Charts (completed)

- Added frontend/src/analytics/NetworkAnalytics.jsx, AnalyticsCharts.jsx, Analytics.css, history.mjs and useAnalyticsHistory.js plus frontend/tests/analyticsHistory.test.mjs.
- Updated frontend/src/App.jsx, frontend/src/components/DashboardShell.jsx, SETUP_GUIDE.md and this log. The sidebar and existing browser navigation support ?mode=analytics. The shield logo now selects the security icon by ID so adding the new entry preserves branding.
- Eight simulation cards show offered demand, modeled throughput, weighted utilization, mean simulated link latency and loss for the 11 endpoint access links, congestion across all 27 links, reachable and affected wired PCs. Phase 17.2 buildAnalyticsSnapshot uses the configuration records, actual failures and shared time. Zero remains visible and unavailable values show N/A.
- The App-level hook wraps the existing reducer. The original 250 ms clock handles all three virtual views. Only running ticks with resolved configuration loading can record history. Marker visibility and scenario previews cannot trigger a sample. Each epoch retains up to 300 observations, starting at the first tick in or beyond the two-second bucket. Samples retain UTC ISO time, actual elapsed seconds, epoch, bucket, workload and five endpoint measurements. Reset clears the buffer. Refresh creates a new session. Pausing or leaving virtual views stops sampling.
- Four responsive Recharts line charts show demand and delivery in Mbps, latency in ms, weighted utilization and loss on 0–100% axes. Elapsed seconds drive the horizontal axes. Missing values break lines. Skipped buckets add a rendering gap only. A single observation uses markers. Equal offered and delivered values overlap.

### Verification

Before edits 107 backend and 112 frontend tests passed (219). Final results were 107 backend and 121 frontend tests passed (228 total, zero failures). The nine new tests cover boundaries, duplicates, retention, pause/resume, speed, hidden markers, epoch/reset, nulls, zeros, gaps and immutability. Pytest reported the existing Starlette TestClient httpx deprecation warning. Initial lint flagged synchronous state updates in an effect. Moving collection into the tick reducer removed the extra render. Added its stable dispatcher to the clock dependencies after the follow-up lint warning. Final oxlint reported no diagnostics. Vite production build passed in 1.08 s with a temporary external output directory notice and a minified chunk above 500 kB.

Headless Edge checked the production build with a local configuration fixture. Direct loading, sidebar navigation, back/forward, eight cards, four charts, tooltip units, single-sample markers, normal/high workload, 5x speed, pause/resume, reset/start, refresh and the Cybersecurity Center heading passed. Campus and Computing Lab canvases mounted. Paused history retained 14 samples across navigation. Running history grew from one to three samples while visiting both 3D pages. Desktop 1440 × 1140 and mobile 375 × 820 were checked. All four mobile chart panels fit their available width.

Normal campus showed 105 reachable PCs. A temporary checks.db populated via the configuration repository with com-lab-pcs-01 disabled supplied the browser fixture for 104 reachable PCs. Simulate Failure on com-lab-switch yielded 65 reachable. Core switch failure yielded zero reachable, 0 Mbps delivery and N/A utilization, latency and loss. A simulated 503 verified cached settings and fresh-load topology defaults. Real monitoring was kept off. No live FastAPI browser write, physical device, cross-browser or comprehensive 3D interaction test was performed. Session history can have gaps after slow ticks or configuration loading. No persistence, export or per-device analytics was added.


## Phase 17.4 - Faculty, individual device and link analytics

Created frontend/src/analytics/breakdowns.mjs, frontend/src/analytics/AnalyticsDetails.jsx and frontend/tests/analyticsBreakdowns.test.mjs. Updated frontend/src/App.jsx, frontend/src/analytics/NetworkAnalytics.jsx, frontend/src/analytics/Analytics.css, frontend/src/analytics/metrics.mjs and this progress log. The existing Analytics route and setup instructions still apply.

### How the views work

- The dashboard passes its current snapshot, failures and effective configuration records into three sections below history. No new clock, sampling, API or storage. The two Recharts bar charts compare throughput and utilization on separate scales.
- The shared summarizeEndpoints helper aggregates three Computing, three Engineering and five Server Room endpoint links. Weighted utilization divides combined delivered throughput by connected capacity. Only available quality measurements enter their respective means. Wireless endpoints contribute traffic while wired counts remain 40 + 20 in Computing and 30 + 15 in Engineering. Server availability uses five servers.
- Device Activity uses configuredGraph and combineTopology to display 67 rows (28 minus the lab summary plus 40 PCs). Each reachable lab PC receives the aggregate lab demand and delivery divided by the reachable lab count. Unreachable PCs receive zero. Full precision is retained until display, which rounds to at most four decimals. Equal allocation is an estimate. No per-PC quality or capacity is inferred. Infrastructure rows expand to show attached logical link utilization and status.
- Network Link Performance retains all 27 snapshot links including the lab summary destination. Logical capacities, rates, quality and classifications come from the original simulation. Missing measurements display N/A. Filters and descending sorts use separate display arrays. Link searches match either endpoint and zone filtering uses the destination.

### Validation

Before changes 107 backend and 121 frontend tests passed. Final run passed 107 backend and 138 frontend tests (245 total, zero failed). The 17 new tests cover both workloads, weighted totals, IDs, links, allocations at 40/39/1/0 reachable, configuration and mismatch handling, failure overlap, quality, filters, immutability and timed recovery across pause, resume, speed and reset. Oxlint returned no diagnostics. Production Vite build passed in 579 ms. Existing Starlette TestClient httpx deprecation and Vite chunk size warnings remain. The build used a fresh external temporary directory.

Headless Edge checked the production build at 1440 × 1140 and 375 × 812. Verified three zone cards, two bar charts, 67 devices, 27 links, normal/high workload, paused filtering, search by ID/IP/name, empty state, clearing, type/availability/zone/congestion controls, sort controls, stable campus totals and expandable diagnostics. Corrected a singular link label and improved chart label contrast. Wide tables scroll within the mobile page. Healthy, disabled PC, lab switch, Computing router, Engineering router and core outages returned 105, 104, 65, 45, 60 and 0 reachable wired PCs respectively. Core outage showed 0 Mbps and N/A quality. The browser read a renamed and disabled PC from a configuration fixture generated via the repository in a temporary checks.db. Live FastAPI writes, physical phones and other browsers were not tested. Automatic recovery was checked in the reducer tests.

### Manual checks

1. Open Network Analytics, pause and compare the three zone rates with campus totals. Switch to High and inspect the two comparison charts.
2. Select Lab PC and search com-lab-pcs-01 or its virtual IP. Clear filters, expand a switch and compare its attached links to Network Link Performance. Sort by utilization and filter congestion. Campus cards should stay fixed while paused.
3. In Virtual University simulate one outage at a time, return to analytics and compare with the counts above. Restore each failure before the next. Run a timed lab outage and resume to observe recovery.
4. With an isolated test database disable one lab PC. Check for 59 reachable Computing PCs, zero allocated traffic on that row and 104 reachable campus PCs. Restore the test PC.

## Phase 17.6 — Network Analytics final verification

Phase 17 is complete for the agreed simulation scope. **Kavindu intentionally skipped Phase 17.5 CSV Export. It was not implemented.** This decision supersedes earlier export planning. See [Phase 17 Network Analytics](documentation/PHASE_17_NETWORK_ANALYTICS.md) for formulas, file ownership, actual results and manual acceptance steps.

- Final runs passed 107 backend and 138 frontend tests (245 total, zero failed or skipped). Oxlint reported no errors or warnings. Vite built 1,219 modules in 1.22 s. Starlette TestClient, THREE.Clock and the existing large bundle warnings remain.
- Both workloads reconciled faculty and individual allocations. Healthy, disabled PC-01, lab switch, Computing router, Engineering router and core scenarios independently produced 105, 104, 65, 45, 60 and 0 reachable wired PCs.
- Automated headless Edge checked navigation, fixture-backed monitoring, both 3D scenes, camera movement, expanded fallback, dashboard filtering, responsive layout, history, timed recovery and reset with an isolated saved configuration fixture. Final console checks found no errors. No live monitoring, live browser API write, native fullscreen or human acceptance run was performed in 17.6.
- Documentation only. No confirmed application defect required a code change. Keep bundle size and dashboard session loss on reload for Phase 21. Phase 18 awaits approval.

## Phase 18.1 — Resource Monitoring and Virtual Memory architecture

**Inspection and planning complete.** Everything below the baseline is proposed. No application code, dependencies, database, Git settings or routes changed. Phase 17.5 CSV Export remains intentionally skipped.

### Verified baseline

- Development folder `NetGuard_3D_Phase_14` has no Git metadata. The sibling `publish-kavindu` clone was clean on Kavindu. Its HEAD and a fresh `git ls-remote` query of [origin/Kavindu](https://github.com/IT24103798/NetGuard-3D/tree/Kavindu) both returned [a098e47b0cc3f66dfd9e07e4f141e56850221cfe](https://github.com/IT24103798/NetGuard-3D/commit/a098e47b0cc3f66dfd9e07e4f141e56850221cfe). Before this entry, all 23 checked backend files, 57 frontend source files and 9 frontend test files in development matched their publishing counterparts after newline normalization.
- Read campus.json directly. It contains 28 logical nodes, 27 links and 105 represented wired PCs. The Computing Lab has exactly 40 ordered IDs from `com-lab-pcs-01` through `com-lab-pcs-40`. Keep Engineering and staff groups aggregated.
- In backend, `.venv\Scripts\python.exe -B -m pytest -q -ra -p no:cacheprovider` passed 107 in 1.88 s with one existing Starlette TestClient httpx deprecation warning. Database tests use temporary fixtures. The existing monitor suite includes a local loopback check.
- From the development root, `node --test frontend/tests/*.test.mjs` passed 138. Combined 245 passed, 0 failed, 0 skipped. `npm.cmd --prefix frontend run lint` returned no errors or warnings. `npm.cmd --prefix frontend run build -- --configLoader native` with a fresh temporary output folder passed in 659 ms (Vite 8.4.1, 1,219 modules). JS 1,831.76 kB, 499.04 kB gzip. Vite reported the external output directory and existing chunk warning above 500 kB. Keep bundle size and full-reload session loss on the Phase 21 list.
- `backend/requirements.txt` pins psutil 7.2.2. Importing from backend/.venv confirmed 7.2.2. Existing FastAPI, Pydantic, pytest, React, Recharts, Node test runner and Oxlint suffice. No new dependencies proposed.

### Integration points and proposed files

| Existing code | Proposed change in later phases |
| --- | --- |
| `backend/main.py`, `local_access.py` | Register a read-only router, start and stop one sampler in the existing lifespan, reuse require_dashboard and DASHBOARD_ORIGINS unchanged. |
| `backend/monitoring_service.py`, `network/devices.py`, `network/monitor.py` | Existing five-second network worker, synchronization pattern and eligible interface settings are useful references. Keep network checks, history writes, /api/network/* and /api/interfaces unchanged. |
| New `backend/resources.py`, `backend/resource_routes.py`, `backend/tests/test_resources.py` | Injectable collector and latest-sample cache, typed GET contract, mocked unit and access tests. |
| `frontend/src/components/DashboardShell.jsx`, `App.jsx`, `services/api.js` | Add one Resource Monitor navigation entry after Analytics. Use existing URL navigation, backend base URL and abort/timeout pattern. Keep Overview, real monitoring, campus, analytics and Cybersecurity Center intact. |
| New `frontend/src/resources/ResourceMonitor.jsx`, `LocalSystem.jsx`, `useLocalResources.js`, `Resources.css` | Tab selection, local cards, polling and responsive dark theme. Reuse shell variables and Phase 17 chart conventions. |
| New `frontend/src/resources/VirtualResources.jsx`, `resourceModel.mjs`, `resourceHistory.mjs`, `frontend/tests/resources.test.mjs` | Virtual inventory, pure profiles and allocation, bounded aggregate history, filtering and tests. |
| `lab/useConfigurations.js`, `services/configurationApi.mjs`, `services/labApi.js`, `lab/configuredTopology.mjs`, `analytics/breakdowns.mjs` | Reuse inventory(failedDevices, records) and select the Computing Lab children by group_id and the canonical campus.computing.computers IDs. Match settings by ID, including renamed PCs, cache and offline defaults. Leave Phase 16 SQLite overrides and /api/virtual/configurations untouched. |
| `lab/simulation.mjs`, `analytics/useAnalyticsHistory.js`, `analytics/history.mjs` | Extend the existing App-level reducer wrapper with resource session state. Reuse the epoch, time and bucket conventions described in [Phase 17](documentation/PHASE_17_NETWORK_ANALYTICS.md). Keep network measurements and resource samples separate. |

### Local System — BACKEND HOST

Proposed `GET /api/resources/local` returns only the FastAPI host's latest measurements with `Cache-Control: no-store`. Require the existing loopback client check (127.0.0.1 or ::1) and exact dashboard Origin (http://localhost:5173 or http://127.0.0.1:5173). Reject missing or unapproved origins and non-loopback clients with 403. A direct address-bar request may lack Origin. Test via the approved frontend. Do not broaden CORS. No remote host parameter, process controls, adapter writes, addresses, command execution or active probing.

Illustrative response shape, with example values only. All capacity and usage fields are integer bytes. Display memory and storage in GiB (2^30 bytes), rates in B/s or KiB/s, percentages in 0–100 and uptime in seconds formatted for display.

```json
{
  "source": "local",
  "measured_at_utc": "2026-12-19T00:00:00Z",
  "uptime_seconds": 3600,
  "cpu": {"percent": null, "physical_cores": 4, "logical_processors": 8},
  "ram": {"total_bytes": 8589934592, "available_bytes": 3221225472, "used_bytes": 5368709120, "percent": 62.5},
  "swap": {"total_bytes": 4294967296, "used_bytes": 0, "free_bytes": 4294967296, "percent": 0},
  "disk": {"total_bytes": 274877906944, "used_bytes": 68719476736, "free_bytes": 206158430208, "percent": 25},
  "interfaces": [{"name": "Ethernet", "up": true, "rx_bytes": 4000, "tx_bytes": 800, "rx_bytes_per_second": null, "tx_bytes_per_second": null}]
}
```

- One dedicated sampler per backend process, using a stop event and short lock for swapping the completed snapshot. Sample immediately and every 3 real seconds. Prime cpu_percent(interval=None) on that same thread, report null on first observation, then reuse the previous sample interval. Read cpu_count with logical false and true. Keep collection, shutdown waits and disk work off the async request path. GET reads the cache only. Assume the current single-worker deployment.
- Use virtual_memory total and available. Define RAM used as total minus available for consistent UI accounting. Use swap_memory for OS-reported swap or estimated Windows pagefile usage. Zero capacity means disabled, with zero bytes and N/A utilization. Read disk_usage on the Windows system volume or Unix root only. Preserve OS-reported used, free and percent where reserved space affects them. Derive nonnegative uptime from wall time minus boot_time. Emit a timezone-aware UTC timestamp. See [psutil reference](https://psutil.readthedocs.io/stable/).
- Use net_if_stats and net_io_counters(pernic=True, nowrap=False) for eligible, selected local interfaces under the existing selection policy. Compute receive and transmit rates independently as byte deltas divided by monotonic elapsed seconds. Reset the baseline on first observation, missing/replaced interface, decreasing counter, nonpositive interval or long interruption. Report null for that interval. Never count a missing observation as zero. An empty set is valid.
- Preserve genuine zero. Nullable fields show N/A, including unavailable core counts. Isolate collector errors by metric group. Return partial 200 with nulls for failed readings and 503 when no usable sample exists or the last good sample exceeds 10 seconds. Never relabel stale readings as current. No raw exceptions or sensitive host identifiers in responses.
- Poll only while Local System is visible. Use one request at a time, five-second timeout, abort on exit and a three-second delay after success. Retry transient failures after 3, 6, 12, 24 then at most 30 seconds. Keep the last successful timestamp visible as stale. Offer Retry and explain 403 separately. Restore normal cadence on success. Local sampling never responds to simulation pause, speed or reset.

### Virtual Computing Lab — SIMULATION DATA

Use fixed capacity per PC and sum installed capacity across the 40 unique IDs once.

| Resource | One PC | Entire lab |
| --- | ---: | ---: |
| Virtual CPU cores | 4 | 160 |
| RAM | 8 GiB | 320 GiB |
| Simulated swap | 4 GiB | 160 GiB |
| Virtual storage | 256 GiB | 10,240 GiB |

Keep a session map keyed by stable ID with independent optional memory-demand overrides. Derive profile values using the PC number and simulated elapsed time. Renames and filters never transfer state. Compute eligibility uses the PC's own effective deviceAvailable. A disabled or directly failed PC suspends compute, retains its override, contributes zero active CPU/RAM/swap and keeps its storage occupancy. Report installed and active capacities separately. Show networkReachable and reason independently. A failed upstream switch, VLAN mismatch or subnet mismatch can disconnect a running PC without stopping computation. No electrical state is inferred. These are educational policy choices to validate in 18.3.

Proposed reproducible profiles use `f = (1 + sin(t/15 + i))/2` with simulated seconds t and PC number i. Normal uses CPU 15–45% and memory demand 2–5 GiB. High uses CPU 65–95% and demand 7–11 GiB. Interpolate each range with f, then quantize memory to MiB. Keep storage stable, e.g. `48 + 4 × (i − 1)` GiB. Resource workload defaults to Normal and is independent of network workload. A selected PC's explicit demand replaces the profile until cleared. No random generator or real stress load.

Accept a finite nonnegative number in GiB convertible exactly to a whole MiB count whose byte value is a safe integer. Reject blank input, booleans, NaN, infinity, negatives, unsupported precision and unsafe values without changing previous state. Zero is valid. Convert to integer bytes for calculations. For requested D, RAM capacity R and swap capacity S, apply these rules.

- RAM used = min(D, R). Swap used = min(D − RAM used, S).
- Unallocated = D − RAM used − swap used. Available amounts equal capacity minus used. Unallocated demand is reported, never silently clipped.
- Example requests of 8, 10, 12 and 14 GiB give (RAM, swap, unallocated) of (8,0,0), (8,2,0), (8,4,0) and (8,4,2) GiB.
- This simplified RAM-first model stores numbers only. It models neither OS paging nor real physical reservations. No equivalent buffers, disk files or swap writes.

### UI, lifecycle and warnings

- `?mode=resources&tab=local` is the default Local System view. Show the backend-host source badge, UTC freshness, CPU and counts, RAM, swap/pagefile, system disk, uptime and interface counter/rate rows. No synthetic fallback in local cards.
- `?mode=resources&tab=lab` adds only the virtual tab to App's virtual-mode condition. Keep the existing 250 ms shared tick across campus, room, analytics and this tab. Do not create another simulation interval. Display installed totals, active CPU capacity and utilization, RAM/swap/storage usage, unallocated demand, searchable 40-PC table, selected PC details, independent compute/network status, demand input, Apply, Clear override and Normal/High selector. A selected PC's arithmetic is visible alongside its result.
- Proposed warnings include CPU or storage at 90%, RAM at 85%, active swap and any unallocated demand. Show unavailable values distinctly. Keep operational notices within Resource Monitor and out of security alerts.
- Recharts aggregate charts only. Use mean CPU over active cores and summed RAM/swap usage with matching active denominators. No active cores means N/A. Keep at most 300 observations every two simulated seconds, keyed by epoch and bucket, with no backfill. Skip unresolved configuration and paused ticks. A paused edit may update current cards without sampling. Preserve state across navigation. Leaving virtual views freezes virtual time. Reset clears temporary overrides, resource history and profile to Normal. Browser reload starts a fresh session and reloads saved settings. No new tables, persistent resource history or per-PC charts.

### Planned verification and roadmap

1. **18.1 — Architecture Inspection and Planning.** Complete. The 245 tests verify existing features only.
2. **18.2 — Real Resource Monitoring Backend and Dashboard.** Start with mocked psutil, injected clocks and FastAPI schema/access tests. Verify warm-up, actual zeros, core counts, disk selection, missing swap, stale samples, UTC time, counter resets, interface changes, timeout, partial results, 403/503, recovery, single worker start/stop and source labels. Check the Local System view survives simulation controls.
3. **18.3 — Virtual Computing Lab Resource Simulation.** Assert all 40 IDs, capacity sums, deterministic bounds, independent edits, renamed and disabled PCs, direct failures, upstream isolation, mismatches and recovery. Verify the lab never uses local data or expands other groups.
4. **18.4 — Memory Allocation, Workload Controls, Warnings and History.** Test zero, fractional, invalid, 8/10/12/14 GiB and conservation of demand. Check profile bounds, warning boundaries, speed, pause/resume, reset, epoch changes, history limits, tab switches and saved configuration survival.
5. **18.5 — Final Testing and Documentation.** Repeat full suites, lint, build and browser checks for desktop/mobile, navigation, offline recovery, existing monitoring, 3D scenes, analytics, configuration and Cybersecurity Center preservation. Use isolated SQLite fixtures for any configuration mutations. No exports, discovery, agents, security detection or system modifications.

No Phase 18.2 feature has started. Await Kavindu's approval.

## Phase 18.2 — Real local resource monitoring backend and dashboard

Implemented the read-only Local System page at `?mode=resources`. DashboardShell retains existing navigation and the Cybersecurity Center placeholder. REAL LOCAL DATA identifies the FastAPI host. Virtual Computing Lab is disabled pending Phase 18.3. No resource database, new packages, simulated measurements, export, physical adapter changes or automatic corrective actions.

### Files

- Created `backend/resources.py` (psutil collector and sampler), `backend/resource_routes.py` (typed contract and authorization) and `backend/tests/test_resources.py`. Updated `backend/main.py` to register the router and manage the worker alongside existing network monitoring.
- Created `frontend/src/resources/ResourceMonitor.jsx`, `LocalSystem.jsx`, `Resources.css`, `localResources.mjs` and `useLocalResources.js` in the same directory, plus `frontend/tests/localResources.test.mjs`. Updated `frontend/src/App.jsx` and `frontend/src/components/DashboardShell.jsx`. Updated this log and `SETUP_GUIDE.md`.

### Contract and operation

- `GET /api/resources/local` requires the existing require_dashboard loopback client and approved dashboard Origin. No remote target or write methods. HTTP 200 returns the cached snapshot, 202 with an empty body means awaiting a sample, 403 means access denied and 503 means no recent usable observation. Successful and pending responses use no-store. No host addresses, process data or command lines are returned.
- JSON includes `source="local"`, UTC `measured_at_utc`, `uptime_seconds` since OS boot, `cpu` (percent, physical_cores, logical_processors), `ram` (total_bytes, used_bytes, available_bytes, percent), `swap` and `disk` (total_bytes, used_bytes, free_bytes, percent) and `interfaces` (array of name, up, rx_bytes, tx_bytes, rx_bytes_per_second, tx_bytes_per_second). Unavailable groups or readings are null. Zero remains meaningful. RAM used equals total minus available. The disk is the Windows system volume or Unix root. Zero swap capacity shows disabled with no percentage. Windows pagefile statistics depend on the OS and psutil.
- One worker per backend process primes nonblocking CPU sampling on its own thread. First CPU and interface rates are null. The worker waits three seconds between collection cycles. The API reads a locked snapshot without invoking psutil. Selected local adapters follow network.devices.get_devices. Rates use independent counter deltas over monotonic seconds. Resets, unavailable adapters and nonpositive or over-ten-second intervals invalidate the affected rates. Reappearing interfaces need another reading. No polling of virtual addresses.
- The UI converts bytes to GiB by dividing by 2^30 and bytes/s to Mbps by multiplying by eight and dividing by 1,000,000. Informational notices appear at CPU or disk usage of 90%, RAM of 85% and positive swap use.
- One frontend request at a time, next poll three seconds after success, five-second timeout. Automatic retries after 3, 6, 12, 24 and at most 30 seconds. A 403 requires manual retry. Staleness is calculated from measurement UTC at ten seconds. Retry now keeps the original expiry deadline, even if the next request fails. Navigation cancels the request and timers. Local updates run independently of virtual controls.

### Verification

Baseline 107 backend and 138 frontend passed (245). Final runs passed 123 backend and 147 frontend tests (270 total, zero failed or skipped). Added 16 backend and 9 frontend cases covering schema, partial failures, core counts, zero and missing data, counters, intervals, cache, lifecycle, local access, conversion, warning boundaries, recovery, expiry, manual retry and cleanup. Oxlint reported no diagnostics. Production Vite build with temporary output and a loopback API URL passed in 608 ms, 1,224 modules, 1,837.37 kB JS (500.72 kB gzip). Existing Starlette TestClient httpx deprecation, Vite external directory notice and chunk warning remain.

Automated headless Edge used the production build on 127.0.0.1:5173 and real loopback FastAPI on port 49182 with a temporary SQLite database. Only the unrelated monitoring worker was mocked in the backend. The resource sampler read actual Windows counters under ordinary activity. One live sample showed 27.2% CPU, 8 physical cores, 16 logical processors, 56.25% RAM, 1.1% pagefile, 91.8% disk usage, 3,218 s uptime and one active interface. No Origin returned 403. Both swap and disk notices appeared. Desktop 1440 × 1000 and mobile-width 375 × 812 checks showed four cards and no page-wide mobile overflow.

The first browser recovery check used a nine-second wait while the retry was scheduled for twelve seconds. With a longer test window, controlled server stops and restarts confirmed stale data and automatic recovery. A follow-up fix preserved expiry across manual retries and was rechecked live. The final run had four expected connection-refused console messages during deliberate downtime and no unexpected errors. Network Analytics pause did not stop local updates. Cybersecurity Center and the Virtual University canvas loaded. Existing THREE.Clock deprecation observed on the 3D page. A separate mocked browser response verified zero versus N/A, disabled swap, and no new requests after navigating away. No physical-device, non-Windows or combined live network-worker acceptance run was performed.

### Manual verification

1. Follow SETUP_GUIDE.md, open Resource Monitor and confirm the REAL LOCAL DATA label and Local System cards. Wait for two samples. Compare utilization and uptime with the backend computer's system monitor, allowing for sampling differences.
2. Inspect the selected adapter rows and refresh timestamps. Pause the simulation in Network Analytics, return and confirm timestamps still advance.
3. Stop your development backend, wait over ten seconds and check the stale label. Retry while offline, restart the backend and allow up to the current retry interval plus startup time. Confirm fresh timestamps return.
4. Navigate away and inspect browser network activity for cleanup. Check narrow layouts, dashboard navigation and the disabled Virtual Computing Lab option.

Local counters describe the backend host only. Clock changes can affect UTC freshness. Selection follows existing adapter settings. No persistent resource history. Phase 18.3 has not started.

## Phase 18.3 — Virtual Computing Lab Resource Simulation (completed)

The publishing clone and remote Kavindu HEAD both matched 556730ca691ffd149f4d4a54a3f3a9a1e41cdf2f before changes. The existing 123 backend and 147 frontend tests passed (270 total).

### Implementation

- Created frontend/src/resources/resourceModel.mjs for pure calculations, frontend/src/resources/VirtualResources.jsx for the summary, controls, searchable table and expandable PC details, and frontend/tests/resourceModel.test.mjs for 19 regression tests.
- Updated frontend/src/App.jsx, frontend/src/resources/ResourceMonitor.jsx, frontend/src/resources/Resources.css, SETUP_GUIDE.md and this log. No new sidebar entry, backend code, dependencies or database changes.
- The existing Resource Monitor opens Local System by default. The Virtual Computing Lab link uses ?mode=resources&tab=lab. Only that tab joins the existing virtual clock and configuration loading lifecycle. The local polling hook unmounts when switching away. Navigation uses DashboardShell and the shared simulation reducer. No extra virtual timer or stored resource state. Refresh starts a new run and reloads saved settings.
- The Phase 17 inventory helper supplies the configured graph. Only the 40 IDs com-lab-pcs-01 through com-lab-pcs-40 from campus.computing.computers participate. Each has four modeled CPU cores, 8 GiB RAM, 4 GiB swap and 256 GiB storage. Installed totals are 160 cores, 320 GiB RAM, 160 GiB swap, 480 GiB combined RAM and swap, and 10,240 GiB storage. The aggregate group, staff and Engineering groups do not contribute.

### Calculation and availability rules

At simulation time t seconds, i is the numeric PC ID suffix. Let f = (1 + sin(t / 15 + i)) / 2. Normal uses CPU 15 + 30f percent and demand 2 + 3f GiB. High uses CPU 65 + 30f percent and demand 7 + 4f GiB. The dashboard uses Normal independently of the network workload. High is available in pure model tests only. Round demand to whole MiB before integer byte accounting. Fixed storage usage is 48 + 4(i − 1) GiB, totaling 5,040 GiB. No actual capacity is reserved.

The allocator accepts finite nonnegative GiB values representable as whole MiB and safe integer bytes. Allocate min(demand, 8 GiB) to RAM and min(remainder, 4 GiB) to swap. Report any excess separately. A 14 GiB request yields 8 GiB RAM, 4 GiB swap and 2 GiB unallocated. This arithmetic is an educational model without operating-system paging.

deviceAvailable controls computation. Administrative disablement and direct device failures suspend the PC and clear current demand, CPU, RAM and swap usage while retaining storage. Restoring a PC recomputes its profile at current simulation time. networkReachable controls network status separately. Upstream outages and VLAN/subnet mismatches leave local computation running. CPU averages include active PCs only (N/A when none). Available RAM equals active RAM capacity minus usage. Suspended memory is excluded from active pools. Installed totals and storage include every PC. Search affects rows only.

### Validation and limitations

- Final pytest run passed 123, Node passed 166, combined 289 passed, 0 failed and 0 skipped. Oxlint returned no diagnostics. Production build using a loopback API and a temporary directory passed in 1.20 s, 1,226 modules. Existing warnings include Starlette TestClient httpx deprecation and Vite chunk size (1,843.52 kB JS, 502.33 kB gzip). Vite also reported the external output directory.
- Automated headless Edge used the production frontend and loopback FastAPI with a fresh temporary SQLite database. The real host resource sampler was live. The unrelated network monitoring worker was mocked. Checked Local System, virtual tab, all 40 rows and totals, CPU/RAM changes at 5×, pause/resume/reset, ID search, expandable details, Analytics and campus navigation, and a return to live local readings. After reset the dashboard showed 30.7% mean CPU, 142.85 GiB RAM used, 177.15 GiB available and 0 GiB swap used.
- Simulating a lab switch failure gave 40 active and zero reachable. Direct PC-01 failure gave 39 active and 39 reachable. Its 48 GiB stored usage remained intact. A browser PATCH through the existing configuration API renamed and disabled PC-01 in the isolated database. Reload and simulation reset preserved both changes.
- Checked 1440 × 1000 and 375 × 812 viewports. The table scrolls within its container. Corrected inherited navigation styles that stacked the tab links. The final browser run had zero console errors and the existing THREE.Clock deprecation warning. Router/core outages, VLAN and subnet mismatches, automatic recovery and zero active PCs were covered by automated model tests. Physical mobile devices and other browsers were not tested.

### Manual checks

1. Open Resource Monitor. Compare REAL LOCAL DATA with SIMULATION DATA after switching tabs. Check 40 PCs, 160 cores and the installed capacities above.
2. Reset, start, change speed, pause and resume. Expand PC-01, search by name, stable ID or IP and confirm that summary totals do not depend on search.
3. In Virtual University fail com-lab-switch. Check that all PCs still compute. Reset, enter the Computing Lab and simulate a failure on PC-01. Confirm 39 active PCs and unchanged storage. Reset again.
4. Only with an isolated database, rename and disable one PC. Verify the name and suspension survive reload and reset. Return to Local System and verify new timestamps.

At the end of Phase 18.3, resource controls and history remained pending.

## Phase 18.4 — Virtual memory, workloads, warnings and history (completed)

Normal uses 15–45% CPU and 2–5 GiB automatic demand. High uses 65–95% and 7–11 GiB. Network workload remains independent. All 40 canonical PCs support independent session overrides including zero. A 4, 8, 10, 12, 14 or 16 GiB request uses respectively 4, 8, 8, 8, 8 or 8 GiB RAM and 0, 0, 2, 4, 4 or 4 GiB swap. Only the last two leave shortfalls of 2 and 4 GiB. This is numeric accounting without physical allocation or OS paging.

Warnings count each affected PC once. Active CPU ≥90%, RAM ≥85%, positive swap and positive shortfall trigger pressure indicators. Storage ≥90% applies independently. Fixed storage stays below that threshold, so its boundary was tested synthetically. Device recovery reactivates retained overrides.

The application session samples alongside network analytics on eligible shared ticks. Each simulation observation includes UTC time, epoch, elapsed seconds, workload, active and reachable counts, mean active CPU (null if none), used RAM, swap and shortfall. Charts leave gaps across skipped intervals. Navigation preserves history. Local System uses its own measurements and does not advance simulation time.

### Files

- Added frontend/src/analytics/simulationSession.mjs, frontend/src/resources/{resourceHistory.mjs, MemoryPanel.jsx, ResourceCharts.jsx} and frontend/tests/resourceSession.test.mjs.
- Updated frontend/src/App.jsx, frontend/src/analytics/useAnalyticsHistory.js, frontend/src/resources/{resourceModel.mjs, ResourceMonitor.jsx, VirtualResources.jsx, Resources.css}, SETUP_GUIDE.md and KAVINDU_CSNE_PROGRESS.md.

### Validation

Baseline 123 backend and 166 frontend passed. Final 123 backend and 180 frontend passed (303 total, zero failures). Lint exited cleanly. Vite production build passed in a temporary output directory with a large chunk warning. Backend reported a Starlette TestClient deprecation.

Headless Edge on loopback with temporary SQLite and the unrelated monitoring service mocked verified workload switching, PC-01 at 10 and 14 GiB, bars and warnings, independent PC-02 allocation after clearing PC-01, three charts, pause/resume, reset, Local System navigation and layout widths 375 and 1440. Analytics displayed 105/105 reachable. Campus and lab failure controls showed 40 active and zero reachable after switch failure, 39 active and reachable after PC-01 failure. A saved disabled PC survived reload and reset. No browser console errors. Three.js warned about deprecated Clock. These were smoke checks, without exhaustive 3D or cross-browser testing.

### Manual checks

Choose Resource Monitor → Virtual Computing Lab (SIMULATION DATA). Select Normal or High independently of network workload. Select a virtual PC and apply 0–16 GiB in half-GiB steps. Clear override restores automatic demand for that PC. Try 14 GiB to see 8 GiB RAM, 4 GiB swap and 2 GiB unallocated. Search the inventory by name, ID or virtual IP and expand a name for details.

Start the simulation to collect up to 300 observations at two-second simulated intervals. Pause freezes sampling while allowing manual edits. Reset clears temporary failures, resource history and overrides and returns to Normal. Refresh starts a fresh session. Saved device settings survive both. Disconnected PCs can compute. Suspended PCs keep their storage and overrides but release modeled RAM and swap.

Set PC-02 to 4 GiB before clearing PC-01 and verify PC-02 stays at 4 GiB. Fail the lab switch in Virtual University and compare activity with reachability. Restore the switch, fail PC-01 in the Computing Lab and restore it to verify its override returns.

## Phase 18.5 — Final verification and handover (19 December 2026)

Phase 18 is complete. [Resource monitoring and virtual memory](documentation/PHASE_18_RESOURCE_MONITORING.md) documents the API, formulas, regression matrix, setup and handover. Before Phase 18.5 publication, GitHub branch Kavindu pointed to ed14e69 (Phase 18.4), with parent fcf5b6a (Phase 18.3).

Added a timed recovery regression in frontend/tests/resourceSession.test.mjs. At 2× speed PC-01 resumes a retained 14 GiB override after five simulated seconds. All 123 backend and 181 frontend tests passed (304 total, zero failed or skipped). Lint was clean and the production build succeeded. No application fixes required.

Headless Edge and live loopback FastAPI used isolated databases. Both monitoring workers ran together. Automatic reconnect succeeded after the expected connection refusal. Navigation, analytics, 3D drag and zoom, failure states, configuration retention, resource charts and session controls were checked. Resource layouts were sampled at 375 and 1440 px. Physical mobile and native fullscreen remain unverified in this pass. Track bundle size, Three.js Clock and Starlette TestClient warnings for Phase 21.

## Phase 19.1 — University Management inspection and planning

Inspection complete. Only this progress log changed. No implementation, schema changes or publication. Paths below are relative to frontend/src.

### Already implemented — retain unchanged

- App.jsx and components/DashboardShell.jsx provide shared navigation. VirtualLab.jsx and ComputerLab.jsx under lab/ provide campus and logical views, Computing, Engineering, University Server Room and individual Computing Lab selection. Existing simulation controls cover start, pause, resume, speed, reset, traffic workload, failures and recovery.
- lab/campus.json has 28 nodes and 27 logical links. Computing has 40 lab and 20 staff wired PCs. Engineering has 30 lab and 15 staff. Total 105. The five servers are counted separately. Wireless groups contribute traffic only to traffic metrics. The 67 analytics inventory rows replace the single com-lab-pcs aggregate with com-lab-pcs-01 through com-lab-pcs-40. The logical group link stays intact. Engineering and staff groups remain aggregated.
- Campus and room inspectors expose name, stable ID, type, zone, virtual IP, VLAN where applicable, device availability and Core reachability. lab/DeviceEditor.jsx exposes administrative state and existing configuration, validation and restoration for editable devices. The lab aggregate reports member counts instead of an independent administrative setting.
- analytics/AnalyticsDetails.jsx and breakdowns.mjs already provide faculty reachability, affected totals and traffic metrics, device and link activity, name/ID/IP search and zone, type and reachability filters. Per-PC demand and throughput are estimates shared among reachable lab PCs. No measured per-PC traffic exists.
- resources/VirtualResources.jsx, MemoryPanel.jsx and resourceModel.mjs already provide ID/name/IP search, CPU, RAM, swap, storage, warnings, workload controls and per-PC memory overrides. Retain the shared simulation session, history and separate real Local System monitor.

### Faculty verification

Ran independent in-memory cases from healthy defaults through buildAnalyticsSnapshot, facultyRows and inventory. Columns show reachable counts except the final column, which counts computationally available lab PCs.

| Scenario | Computing /60 | Engineering /45 | Servers /5 | Wired /105 | Active lab /40 |
|---|---:|---:|---:|---:|---:|
| Healthy | 60 | 45 | 5 | 105 | 40 |
| PC-01 disabled | 59 | 45 | 5 | 104 | 39 |
| PC-01 failed | 59 | 45 | 5 | 104 | 39 |
| Computing lab switch failed | 20 | 45 | 5 | 65 | 40 |
| Computing router failed | 0 | 45 | 5 | 45 | 40 |
| Engineering lab switch failed | 60 | 15 | 5 | 75 | 40 |
| Engineering router failed | 60 | 0 | 5 | 60 | 40 |
| Server switch failed | 60 | 45 | 0 | 105 | 40 |
| Core switch failed | 0 | 0 | 0 | 0 | 40 |

Counts reconcile in every case. Faculty cards measure Core reachability. Upstream failure can leave all 40 lab PCs active. No change to faculty calculations is needed.

### Minimum remaining scope

**Implemented but needs improvement — proposed 19.2.** Campus and room inventory searches currently match name and IP. Include stable ID in these existing searches so renamed devices are easy to locate. Retain zone selection and existing analytics filters. Clarify the analytics device Availability label as Core reachability and keep the existing reason visible. Test renamed devices, zone filters, enabled but disconnected PCs and disabled PCs. Do not add another inventory.

**Missing and essential — proposed 19.3.** The room inspector shows unavailable resource placeholders and no path to the selected workstation's simulated activity. Replace the placeholders with two in-app links to existing Network Analytics device activity and Virtual Computing Lab resources. Pass the canonical PC ID using the existing device query convention. Focus the matching activity row and select the same PC in MemoryPanel. Label traffic as estimated simulation data. Use the existing computers route with device ID for return navigation. Ignore invalid IDs safely. Verify PC-01 and PC-40, renamed and suspended devices, browser Back, pause, history and override continuity. Keep the editor in the room and preserve the cybersecurity placeholder.

**Optional and unnecessary.** Separate management dashboard, duplicate charts or per-PC editors, more group expansion, new persistence or API routes, exports and real telemetry for virtual devices are outside the remaining scope.

### Baseline and limits

Backend 123 passed, frontend 181 passed, 304 total, zero failures or skips. Frontend lint exited cleanly with no diagnostics. Vite production build passed with 1,230 modules and temporary output outside the workspace. Existing Starlette TestClient deprecation and 1,849.78 kB JavaScript chunk warning remain. Verification used source inspection, automated suites and direct in-memory simulation checks. No new browser interaction pass was performed. Proposed navigation still requires browser acceptance testing after implementation.

## Phase 19.2 — Device inventory and search improvements (complete locally)

- Added frontend/src/lab/deviceSearch.mjs by extracting the existing resource search. frontend/src/resources/resourceModel.mjs re-exports the helper to preserve its existing interface. Updated frontend/src/lab/VirtualLab.jsx and frontend/src/lab/ComputerLab.jsx to match partial or full names, stable IDs and virtual IPs, ignoring case and surrounding whitespace. Both placeholders describe all fields. Clearing search restores the original inventory within the selected zone. Selection remains independent of filtering.
- Updated frontend/src/analytics/AnalyticsDetails.jsx. Both Device Activity and Network Link Performance use Core Reachability for their headers and filters, with Reachable and Unreachable statuses and existing reasons. Link reachability requires an available link and both endpoints reachable from the Core. Administrative state, computational availability, resource warnings and all simulation calculations remain unchanged.
- Added frontend/tests/deviceSearch.test.mjs with eight regression cases. Backend 123 passed, frontend 189 passed, 312 total, zero failures or skips. Frontend lint reported zero errors and warnings. Vite production build passed with 1,231 modules. Verified 28 campus nodes, 27 links, 105 wired PCs, 67 unique expanded inventory entries and 40 individual lab PCs.
- Headless Edge with a temporary SQLite database verified partial ID matching, Engineering filtering, no matches, clearing search and selection retention. Renamed PC-01 to Design Desk in the isolated database and found it by mixed-case ID, partial name and IP. Clearing showed 41 room entries including the access switch. Both analytics headers and filter labels were verified. No browser errors.
- Existing warnings remain for Starlette TestClient, Three.js Clock and the Vite JS chunk (1,849.69 kB). Browser checks covered desktop Edge only. Search stays within each view. Cross-view navigation remains deferred to Phase 19.3.

## Phase 19.3 — Individual PC integration and final verification

Phase 19 is complete locally. See [University management](documentation/PHASE_19_UNIVERSITY_MANAGEMENT.md) for routes, changed files, test evidence, architecture and limits. The Computing Lab inspector retains Configure Device and links to the existing simulated Device Activity and Virtual Computing Lab views. Both return to a stable PC ID. No new calculations, APIs, database tables or dependencies.

Added pcNavigation.mjs and pcNavigation.test.mjs. App, ComputerLab, NetworkAnalytics, AnalyticsDetails, ResourceMonitor, VirtualResources and MemoryPanel carry the selection through existing navigation. ComputerLab.css and Analytics.css style links and the selected row.

123 backend and 193 frontend tests passed (316 total, zero failed or skipped). Lint clean and production build successful. Temporary-database Edge checks verified PC-01 and PC-02 allocation independence, 8 GiB RAM and 2 GiB swap at 10 GiB demand, saved rename, pause, 2× speed, both High workloads and both histories. PC-40 retained upstream failure across navigation. Browser Back and invalid IDs passed. No console errors. Existing Three.js, Vite chunk and Starlette warnings remain. Desktop Edge only. Sessions reset on reload.

Confirmed 28 nodes, 27 links, 105 wired PCs, 67 unique expanded entries and 40 lab PCs without aggregate duplication. No publication or Phase 20 work.
