# Security API contract · Phases 22–24

Base URL `http://127.0.0.1:8000/api/security`. See the Security group in [Swagger](http://127.0.0.1:8000/docs). Use the dashboard on localhost or 127.0.0.1 port 5173. All routes require loopback and an approved Origin. Address-bar and same-origin Swagger requests may receive 403. Successful responses are JSON with no-store caching. Writes are limited to synthetic generation and pending evaluation.

| GET path | Meaning |
|---|---|
| /health | Security table readability, integration inventory availability, event validator and detection state. A degraded component can return unavailable within HTTP 200 |
| /summary | Counts for all events, active plus acknowledged alerts, open plus investigating incidents, and critical alerts in the active subset |
| /events | Event metadata including stable device ID, category and description. Raw evidence is excluded |
| /rules | Stored names and statuses, registered version, category and description. Optional category filter |
| /alerts | Event, rule, incident, evidence and device references, severity, UTC time, status, category, explanation, rule_version and risk_status. Optional category and device_id filters |
| /detection/health | processed, pending, enabled_rules and generated_alerts counts across simulation history |
| /incidents | Device, title and status |
| /devices/{device_id}/status | Device-scoped summary, source, network availability, probe and resource freshness, and unassessed security state |
| /simulation/scenarios | Catalog with ID, category, description, source, metric and integer bounds |
| /simulation/devices | Eligible Phase 20 virtual device identities, excluding disabled entries, groups and the cloud |
| /simulation/events/{event_id}/evidence | Validated Phase 23 synthetic evidence only. Missing, legacy or real records without matching simulation evidence return 404 |

## Phase 24 evaluation

POST /detection/evaluate takes a JSON object such as `{"limit":25}`. The integer limit is optional and defaults to 25 with range 1–50. Additional fields or invalid limits return 422. Only pending simulation events are selected in ascending timestamp and ID order. The response is an array with event_id, outcome, explanation, rule_id, rule_version and alert_id. References can be null. An empty array means no pending synthetic events. Repeated calls advance through outstanding work and never reprocess a completed record.

POST /simulation/events now evaluates newly created events atomically and adds matched (count) and outcomes (event ID to outcome map) to the existing response. GET /health reports detection_enabled when prerequisites are available and at least one registered rule is enabled. The separate event_service field describes the Phase 22 validator. GET /summary counts outstanding alerts and GET /devices/{device_id}/status retains assessment=unassessed. For matched simulation alerts use event_id with the existing evidence route. Legacy records may have null detection metadata. See [rules](SECURITY_DETECTION_RULES.md).

## Phase 23 generation

POST /simulation/events accepts application/json. Example for the local dashboard

```json
{"device_id":"com-lab-pcs-40","scenario_id":"benign","count":2,"seed":12}
```

Both IDs are required. Optional count defaults to 1 and accepts integers 1–10. Optional seed accepts integers 0–4294967295. Extra fields, invalid scenario IDs, unknown devices and ineligible targets return 422. HTTP 201 returns session_id (UUID), source (simulation), count and event_ids (UUID strings in generation order). One POST commits one atomic batch. A repeat request creates new IDs. After a connection failure, check history before retrying.

GET /events additionally accepts exact device_id and category filters, combined with source and pagination. Category is the catalog display name, such as Normal benign activity. Each event contains id, device_id, category, source, timestamp in UTC and description. The evidence endpoint returns synthetic=true, scenario_id, session_id, sequence (one-based), metric and value. See [scenario bounds](SECURITY_SCENARIO_CATALOG.md). Raw evidence is never included in the event list.

Summary and lists accept optional source=real_local or source=simulation. Omit source for combined results. Lists accept limit 1–100 (default 25) and offset starting at zero (default 0). Rows sort by timestamp descending then ID ascending. Total counts all matching rows before pagination. Every record has id, source and UTC timestamp. See [field constraints](SECURITY_DATABASE_SCHEMA.md). Health and device status use the actual inventory without a source override.

## Observed responses before live event generation

GET /health

```json
{"database":"available","integration":"available","event_service":"validation_only","detection_enabled":true}
```

GET /summary

```json
{"events":0,"active_alerts":0,"open_incidents":0,"critical_alerts":0}
```

GET /events, /alerts and /incidents

```json
{"items":[],"total":0,"limit":25,"offset":0}
```

GET /devices/com-lab-pcs-40/status

```json
{"events":0,"active_alerts":0,"open_incidents":0,"critical_alerts":0,"device_id":"com-lab-pcs-40","source":"simulation","availability":"unknown","network_freshness":"unavailable","resource_freshness":"unavailable","assessment":"unassessed"}
```

Browser-only measurements remain unavailable in server responses. A current local probe can report online without a security assessment. Error codes include 403 for unsupported origin/client, 404 for an unknown device, 405 for unsupported methods, 422 for invalid filters or pagination and 503 for unavailable required storage or inventory. Clients should retain unavailable states instead of substituting zero counts.
