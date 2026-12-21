# Security API contract · Phases 22–31

## Phase 31 local monitoring

All calls require the existing approved Origin and loopback client. The source is real_local and the target is always pc-01.

| Method and path under /api/security | Result |
|---|---|
| GET /local/health | Enabled, collecting, interval seconds, health, last attempt and success UTC, device, source and last saved event ID |
| GET /local/status | Health plus the most recent sample, null before a successful read |
| GET /local/observations | Saved snapshots with validated evidence. Optional event_id, limit 1-100 and offset |
| POST /local/control | JSON action enable, disable, refresh or interval with interval in seconds (integer 60-3600, default 300). Returns session status. Collection runs asynchronously |

Reads never enable the monitor. Invalid requests return 422, conflicting state 409 and premature refresh 429. CPU and RAM are percentages. Sent and received are aggregate byte counters. Windows fields can return restricted, unavailable or unsupported. Update counts use offline catalog metadata. Authentication counts cover the last hour with a cap of 500. See [privacy limits](SECURITY_PRIVACY_AND_LIMITATIONS.md).

## Phase 30 read-only analytics and reports

All paths use /api/security with the existing localhost and dashboard Origin checks.

| GET path | Result |
|---|---|
| /analytics/summary | Filters, summary, activity, severity, categories, rules, ranked devices, zones, incident statuses, response actions, latest history and selector options |
| /reports | Catalog of six reports with IDs, titles, descriptions, fields and maximum rows |
| /reports/{report_type}/export | UTF-8 CSV attachment for events, alerts, devices, incidents, responses or executive |

Summary and export share source (simulation by default or real_local), period (24h default, 7d, 30d, 90d or custom), optional end, device_id, category, severity, faculty and status. Faculty accepts Computing, Engineering, Server Room, Core and Unassigned. Status uses incident states. Supply timezone-aware start and end for custom windows of up to 366 days. End is exclusive. For rolling downloads pass the summary end to pin the same interval. Invalid input returns 422. CSV limit defaults to 5000 and accepts 1 through 5000. Excess rows return 413 with no partial file. Empty detail reports contain only column names.

See [metric definitions](SECURITY_METRIC_DEFINITIONS.md) and [report fields](SECURITY_REPORTING_USER_GUIDE.md).

## Phase 29 virtual response

All paths below use /api/security and the existing local dashboard Origin checks. Only simulation records are eligible.

| Method and path | Request and result |
|---|---|
| GET /responses | Newest first. Optional device_id, incident_id, action, limit (1-100, default 25), offset. overview=true adds global states, eligible inventory and linked active choices for the selected device |
| GET /responses/{response_id} | One completed decision with IDs, actual target device_id, UTC timestamp, actor, reason, previous and resulting states, reviewed flag, version, outcome and audit_id |
| GET /devices/{device_id}/response-status | Latest decision or normal state with version zero for an eligible device |
| POST /responses | Required source simulation, incident_id, alert_id, device_id, action, reason (1-2000 trimmed characters), confirmed boolean true and current integer version. Returns 201 with the committed decision |

Actions are acknowledge, isolate, restrict, review and restore. Acknowledgement preserves connectivity. Starting containment requires normal state. Review requires an unreviewed block. Restoration requires a reviewed block. Both recovery actions use the original case and alert. Unknown lookups return 404, stale or conflicting decisions 409, and invalid targets or input 422. The service stores completed actions only.

## Phase 28 investigations

All paths below use /api/security and the existing loopback and dashboard Origin checks. JSON writes reject extra fields.

| Method and path | Request and result |
|---|---|
| GET /incidents | source, creation period, status, severity, search, sort (newest, oldest or updated), limit 1-100, offset and optional stats=true for matching counts |
| POST /incidents | title (1-200), description (1-4000), source and alert_ids (1-50 distinct IDs). Returns 201 with generated case ID |
| GET /incidents/{incident_id} | Case, device_ids, alerts, events, permitted transitions and audit timeline |
| POST /incidents/{incident_id}/alerts | alert_ids from same source, up to 50 total |
| POST /incidents/{incident_id}/notes | note (1-4000 trimmed characters) |
| PATCH /incidents/{incident_id}/status | status and mandatory note including reasons for reopening |
| GET /incidents/{incident_id}/timeline | Chronological audit page with limit 1-100 and offset |

Status progresses from open to investigating to resolved to closed. Both final states may return to investigating. Invalid transitions and duplicate links return 409, missing records 404 and invalid input 422. Alert reads expose incident_id across all affected devices. Case severity reflects linked scores at association time. Closing a case leaves original alerts unchanged.

## Phase 27 overlay

The overlay reuses GET /summary?source=simulation&period=all&priority_limit=100. The client checks priority_total against unique returned rows and reconciles active_alerts before displaying zero counts. The selected device uses GET /alerts with source=simulation, device_id, limit=3 and sort=newest. Expanding an alert loads the existing validated synthetic evidence route. The SOC detail link searches by alert ID. No endpoint, write permission or response schema changed.

Base URL `http://127.0.0.1:8000/api/security`. See the Security group in [Swagger](http://127.0.0.1:8000/docs). Use the dashboard on localhost or 127.0.0.1 port 5173. All routes require loopback and an approved Origin. Address-bar and same-origin Swagger requests may receive 403. Successful responses are JSON with no-store caching. Writes cover synthetic generation, pending detection, synthetic scoring and explicit investigation and simulation response decisions, plus opt-in local monitoring controls and resulting observations.

| GET path | Meaning |
|---|---|
| /overview | SOC snapshot of summary, inventory, service health, activity, categories and recent records |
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

## Phase 26 dashboard reads

GET /overview, /summary, /alerts and /events accept optional source (simulation or real_local, omit for both) and period (24h, 7d, 30d or all). Overview defaults to 24h. Other paths retain all time by default. Rolling bounds use UTC creation time through the current second. Counts use each record's own timestamp. Invalid values return 422.

* GET /overview returns as_of, source, period, health, identities, summary, activity, categories, recent_alerts and recent_events. Identities counts current distinct device IDs and is null when unavailable. The snapshot includes at most five priority devices, five latest outstanding alerts and five latest events. Categories maps the linked event category to outstanding alert count. Activity contains start, events and alerts for each interval, including empty intervals. There are 24 hourly, 7 daily, 30 daily or 24 equal all-history intervals spanning at least one day. Outstanding means active or acknowledged at read time.
* GET /summary accepts priority_limit (1–100, default 10) and priority_offset (default 0). Summary and device status include priority_total for device/source groups, active_alerts per priority device and no_risk_alerts for assessed zero scores.
* GET /events and /alerts support limit (1–100, default 25), offset, device_id, category, search (literal substring up to 128 characters, SQLite lowercase comparison) and options=true for distinct categories and devices within source and period, up to 250 each. Search checks identifiers, category and detection explanation plus event description or linked rule name. Event rows add nullable outcome, detection_explanation, rule_id and alert_id. Alert rows add rule_name and rule_description.
* GET /alerts supports status active, acknowledged, resolved or outstanding. Omit status to include all records. The severity filter and newest, risk_desc and risk_asc sorts remain available. Unclassified rows follow scored rows in risk order.

## Phase 25 scoring

New matches receive an assessment within the generation or detection transaction. POST /risk/evaluate accepts `{"limit":25}` or an empty object. The strict integer range is 1–50, default 25. The API returns evaluated, scored and unclassified counts for this request, all zero when no work remains. Invalid limits and unexpected fields return 422. Only outstanding synthetic alerts without a saved decision are eligible. A stored unclassified decision is final for this model. Concurrent and repeated calls cannot create duplicate assessments.

GET /alerts supports severity=none, low, medium, high, critical or unclassified. Combine with source, device_id, category, limit, offset and sort=newest (default), risk_desc or risk_asc. Both risk orders put null scores last and break ties by newest alert then ID. Example request path `/api/security/alerts?source=simulation&severity=high&sort=risk_desc&limit=10`.

Each alert includes risk_status (scored or unclassified), risk_score (0–100 or null), severity, risk_explanation, model_version, scored_at (UTC) and factors. The four factor keys are indicator, evidence, device and frequency. Each carries value, weight in percent and contribution in points. Factors are null for unavailable scores. Version and timestamp are null before evaluation. The API overrides legacy placeholder severity with the saved assessment or unclassified. Resolved alerts retain historical scores.

GET /summary and GET /devices/{device_id}/status include the maximum active risk_score, severity, counts by band, unclassified_alerts, pending_scores and priority_devices. The latter lists up to ten device/source groups with active or acknowledged alerts, highest score first and unclassified-only groups last. Each carries device_id, source, risk_score, severity and unclassified_alerts. Overall counts include all eligible rows before the top-ten limit. No outstanding alerts means 0 and none. Only unclassified outstanding alerts means null and unclassified. A mixed set retains the highest scored value alongside its unclassified count. Real-local records are never scored by this engine. Device assessment remains unassessed regardless of score. See [model details](SECURITY_RISK_MODEL.md).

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
{"events":0,"active_alerts":0,"open_incidents":0,"critical_alerts":0,"high_alerts":0,"medium_alerts":0,"low_alerts":0,"unclassified_alerts":0,"pending_scores":0,"risk_score":0,"severity":"none","priority_devices":[]}
```

GET /events, /alerts and /incidents

```json
{"items":[],"total":0,"limit":25,"offset":0}
```

GET /devices/com-lab-pcs-40/status

```json
{"events":0,"active_alerts":0,"open_incidents":0,"critical_alerts":0,"high_alerts":0,"medium_alerts":0,"low_alerts":0,"unclassified_alerts":0,"pending_scores":0,"risk_score":0,"severity":"none","priority_devices":[],"device_id":"com-lab-pcs-40","source":"simulation","availability":"unknown","network_freshness":"unavailable","resource_freshness":"unavailable","assessment":"unassessed"}
```

Browser-only measurements remain unavailable in server responses. A current local probe can report online without a security assessment. Error codes include 403 for unsupported origin/client, 404 for an unknown device, 405 for unsupported methods, 422 for invalid filters or pagination and 503 for unavailable required storage or inventory. Clients should retain unavailable states instead of substituting zero counts.
