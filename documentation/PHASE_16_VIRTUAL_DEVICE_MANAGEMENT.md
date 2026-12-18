# Phase 16 - Virtual device management

**Final validation, 18 December 2026.** The implemented workflow covers configuration, storage, simulation and recovery. The browser verified the expanded scene fallback.

**Phase 16 completed.** Kavindu manually verified native fullscreen in both the campus and Computing Lab views, camera rotation, zoom, fullscreen exit and navigation. All checks passed. This manual sign-off is separate from the automated results and the headless Edge fallback check.

## Scope and delivery

The objective is to let students configure virtual campus devices, observe the simulated consequences and recover from mistakes without operating a physical network. Addresses are data. All configuration requests go to the configured FastAPI service. No packet delivery to a virtual address is involved.

| Stage | Delivered |
|---|---|
| 16.1 | Inspected topology, monitoring isolation, persistence and simulation. Identified the Computing summary address alias and missing child impact. |
| 16.2 | Immutable DeviceConfig, default lookup, field permissions, normalized partial edits, conflict detection and restore. |
| 16.3 | Additive SQLite override table, transactional repository and four local configuration routes. |
| 16.4 | Shared React editor, inventory refresh, errors, confirmation and read-only fallback. |
| 16.5 | Configuration-aware graph, PC rollup, workload, failure previews, recovery and 3D status labels. |
| 16.6 | Repeated regression and browser checks, corrected singular search-result labels and consolidated documentation. |

## Using the editor

1. Follow [the setup guide](../SETUP_GUIDE.md). Use the dashboard on localhost or 127.0.0.1 port 5173 and the local API (normally 127.0.0.1 port 8000).
2. Open Virtual University. Choose a faculty, switch to Logical topology or search by name or IP. For one PC, enter the Computing Lab and select it in the inventory or room.
3. Open **Configure Device** under Device details. Check the immutable ID before editing. Only the fields allowed by the API are enabled.
4. Select **Save Configuration** and wait for confirmation. A rejected update leaves the previous saved record in place. Cancel or Escape prompts before discarding pending edits.
5. **Restore Defaults** requires confirmation and removes only this device's override. If its original address is taken, resolve the duplicate first. **Reset** in simulation controls clears temporary incidents and pauses the simulation. It preserves saved changes.
6. When the API is unavailable, the view uses labeled cached settings or offline defaults. Writes are blocked. Use **Retry connection** after reconnecting. Reloading offline can lose the in-memory cache. After a timeout, verify the current saved state before resubmitting.

## Architecture and data ownership

The backend generates defaults from lab devices and individual computer definitions. The offline campus.json snapshot supplies topology, positions and fallback values. The shared useConfigurations hook in App loads effective settings, and the editor requests permissions per selected ID. Only changed permitted fields go to PATCH. Confirmed responses update the selected entry. Both views derive new node copies without changing the source snapshot.

The 28 logical nodes and 27 links include the Computing summary. Combining the campus with the room replaces that single group and link with 40 PCs and links. The room switch is shared. The combined graph has 67 nodes and 66 links. The configuration catalog retains the summary, giving 68 IDs. The room displays 41 entries including its switch.

| Device | Editable fields |
|---|---|
| Individual PC, server, access point, switch | Name, IPv4, subnet mask, VLAN, enabled |
| Router, firewall | Name, IPv4, subnet mask, enabled |
| Other workstation and laptop groups | Name and enabled as a unit |
| internet-01 and com-lab-pcs | Read-only |

IDs, types, positions, failure and reachability cannot be edited. The stable IDs com-lab-pcs-01 through com-lab-pcs-40 default to 192.168.31.10 through 192.168.31.49, VLAN 31, mask 255.255.255.0. The group displays a representative address and owns no independent IP. Engineering and staff devices stay aggregated.

## Persistence and validation

backend/database.py runs additive initialization on startup in backend/data/netguard.db. Read-only SQLite table inspection confirmed the column types, nullability and primary key below.

~~~sql
CREATE TABLE IF NOT EXISTS virtual_device_configs (
    device_id TEXT PRIMARY KEY NOT NULL,
    overrides_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
~~~

One row holds an edited device's validated JSON patch and an ISO 8601 UTC timestamp. Missing rows use topology defaults. A write takes BEGIN IMMEDIATE before reading current overrides and validating final ownership. A parameterized upsert or single-device delete commits together with those checks. Competing claims serialize. Exceptions roll back and connections close. Invalid stored data produces a controlled error without deleting rows. Monitoring samples and measurements use separate tables and retention rules.

- Names are trimmed, printable and 1-64 characters. Enabled is a strict Boolean. Editable VLAN values are integers 1-4094.
- Addresses use dotted IPv4. Zero range, loopback, link-local, multicast, reserved, network and broadcast addresses are rejected. LAN masks are contiguous dotted /1 through /30. Individual PCs require a mask. Campus null masks remain null and use /24 for the educational comparison.
- Duplicate checks include defaults, fixed representatives and disabled address owners across the virtual campus. The edited device, unaddressed cloud and Computing summary alias do not cause self-conflicts. Restore also checks ownership.
- Omitted fields preserve previous settings. Explicit null clears an optional mask only where allowed. Unknown fields, protected changes and empty patches are rejected.

## API contract

The base path is /api/virtual/configurations. Writes require a loopback client and approved dashboard Origin. The frontend timeout is five seconds. See [API contract](api-contract.md) for complete examples.

| Method | Suffix | HTTP 200 response |
|---|---|---|
| GET | none | source and configurations keyed by stable ID |
| GET | /{device_id} | source, configuration and editable_fields |
| PATCH | /{device_id} | Updated detail after a partial JSON object |
| POST | /{device_id}/reset | Restored detail, no request body required |

Example PATCH request for com-lab-pcs-01

~~~json
{"enabled":false}
~~~

Example response with other fields at their defaults

~~~json
{
  "source":"simulation",
  "configuration":{
    "device_id":"com-lab-pcs-01","name":"PC-01","ip_address":"192.168.31.10",
    "subnet_mask":"255.255.255.0","vlan_id":31,"enabled":false
  },
  "editable_fields":["enabled","ip_address","name","subnet_mask","vlan_id"]
}
~~~

Errors use detail (a message or FastAPI validation list). Codes include 403 for disallowed writes, 404 for unknown IDs, 409 for duplicate or restore conflicts, 422 for invalid edits and 500 for inconsistent storage or persistence errors.

## Educational model and counting rules

A device is locally available when originally online, administratively enabled and free of temporary failure. Failures are transient reducer state. Restoring an incident or letting its timer expire cannot change the saved enabled flag. A disabled device can also have an active incident. Use unique unavailable or affected counts rather than adding those categories.

Reachability requires a compatible path to core-switch. Each modeled endpoint uses its original access VLAN, original subnet prefix and matching mask. A syntactically valid change can persist and still cause a virtual configuration mismatch. A mismatched endpoint stays locally available but cannot reach the Core. A missing upstream path produces an upstream disconnection. Switch, router and firewall management addressing does not define transit VLANs. No DHCP, ARP, routing protocol or real traffic is simulated.

One to 39 reachable lab PCs gives one partially reachable logical group. Wired PC totals use 40 individual Computing PCs, 20 Computing staff, 30 Engineering lab and 15 Engineering staff. Wireless clients are excluded. Impact is the number without Core access, counted once even when failures overlap.

Synthetic demand scales with the reachable downstream endpoint weight in the directed campus tree. Unavailable and disconnected links carry zero simulated demand. Traffic markers illustrate activity. Their count is not a packet count or throughput measurement. Total link throughput may include multiple hops for the same demand.

## Verification record

Both the initial and final suites passed. Commands ran separately from the development root except where indicated. The temporary build directory was unique for each invocation.

~~~powershell
# In backend
.\.venv\Scripts\python.exe -B -m pytest -q -p no:cacheprovider
.\.venv\Scripts\python.exe -B -m pytest tests/test_configuration_storage.py -q -p no:cacheprovider
# In the development root
node --test frontend/tests/*.test.mjs
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run build -- --configLoader native --outDir "$env:TEMP\netguard-166-prod-$([guid]::NewGuid())"
~~~

| Check | Final result |
|---|---|
| Backend | 107 passed, 0 failed in 2.83 s |
| Storage and API rerun | 24 passed in 2.77 s, already included in the 107 |
| Frontend | 83 passed, 0 failed, skipped or cancelled in 209 ms |
| Unique total | 190 passed, 0 failed |
| Lint | Oxlint exited successfully with zero diagnostics |
| Production | Vite 8.4.1 built 1,211 modules in 633 ms. JS 1,814.93 kB, 494.57 kB gzip. CSS 29.69 kB. |

The backend suite verified GET collection and detail, PATCH and reset, field restrictions, invalid edits, duplicate claims, reset conflicts, omitted versus null values, reopening storage, rollback, invalid stored data, local access checks and unchanged fixture monitoring records. Concurrent attempts to use one IP produced one save and one conflict. Pytest used temporary database paths. The existing monitoring suite includes a localhost loopback check.

| Default campus with selected condition | Reachable wired PCs | Affected |
|---|---:|---:|
| Normal | 105 | 0 |
| One Computing PC disabled | 104 | 1 |
| Computing Lab switch unavailable | 65 | 40 |
| Computing router unavailable | 45 | 60 |
| Engineering router unavailable | 60 | 45 |
| Core unavailable | 0 | 105 |
| Core, routers and lab switch together | 0 | 105 |

Node tests verified all IDs, immutable input, administrative and simulated outages, valid restoration, endpoint subnet, mask and VLAN mismatch, overlap, partial group counts, branch demand, recovery and reset. A separate graph probe reproduced campus, combined and configuration counts.

### Browser and visual checks

A temporary Node harness drove headless Microsoft Edge through its debugging interface. A fresh profile and temporary build used 127.0.0.1:5173 and VITE_API_BASE_URL=http://127.0.0.1:18763. The backend used a temporary checks.db, explicit initialization and disabled monitoring lifespan. Browser mutation tests never targeted the development database. The harness and screenshots were temporary QA artifacts.

- Dashboard navigation, campus overview, Computing and Engineering filters (nine entries each), all zones (28), logical topology, DNS selection, room navigation, PC-01 and PC-40 selection, all 40 inventory names and Cybersecurity placeholder passed. Visual review of captured frames covered campus, faculties, topology, selected PC, expanded room and VLAN mismatch.
- Both inventory searches incorrectly reported "1 nodes found". Fixed both labels and verified "1 node found" after rebuilding. Camera zoom moved the projected PC label from y=347.2 to 393.6. Reset returned it to y=347.3. The expanded scene fallback entered and exited successfully. Edge rejected native fullscreen with "not granted".
- Saved name, IP, mask and disabled state survived refresh and backend restart. A disabled PC gave 39/40 reachable, 104/105 campus PCs and one disabled PC. Disabling the lab switch left 40 locally available, 40 disconnected and zero active room links. Re-enabling and default restoration were verified. Invalid IP and mask produced readable validation messages, VLAN 4095 triggered the input range check, and duplicate IP returned 409. Verified discard confirmation, cached read-only settings, offline defaults and retry.
- VLAN 32 and an address outside the original /24 independently caused mismatch. Valid settings restored Online. WebGL room marker draws showed 80 instances normally, 160 under high workload, 78 with one failed, disabled or mismatched PC, and no marker draw with visibility off or the switch disabled.
- Start, pause, resume, reset, 5x speed, workload, visibility, temporary failure, manual restoration, scenario preview, scenario recovery, timed recovery and history were exercised. Automated reducer checks also covered administrative state after recovery.

### Diagnostics and remaining limits

No uncaught JavaScript exceptions in completed browser runs. Expected console network errors included 422 and 409 for rejected edits, connection refusal during deliberate downtime and a 503 from /api/network/stats because the isolated backend had no live monitoring samples. Three.js warned about deprecated Clock usage. Starlette warned about TestClient with httpx. Vite reported the temporary output location and the existing chunk over 500 kB. Keep bundle investigation for Phase 21.

The first offline browser harness waited for an enabled input even though read-only was expected. Correcting that assertion and rerunning verified the fallback. No product change was needed for that result. Physical GPU performance, mobile and cross-browser compatibility were outside the automated checks. The checked fallback fills the viewport when permission is denied.

## File inventory and handoff

Phase 16.6 created this guide and modified KAVINDU_CSNE_PROGRESS.md, SETUP_GUIDE.md, frontend/src/lab/VirtualLab.jsx and frontend/src/lab/ComputerLab.jsx. The existing API contract remains accurate.

Earlier Phase 16 implementation files, relative to the indicated directories

- backend/ - database.py, main.py, local_access.py, lab/configurations.py, lab/configuration_repository.py, lab/configuration_routes.py, tests/test_configurations.py and tests/test_configuration_storage.py.
- frontend/src/ - App.jsx, services/configurationApi.mjs and services/labApi.js.
- frontend/src/lab/ - useConfigurations.js, DeviceEditor.jsx, DeviceEditor.css, configuredTopology.mjs, simulationTopology.mjs, trafficSimulation.mjs, SimulationMarkers.jsx, SimulationControls.jsx, VirtualLab.jsx, VirtualLab.css, ComputerLab.jsx, ComputerLabScene.jsx, LabDeviceModel.jsx, failureAnalysis.mjs, failureHistory.mjs, FailureImpact.jsx, FailureScenarioPanel.jsx and RecoveryStatistics.jsx.
- frontend/tests/ - configurationApi.test.mjs and configuredTopology.test.mjs. Documentation also includes documentation/api-contract.md, SETUP_GUIDE.md and KAVINDU_CSNE_PROGRESS.md.

The validated model is ready for Phase 17 Network Analytics planning after review. Keep simulation and real samples separate, use stable IDs, distinguish availability from Core reachability, and avoid adding the group to its children. The configuration table stores current overrides, not a time series. Phase 17 has not started.
