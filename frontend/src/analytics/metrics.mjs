// Current simulation only. No wall clock, history, requests or independent traffic model.
import { campusGraph } from "../lab/configuredTopology.mjs";
import { getSimulationStats } from "../lab/simulationTopology.mjs";
import { buildTrafficSnapshot, getLinkCapacity, getTrafficStatistics } from "../lab/trafficSimulation.mjs";

const endpointTypes = new Set(["Workstation", "Laptop", "Server"]);
const key = link => link.source + ">" + link.target;
const valid = (n, max = Infinity) => Number.isFinite(n) && n >= 0 && n <= max;
const sum = (rows, field) => {
  const total = rows.reduce((acc, row) => acc + row[field], 0);
  return valid(total) ? Number(total.toFixed(2)) : null;
};

function availability(nodes) {
  function wired(scope) {
    const total = scope.reduce((n, device) =>
      n + (device.type === "Workstation" ? device.device_count ?? 1 : 0), 0);
    const affected = getSimulationStats({nodes: scope, links: []}).affectedPCs;
    return {total, reachable: total - affected, affected};
  }
  const servers = nodes.filter(n => n.zone === "Server Room" && n.type === "Server");
  return {
    wiredPCs: wired(nodes),
    computingPCs: wired(nodes.filter(n => n.zone === "Computing")),
    engineeringPCs: wired(nodes.filter(n => n.zone === "Engineering")),
    labPCs: wired(nodes.filter(n => n.id === "com-lab-pcs")),
    servers: {total: servers.length, reachable: servers.filter(n => n.networkReachable).length}
  };
}

// Eligibility comes from the effective graph, even when a measurement is missing.
function diagnostic(link, nodes, sample) {
  const from = nodes.get(link.source);
  const to = nodes.get(link.target);
  const capacityMbps = getLinkCapacity(from, to);
  const available = Boolean(link.available && from.deviceAvailable && to.deviceAvailable);
  const reachable = Boolean(available && from.networkReachable && to.networkReachable);
  const row = {
    source: link.source, target: link.target, zone: to.zone,
    endpoint: endpointTypes.has(to.type), capacityMbps, available, reachable,
    state: "missing", reason: "Missing snapshot",
    demandMbps: null, throughputMbps: null, utilizationPercent: null,
    latencyMs: null, packetLossPercent: null, trafficStatus: null
  };
  if (!sample) return row;

  if (!reachable) {
    const cause = [from, to].find(n => !n.deviceAvailable) ??
      [from, to].find(n => n.mismatch);
    return {...row, state: available ? "disconnected" : "unavailable",
      reason: cause?.reason ?? "Upstream disconnection", demandMbps: 0, throughputMbps: 0};
  }

  const { demandMbps, throughputMbps, utilizationPercent, latencyMs, packetLossPercent } = sample;
  if (!sample.available || !sample.reachable || sample.capacityMbps !== capacityMbps ||
      !valid(demandMbps) || !valid(throughputMbps, Math.min(capacityMbps, demandMbps)) ||
      !valid(utilizationPercent, 100)) return row;

  return {
    ...row, state: demandMbps === 0 ? "idle" : "active", reason: to.reason ?? "Online",
    demandMbps, throughputMbps, utilizationPercent,
    latencyMs: valid(latencyMs) ? latencyMs : null,
    packetLossPercent: demandMbps > 0 && valid(packetLossPercent, 100) ? packetLossPercent : null,
    trafficStatus: sample.trafficStatus
  };
}

function summarize(rows) {
  const connected = rows.filter(r => r.reachable);
  const measured = connected.filter(r => r.state !== "missing");
  const complete = rows.length > 0 && rows.every(r => r.state !== "missing");
  const stats = getTrafficStatistics(measured);
  return {
    totalLinks: rows.length,
    activeLinks: measured.filter(r => r.state === "active").length,
    idleLinks: measured.filter(r => r.state === "idle").length,
    connectedLinks: connected.length,
    disconnectedLinks: rows.length - connected.length,
    unavailableLinks: rows.filter(r => !r.available).length,
    isolatedLinks: rows.filter(r => r.available && !r.reachable).length,
    designedCapacityMbps: sum(rows, "capacityMbps"),
    activeCapacityMbps: sum(connected, "capacityMbps"),
    complete, stats
  };
}

export function summarizeEndpoints(endpoints) {
  const {complete, stats, ...scope} = summarize(endpoints);
  return {
    ...scope, scope: "modeled endpoint links", complete,
    demandMbps: complete ? sum(endpoints, "demandMbps") : null,
    throughputMbps: complete ? stats.totalThroughputMbps : null,
    weightedUtilizationPercent: complete ? stats.weightedUtilizationPercent : null,
    averageLatencyMs: valid(stats.averageLatencyMs) ? stats.averageLatencyMs : null,
    averagePacketLossPercent: stats.averagePacketLossPercent
  };
}

/**
 * Read an effective logical campus graph and its full buildTrafficSnapshot result.
 * Missing traffic leaves connectivity and design capacity known. Do not pass the
 * expanded room graph: its child links are represented by one campus access link.
 */
export function summarizeAnalytics(topology, traffic, simulation = {}) {
  if (topology.nodes.some(n => n.group_id === "com-lab-pcs")) {
    throw new TypeError("Expected logical campus topology without individual room links");
  }
  const nodes = new Map(topology.nodes.map(n => [n.id, n]));
  const samples = new Map((traffic ?? []).filter(Boolean).map(row => [key(row), row]));
  const links = topology.links.map(link => diagnostic(link, nodes, samples.get(key(link))));
  const endpoints = links.filter(r => r.endpoint);
  const {complete: allComplete, stats: allStats, ...network} = summarize(links);
  const ranked = links.filter(r => r.utilizationPercent !== null)
    .sort((a,b) => b.utilizationPercent - a.utilizationPercent);

  return {
    source: "simulation",
    epoch: valid(simulation.epoch) ? simulation.epoch : null,
    elapsedSeconds: valid(simulation.time) ? simulation.time : null,
    workload: simulation.workload ?? null,
    endpoint: summarizeEndpoints(endpoints),
    diagnostics: {
      ...network, complete: allComplete,
      congestedLinks: allComplete ? allStats.congestedLinks : null,
      maxUtilizationPercent: allComplete ? ranked[0]?.utilizationPercent ?? null : null,
      highestUtilizationLinks: allComplete ? ranked.slice(0, 5).map(key) : []
    },
    availability: availability(topology.nodes),
    links
  };
}

// Generate once in campus order: demand depends on the original link index.
export function buildAnalyticsSnapshot(simulation, records = {}) {
  const topology = campusGraph(undefined, simulation.failedDevices, records);
  const traffic = buildTrafficSnapshot(topology.nodes, topology.links, simulation.workload, simulation.time);
  return summarizeAnalytics(topology, traffic, simulation);
}
