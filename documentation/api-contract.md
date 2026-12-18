# NetGuard 3D — API Contract

## 1. Overview

NetGuard 3D is a network monitoring and cybersecurity visualization system developed using React, FastAPI, and Python.

API Version: 1.0.0

Base URL: `http://127.0.0.1:8000`

Response Format: JSON

Current Monitoring Mode: Simulation

## 2. API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | / | Backend welcome message |
| GET | /api/health | Backend service availability |
| GET | /api/devices | Registered endpoint health information |
| GET | /api/network/topology | Network nodes and logical connections |
| GET | /api/network/stats | Network monitoring statistics |

## 3. Device Measurement Schema

| Field | Data Type | Description |
|---|---|---|
| device_id | String | Unique device identifier |
| name | String | Device name |
| ip | String | IP address |
| type | String | Device or interface type |
| position | Array | 3D coordinates |
| status | String | online, unreachable, or unknown |
| latency_ms | Number or null | Response latency in milliseconds |
| checked_at | String | UTC timestamp |
| source | String | real or simulation |
| reason | String or null | Monitoring failure reason |

## 4. Device Response Example

```json
{
  "device_id": "pc-01",
  "name": "Local Computer",
  "ip": "127.0.0.1",
  "type": "Workstation",
  "position": [0, 0, 0],
  "status": "online",
  "latency_ms": 0.5,
  "checked_at": "2026-12-09T16:36:41+00:00",
  "source": "simulation",
  "reason": null
}
```

## 5. Network Topology Schema

The topology response contains nodes and links.

Each node has an ID, name, type and 3D position.

Each link contains a source ID and a target ID.

Node IDs must match registered device IDs.

```json
{
  "nodes": [
    {
      "id": "pc-01",
      "name": "Local Computer",
      "type": "Workstation",
      "position": [0, 0, 0]
    },
    {
      "id": "interface-01",
      "name": "PC Wi-Fi Interface",
      "type": "Interface",
      "position": [4, 0, 0]
    }
  ],
  "links": [
    {
      "source": "pc-01",
      "target": "interface-01"
    }
  ]
}
```

## 6. Network Statistics Example

```json
{
  "total_devices": 2,
  "online_devices": 2,
  "unreachable_devices": 0,
  "unknown_devices": 0,
  "average_latency_ms": 0.5,
  "source": "simulation"
}
```

## 7. Frontend Integration

Allowed frontend origins:

- http://localhost:5173
- http://127.0.0.1:5173

Planned refresh interval: 3 seconds.

The frontend must handle loading states, empty responses, connection failures and missing latency measurements.

## 8. Shared Integration Rules

- Device IDs must remain consistent across monitoring, topology and security alerts.
- All timestamps must use UTC.
- Missing latency measurements must be represented as null.
- Network reachability and security severity must remain separate.
- Simulated information must be clearly identified.
- Security alert integration must follow the agreed team schema.

## Real Local Network Monitoring Implementation

### Monitoring Method

The system performs actual ICMP echo checks against registered local computer endpoints using the Windows ping utility.

### Measurement Fields

- Status: online, unreachable, or unknown.
- Latency: measured round-trip time in milliseconds at Windows ping resolution.
- Timestamp: UTC ISO-8601.
- Data source: real.
- Failure reason: provided when a measurement fails.

### Monitoring Configuration

- ICMP response timeout: 1000 milliseconds.
- Subprocess timeout: 2 seconds.
- Frontend polling interval: 3 seconds after the previous request cycle.
- Monitoring cache duration: 3 seconds.
- Registered endpoints are explicitly configured.
- Current automated measurements are restricted to local addresses.

### Performance Improvement

The devices and statistics endpoints reuse cached monitoring measurements to reduce duplicate checks.

### Current Limitations

- The two registered endpoints belong to the same physical computer.
- Sub-millisecond Windows ping results are represented using rounded millisecond values.
- ICMP reachability does not guarantee application availability.
- Network topology connections are manually configured.
- Animated packets are illustrative and do not represent captured traffic.
- Measurements are collected on demand.
- Monitoring of separate approved lab devices and persistent history remains pending.
- Security simulations remain separate from real network monitoring.

## 10. Testing Status

- Device inventory: Verified.
- Manual local ICMP tests: Passed.
- Monitoring unit tests: 3 passed.
- Devices API: Verified.
- Topology API: Verified.
- Statistics API: Verified.
- Swagger documentation: Verified.

## Continuous Background Monitoring

The NetGuard 3D backend uses an independent monitoring service to collect actual ICMP measurements from registered local endpoints.

### Monitoring Configuration

- Monitoring interval: 5 seconds after each completed cycle.
- Frontend polling interval: 3 seconds.
- Storage: SQLite database.
- Execution model: Single background monitoring thread.
- Lifecycle management: FastAPI lifespan.
- Measurement scope: Registered local computer endpoints.

### System Behaviour

The monitoring service starts automatically when the backend starts. It collects measurements, stores them in SQLite, and updates the shared latest-results cache.

Measurements continue to be collected even when the frontend dashboard is closed.

REST API requests retrieve existing measurements instead of triggering new monitoring cycles.

The monitoring service stops automatically during backend shutdown.

### Error Handling

Monitoring failures are logged. Previously stored measurements remain available in the database. The current measurement endpoints return HTTP 503 when fresh monitoring results are unavailable.

### Current Limitations

- The implementation is designed for a single backend worker.
- Monitoring is restricted to registered local endpoints.
- Monitoring stops when the backend application stops.
- Database retention policies are not yet implemented.
- Separate authorized lab device monitoring remains pending.
## Automatic Database Retention Policy

The NetGuard 3D monitoring service implements an automatic database retention policy to control the growth of historical network measurements.

### Configuration

- Retention period: 7 days.
- Cleanup interval: 3600 seconds (1 hour).
- Monitoring interval: 5 seconds after each completed measurement cycle.
- Storage engine: SQLite.

### Cleanup Behaviour

The monitoring service performs a retention cleanup during backend startup and periodically thereafter.

Monitoring samples older than the configured retention period and their associated device measurements are removed within a database transaction.

Recent monitoring records are preserved.

### Error Handling

Database cleanup failures are logged without terminating the monitoring service.

### Data Protection

Database backups should be created before enabling or changing retention settings. Local database files and backups must not be committed to the public source-code repository.

### Limitations

Automatic retention applies to network monitoring measurements only. Security event retention must be configured separately.

Deleting expired records does not necessarily reduce the SQLite database file size immediately.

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
