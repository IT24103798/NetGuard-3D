# CSNE and cybersecurity API contract 1.0

## Access and routes

Use the existing dashboard on localhost or 127.0.0.1 port 5173 with FastAPI on 127.0.0.1 port 8000. All integration routes require a loopback client and an approved dashboard Origin. A direct address-bar request may return 403. These checks provide local access control only. Successful responses use no-store. No integration request runs a probe, transmits to a virtual address or writes history.

| GET path | JSON response |
| --- | --- |
| /api/health | Existing service liveness, independent of sample availability |
| /api/integration/capabilities | Version, freshness threshold and source coverage |
| /api/integration/devices | Array of Device |
| /api/integration/devices/{device_id} | One Device |
| /api/integration/devices/{device_id}/telemetry | One Telemetry |
| /api/integration/telemetry | Array of Telemetry |

Unknown IDs return 404. Unreadable virtual configuration returns 503 without exposing stored values or paths. Missing samples return 200 with nulls. Fetch the collection once per refresh to avoid repeated configuration reads. Use /openapi.json for generated model definitions.

## Identity

Use device.device_id as the stable join key. device_name is for display. device_type and zone come from inventory. faculty_id uses existing Computing and Engineering zone keys. lab_id uses the expandable com-lab-pcs group key for its switch, summary and children. Other lab keys are unavailable. parent_device_id identifies a logical parent, including the group for each PC, or the host for a local interface. Use the topology API for physical link endpoints.

ip_address and subnet_mask are IPv4 strings or null. vlan_id is 1–4094 or null. Missing masks stay null. Real addresses and adapter names are withheld. Local IDs follow existing interface selection and may change if the OS renames an interface. Saved virtual configuration applies before projection.

Sum represented_pc_count for simulated wired PCs. The expandable summary contributes zero, its 40 children contribute one each, and the remaining groups contribute 20, 30 and 15. Inventory length includes groups and infrastructure. Do not count it as physical machines.

## Measurements

- schema_version is 1.0. device.data_source is real_local or simulation. device.availability_status is online, unreachable, disabled or unknown. The server only knows administrative disablement for virtual devices. Enabled alone gives unknown.
- network.latency_ms is local probe latency or simulated incoming link latency. upload_mbps and download_mbps are selected interface TX and RX bytes per second multiplied by 8 / 1,000,000. throughput_mbps is their sum when both exist, or the modeled throughput on one incoming campus link. Avoid summing transit and endpoint links. packet_loss_percent and link_utilization_percent are available from simulated link diagnostics. A failed local ping does not establish a loss percentage.
- resources.cpu_cores counts physical or modeled cores. cpu_percent and ram_percent use 0–100. ram, swap and storage use integer fields ending in _total_bytes and _used_bytes. Storage covers the host system volume or modeled PC disk. uptime_seconds is a nonnegative integer. Percentages are finite and bounded, rates and latency finite and nonnegative. Invalid input is omitted as null or the sample becomes unavailable.
- resources.warnings is an array of informational notices. Local thresholds follow the dashboard (CPU 90%, RAM 85%, disk 90%, any used swap). Null means unavailable or incomplete with no known warning. The browser reuses resourceWarnings for virtual PCs. security_severity remains null regardless of utilization.
- probe describes availability and local latency. rates describes interface rates or simulated link metrics. resource_sample describes host or virtual PC resources. Each has measured_at_utc in ISO 8601 UTC and freshness of fresh, stale or unavailable. Never substitute request time for a missing cached measurement. At 10 seconds cached measurements become stale and values are suppressed. An expired cache discarded by the sampler, failed monitor, naive date or future date yields unavailable. Consumers retaining snapshots must recheck age. missing_metrics enumerates null fields under network and resources.
- The API supplies no live browser state. In the owning tab call sessionTelemetry(rows, {simulation, records, resources}) from frontend/src/services/integration.mjs with the bulk response and current App state (records is settings.records). This optional adapter uses existing models and timestamps the evaluation in UTC, including for a paused simulation. It leaves real rows untouched. Per-PC network shares are estimates and stay null. The logical group holds its shared link. Session results remain in memory with no upload or background polling.

## Example virtual telemetry response

```json
{
  "schema_version": "1.0",
  "device": {
    "device_id": "com-lab-pcs-01", "device_name": "PC-01", "device_type": "Workstation",
    "data_source": "simulation", "zone": "Computing", "faculty_id": "Computing",
    "lab_id": "com-lab-pcs", "parent_device_id": "com-lab-pcs",
    "ip_address": "192.168.31.10", "subnet_mask": "255.255.255.0", "vlan_id": 31,
    "availability_status": "unknown", "represented_pc_count": 1
  },
  "network": {
    "latency_ms": null, "throughput_mbps": null, "upload_mbps": null,
    "download_mbps": null, "packet_loss_percent": null, "link_utilization_percent": null
  },
  "resources": {
    "cpu_percent": null, "cpu_cores": null, "ram_total_bytes": null, "ram_used_bytes": null,
    "ram_percent": null, "swap_total_bytes": null, "swap_used_bytes": null,
    "storage_total_bytes": null, "storage_used_bytes": null, "uptime_seconds": null, "warnings": null
  },
  "probe": {"measured_at_utc": null, "freshness": "unavailable"},
  "rates": {"measured_at_utc": null, "freshness": "unavailable"},
  "resource_sample": {"measured_at_utc": null, "freshness": "unavailable"},
  "security_severity": null,
  "missing_metrics": [
    "network.latency_ms", "network.throughput_mbps", "network.upload_mbps", "network.download_mbps",
    "network.packet_loss_percent", "network.link_utilization_percent", "resources.cpu_percent",
    "resources.cpu_cores", "resources.ram_total_bytes", "resources.ram_used_bytes", "resources.ram_percent",
    "resources.swap_total_bytes", "resources.swap_used_bytes", "resources.storage_total_bytes",
    "resources.storage_used_bytes", "resources.uptime_seconds", "resources.warnings"
  ]
}
```

Example capabilities response

```json
{"schema_version":"1.0","stale_after_seconds":10,
 "real_local":["probe","interface_rates","host_resources"],
 "simulation":["inventory","configuration"],
 "browser_only":["virtual_network","lab_resources","simulation_availability"]}
```
