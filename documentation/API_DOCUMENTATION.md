# HTTP API inventory

The local [Swagger UI](http://127.0.0.1:8000/docs) provides request and response models. The Phase 32 service exposes 55 operations on 51 paths. Use the dashboard origin http://localhost:5173 or http://127.0.0.1:5173 for protected calls. Direct address-bar requests may return 403. See [integration](CSNE_CYBERSECURITY_API_CONTRACT.md) and [security](SECURITY_API_CONTRACT.md) for filters, examples, limits and side effects.

| Method | Path | Operation |
|---|---|---|
| GET | / | Root |
| GET | /api/devices | Devices |
| GET | /api/health | Health |
| GET | /api/integration/capabilities | Capabilities |
| GET | /api/integration/devices | Devices |
| GET | /api/integration/devices/{device_id} | Device |
| GET | /api/integration/devices/{device_id}/telemetry | Telemetry |
| GET | /api/integration/telemetry | All Telemetry |
| GET | /api/interfaces | Interface Settings |
| PUT | /api/interfaces | Update Interfaces |
| GET | /api/lab/computers | All Computers |
| GET | /api/lab/computers/{group_id} | Computer Lab |
| GET | /api/lab/devices | Devices |
| GET | /api/lab/stats | Stats |
| GET | /api/lab/topology | Topology |
| GET | /api/network/history | History |
| GET | /api/network/stats | Stats |
| GET | /api/network/topology | Topology |
| GET | /api/resources/local | Local Resources |
| GET | /api/security/alerts | Alerts |
| GET | /api/security/analytics/summary | Analytics |
| POST | /api/security/detection/evaluate | Evaluate |
| GET | /api/security/detection/health | Detection Health |
| GET | /api/security/devices/{device_id}/response-status | Status |
| GET | /api/security/devices/{device_id}/status | Status |
| GET | /api/security/events | Events |
| GET | /api/security/health | Health |
| POST | /api/security/incidents | Create |
| GET | /api/security/incidents | Listing |
| GET | /api/security/incidents/{incident_id} | Detail |
| POST | /api/security/incidents/{incident_id}/alerts | Link |
| POST | /api/security/incidents/{incident_id}/notes | Note |
| PATCH | /api/security/incidents/{incident_id}/status | Transition |
| GET | /api/security/incidents/{incident_id}/timeline | Timeline |
| POST | /api/security/local/control | Control |
| GET | /api/security/local/health | Health |
| GET | /api/security/local/observations | Observations |
| GET | /api/security/local/status | Status |
| GET | /api/security/overview | Dashboard |
| GET | /api/security/reports | Reports |
| GET | /api/security/reports/{report_type}/export | Export |
| GET | /api/security/responses | Responses |
| POST | /api/security/responses | Decide |
| GET | /api/security/responses/{response_id} | Response |
| POST | /api/security/risk/evaluate | Evaluate Risk |
| GET | /api/security/rules | Rules |
| GET | /api/security/simulation/devices | Targets |
| POST | /api/security/simulation/events | Generate |
| GET | /api/security/simulation/events/{event_id}/evidence | Evidence |
| GET | /api/security/simulation/scenarios | Scenarios |
| GET | /api/security/summary | Summary |
| GET | /api/virtual/configurations | Configurations |
| GET | /api/virtual/configurations/{device_id} | Configuration |
| PATCH | /api/virtual/configurations/{device_id} | Update |
| POST | /api/virtual/configurations/{device_id}/reset | Reset |
