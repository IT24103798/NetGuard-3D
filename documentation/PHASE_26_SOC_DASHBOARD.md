# Phase 26 · Security Operations Center

The Cybersecurity Center opens an SOC overview inside DashboardShell. The six views share browser navigation and the existing local security client. See the [operator guide](SOC_DASHBOARD_USER_GUIDE.md) and [API contract](SECURITY_API_CONTRACT.md).

## Data flow

* The new overview GET reads Phase 20 inventory and opens one SQLite read transaction. Summary totals, ordered priority devices, severity counts, UTC buckets, alert categories and recent rows use the same source and time bounds. Inventory and service health are current observations. An unavailable inventory returns null.
* The timeline counts recorded events and currently outstanding alerts by their respective creation times. It does not reconstruct historical status changes. Category totals use the linked event category. The severity ring includes unclassified and zero-score alerts separately.
* The record pages request ten rows with filter options. Details reuse Phase 23 validated synthetic evidence and the device status service on expansion. No raw real-local payloads are exposed. Rule configuration is read-only. Phase 24 explanations and Phase 25 scores come from stored evaluations.
* The risk page ranks device and source pairs by highest active score. Availability remains separate. The existing explicit backlog actions operate on simulation history only.
* No new dependency, table, migration, background worker or change to CSNE identifiers. The frontend cancels superseded reads and disables periodic refresh by default. The overview needs one HTTP request per refresh. Risk Assessment reads a summary and an alert page.

## Verification and limits

Run pytest from backend, Node tests under frontend/tests, frontend lint and Vite build. With local services on ports 5173 and 8000 run documentation/check_phase23.py for the isolated SOC workflow and check_phase20.py, check_navigation.py and check_phase14.py for integration and 3D regressions. The isolated workflow uses a temporary SQLite database and intercepts security requests before they reach the running API.

The backend suite passed 210 tests and the frontend passed 192. Lint and build passed. The shared production JavaScript bundle was 1.91 MB minified, about 520 kB gzip. Vite warned about chunk size. Ten sequential local overview reads with 70 identities and empty security history took 31.6 ms median and 93.9 ms maximum. This sample does not predict performance with a large history. Time conversion, literal search and grouping may scan rows. Profile larger histories before considering indexes. SQLite integrity returned ok and foreign-key checks were empty. Direct all-time queries matched event, outstanding alert and open incident totals across combined and individual sources.

## Handoff

Phase 27 can use stable device IDs, source, severity and risk scores after approval. Account for group identities, devices without a scene object, absent assessments and different source scopes. Validate mapping and rendering cost before enabling any overlay. No overlay, case handling, response or reporting is implemented here.
