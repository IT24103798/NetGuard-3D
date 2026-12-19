import campus from "../lab/campus.json" with { type: "json" };
import { inventory } from "../analytics/breakdowns.mjs";

const GiB = 2 ** 30;
const hardware = Object.freeze({
  cores: 4, ramBytes: 8 * GiB, swapBytes: 4 * GiB, storageBytes: 256 * GiB
});

// Educational accounting only. All byte amounts are numbers, never buffers.
export function allocateMemory(demandGiB) {
  if (!Number.isFinite(demandGiB) || demandGiB < 0 ||
      !Number.isInteger(demandGiB * 1024) || !Number.isSafeInteger(demandGiB * GiB)) {
    throw new RangeError("Demand must be nonnegative GiB in whole MiB increments");
  }
  const requestedBytes = demandGiB * GiB;
  const ramUsedBytes = Math.min(requestedBytes, hardware.ramBytes);
  const swapUsedBytes = Math.min(requestedBytes - ramUsedBytes, hardware.swapBytes);
  return {requestedBytes, ramUsedBytes, swapUsedBytes,
    unallocatedBytes: requestedBytes - ramUsedBytes - swapUsedBytes};
}

export function labInventory(failures, records) {
  const nodes = new Map(inventory(failures, records).map(node => [node.id, node]));
  return campus.computing.computers.map(pc => nodes.get(pc.id));
}

const profiles = {
  normal: {cpuMin:15, cpuRange:30, memoryMin:2, memoryRange:3},
  high: {cpuMin:65, cpuRange:30, memoryMin:7, memoryRange:4}
};

export function validDemand(value) {
  return Number.isFinite(value) && value >= 0 && value <= 16 && Number.isInteger(value * 2);
}

export function resourceWarnings(pc) {
  const warnings = [];
  if (pc.active) {
    if (pc.cpuPercent >= 90) warnings.push("High CPU");
    if (pc.ramPercent >= 85) warnings.push("High RAM");
    if (pc.swapUsedBytes > 0) warnings.push("Swap in use");
    if (pc.unallocatedBytes > 0) warnings.push("Insufficient modeled memory");
  }
  if (pc.storageUsedBytes >= pc.storageBytes * 0.9) warnings.push("Low storage");
  return warnings;
}

export function labResources(nodes, time, workload = "normal", overrides = {}) {
  if (!Object.hasOwn(profiles, workload) || !Number.isFinite(time) || time < 0) {
    throw new RangeError("Invalid resource profile or simulation time");
  }
  const profile = profiles[workload];
  const devices = nodes.map(node => {
    const index = Number(node.id.split("-").at(-1));
    const factor = (1 + Math.sin(time / 15 + index)) / 2;
    // A missing network path does not stop local computation.
    const active = node.deviceAvailable;
    const automaticGiB = Math.round((profile.memoryMin + profile.memoryRange * factor) * 1024) / 1024;
    const manualGiB = overrides[node.id] ?? null;
    if (manualGiB !== null && !validDemand(manualGiB)) throw new RangeError("Invalid manual demand");
    const memory = allocateMemory(active ? manualGiB ?? automaticGiB : 0);
    const pc = {
      manualGiB, automaticGiB,
      source:"simulation", id:node.id, name:node.name, ip:node.ip, vlan:node.vlan,
      active, reachable:node.networkReachable, reason:node.reason,
      ...hardware, ...memory,
      cpuPercent:active ? profile.cpuMin + profile.cpuRange * factor : 0,
      ramPercent:100 * memory.ramUsedBytes / hardware.ramBytes,
      storageUsedBytes:(48 + 4 * (index - 1)) * GiB
    };
    return {...pc, warnings:resourceWarnings(pc)};
  });

  const sum = key => devices.reduce((total, pc) => total + pc[key], 0);
  const active = devices.filter(pc => pc.active).length;
  const activeRamBytes = active * hardware.ramBytes;
  const ramUsedBytes = sum("ramUsedBytes");
  return {
    source:"simulation", workload, devices, total:devices.length, active,
    warningCount:devices.filter(pc => pc.warnings.length).length,
    unallocatedBytes:sum("unallocatedBytes"),
    reachable:devices.filter(pc => pc.reachable).length,
    cores:sum("cores"), activeCores:active * hardware.cores,
    ramBytes:sum("ramBytes"), swapBytes:sum("swapBytes"),
    memoryBytes:sum("ramBytes") + sum("swapBytes"), storageBytes:sum("storageBytes"),
    averageCpuPercent:active ? sum("cpuPercent") / active : null,
    activeRamBytes, ramUsedBytes, ramAvailableBytes:activeRamBytes - ramUsedBytes,
    activeSwapBytes:active * hardware.swapBytes, swapUsedBytes:sum("swapUsedBytes"),
    storageUsedBytes:sum("storageUsedBytes")
  };
}

export function searchDevices(devices, query) {
  const term = query.trim().toLowerCase();
  return devices.filter(pc => [pc.name, pc.id, pc.ip].some(value =>
    value?.toLowerCase().includes(term)));
}
