// Enrich the API's virtual rows inside the owning browser session only.
import { inventory } from "../analytics/breakdowns.mjs";
import { buildAnalyticsSnapshot } from "../analytics/metrics.mjs";
import { labResources } from "../resources/resourceModel.mjs";

export function sessionTelemetry(rows, {simulation, records, resources}) {
  const nodes = inventory(simulation.failedDevices, records);
  const byId = new Map(nodes.map(node => [node.id, node]));
  const lab = labResources(nodes.filter(node => node.group_id === "com-lab-pcs"),
    simulation.time, resources.workload, resources.overrides);
  const pcs = new Map(lab.devices.map(pc => [pc.id, pc]));
  const analytics = buildAnalyticsSnapshot(simulation, records);
  const links = new Map(analytics.links.map(link => [link.target, link]));
  const stamp = {measured_at_utc:new Date().toISOString(), freshness:"fresh"};

  return rows.map(row => {
    if (row.device.data_source !== "simulation" || row.schema_version !== "1.0") return row;
    const id = row.device.device_id;
    const node = byId.get(id);
    const pc = pcs.get(id);
    const link = links.get(id);
    const result = structuredClone(row);
    if (node) {
      Object.assign(result.device, {device_name:node.name, ip_address:node.ip,
        subnet_mask:node.subnet_mask ?? null, vlan_id:node.vlan,
        availability_status:node.enabled === false ? "disabled" :
          node.networkReachable ? "online" : "unreachable"});
      result.probe = {...stamp};
    }
    // Keep shared link measurements on the logical group.
    if (link && link.state !== "missing") {
      result.rates = {...stamp};
      Object.assign(result.network, {latency_ms:link.latencyMs,
        throughput_mbps:link.throughputMbps, packet_loss_percent:link.packetLossPercent,
        link_utilization_percent:link.utilizationPercent});
    }
    if (pc) {
      result.resource_sample = {...stamp};
      Object.assign(result.resources, {cpu_percent:pc.cpuPercent, cpu_cores:pc.cores,
        ram_total_bytes:pc.ramBytes, ram_used_bytes:pc.ramUsedBytes, ram_percent:pc.ramPercent,
        swap_total_bytes:pc.swapBytes, swap_used_bytes:pc.swapUsedBytes,
        storage_total_bytes:pc.storageBytes, storage_used_bytes:pc.storageUsedBytes,
        warnings:pc.warnings});
    }
    result.missing_metrics = ["network", "resources"].flatMap(section =>
      Object.keys(result[section]).filter(key => result[section][key] == null)
        .map(key => section + "." + key));
    return result;
  });
}
