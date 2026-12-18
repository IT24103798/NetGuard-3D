import test from "node:test";
import assert from "node:assert/strict";
import campus from "../src/lab/campus.json" with { type: "json" };
import { buildAnalyticsSnapshot, summarizeAnalytics } from "../src/analytics/metrics.mjs";
import { campusGraph } from "../src/lab/configuredTopology.mjs";
import { initialSimulation } from "../src/lab/simulation.mjs";
import { buildTrafficSnapshot, calculateBandwidth, calculateLinkQuality } from "../src/lab/trafficSimulation.mjs";

const sim = initialSimulation();
const graph = campusGraph();
const raw = buildTrafficSnapshot(graph.nodes, graph.links, sim.workload, sim.time);
const normal = buildAnalyticsSnapshot(sim);
const link = (snapshot, target) => snapshot.links.find(row => row.target === target);
const outage = (...failedDevices) => buildAnalyticsSnapshot({...sim, failedDevices});

function configured(id, patch) {
  const n = [...campus.topology.nodes, ...campus.computing.computers].find(n => n.id === id);
  return buildAnalyticsSnapshot(sim, {
    [id]: {device_id: id, name: n.name, enabled: true, ip_address: n.ip,
      subnet_mask: n.subnet_mask ?? null, vlan_id: n.vlan, ...patch}
  });
}

function synthetic(percent) {
  return summarizeAnalytics(graph, raw.map(row => {
    const b = calculateBandwidth(row.capacityMbps, row.capacityMbps * percent / 100);
    return {...row, ...b, ...calculateLinkQuality(b), trafficStatus: b.congestion};
  }));
}

test("logical campus preserves 28 nodes and all 27 ordered diagnostic links", () => {
  assert.equal(graph.nodes.length, 28);
  assert.equal(normal.diagnostics.totalLinks, 27);
  assert.deepEqual(normal.links.map(r => [r.source,r.target]),
    campus.topology.links.map(r => [r.source,r.target]));
  assert.equal(normal.diagnostics.designedCapacityMbps, 60200);
});

test("11 endpoint links use stable roles even after a server rename", () => {
  const renamed = configured("web-server", {name: "Switch"});
  assert.deepEqual(renamed, normal);
  const endpoints = renamed.links.filter(r => r.endpoint);
  assert.equal(endpoints.length, 11);
  for (const [zone,count] of [["Computing",3],["Engineering",3],["Server Room",5]]) {
    assert.equal(endpoints.filter(r => r.zone === zone).length, count);
  }
});

test("normal time-zero reference excludes repeated transit throughput", () => {
  const e = normal.endpoint;
  assert.equal(e.activeLinks, 11);
  assert.equal(e.designedCapacityMbps, 9600);
  assert.equal(e.demandMbps, 2780.15);
  assert.equal(e.throughputMbps, 2780.15);
  assert.equal(e.weightedUtilizationPercent, 28.96);
  assert.equal(e.averageLatencyMs, 2.57);
  assert.equal(e.averagePacketLossPercent, 0);
  assert.ok(raw.reduce((n,r) => n + r.throughputMbps, 0) > e.throughputMbps);
  assert.equal(normal.diagnostics.throughputMbps, undefined);
});

test("high workload preserves loss, ranked links and congestion", () => {
  const s = buildAnalyticsSnapshot({...sim, workload: "high"});
  assert.equal(s.endpoint.throughputMbps, 7714.14);
  assert.equal(s.endpoint.averagePacketLossPercent, 0.88);
  assert.equal(s.diagnostics.congestedLinks, 12);
  assert.equal(s.diagnostics.maxUtilizationPercent, 98);
  assert.equal(s.diagnostics.highestUtilizationLinks[0], "com-switch>com-lab-switch");
});

test("epoch and elapsed time are deterministic with no input mutation", () => {
  const state = {...sim, epoch: 3, time: 17};
  const before = structuredClone([state, graph, raw, campus]);
  const a = buildAnalyticsSnapshot(state);
  assert.deepEqual(a, buildAnalyticsSnapshot(state));
  assert.deepEqual([a.source,a.epoch,a.elapsedSeconds,a.workload], ["simulation",3,17,"normal"]);
  assert.notEqual(a.endpoint.demandMbps, normal.endpoint.demandMbps);
  assert.deepEqual(summarizeAnalytics(graph, raw, sim), normal);
  assert.deepEqual([state, graph, raw, campus], before);
});

test("filtering retains original link-index demand and matches samples by identity", () => {
  const reordered = summarizeAnalytics(graph, [...raw].reverse());
  for (const r of normal.links.filter(row => row.endpoint)) {
    assert.equal(r.demandMbps, raw.find(x => x.target === r.target).demandMbps);
    assert.deepEqual(link(reordered, r.target), r);
  }
});

for (const [load,status] of [[0,"normal"],[59.99,"normal"],[60,"moderate"],
  [84.99,"moderate"],[85,"congested"],[100,"congested"],[120,"congested"]]) {
  test("synthetic offered load " + load + "% preserves thresholds and bounds", () => {
    const s = synthetic(load);
    assert.equal(s.diagnostics.congestedLinks, status === "congested" ? 27 : 0);
    for (const r of s.links) {
      assert.equal(r.trafficStatus, status);
      assert.equal(r.utilizationPercent, Math.min(100,load));
      assert.ok(r.latencyMs >= 2 && r.latencyMs <= 52);
      if (load) assert.ok(Number.isFinite(r.packetLossPercent) &&
        r.packetLossPercent >= 0 && r.packetLossPercent <= 100);
      assert.equal(r.throughputMbps, Math.min(r.capacityMbps, r.demandMbps));
    }
  });
}

test("overload caps throughput once without deducting loss again", () => {
  const e = synthetic(120).endpoint;
  assert.ok(e.averagePacketLossPercent > 0);
  assert.equal(e.throughputMbps, 9600);
  assert.equal(e.weightedUtilizationPercent, 100);
});

test("idle observations retain zeros and base latency with no loss sample", () => {
  const e = synthetic(0).endpoint;
  assert.deepEqual([e.idleLinks,e.activeLinks,e.throughputMbps,e.weightedUtilizationPercent,
    e.averageLatencyMs,e.averagePacketLossPercent], [11,0,0,0,2,null]);
});

test("missing snapshot retains capacity without inventing traffic", () => {
  const s = summarizeAnalytics(graph, null);
  assert.equal(s.endpoint.activeCapacityMbps, 9600);
  assert.equal(s.endpoint.throughputMbps, null);
  assert.equal(s.diagnostics.congestedLinks, null);
  assert.ok(s.links.every(r => r.state === "missing" && r.demandMbps === null));
});

test("partial coverage excludes absent or invalid observations from averages", () => {
  const row = raw.find(r => r.target === "web-server");
  const s = summarizeAnalytics(graph, [null, row, {...raw[0], demandMbps: Infinity}]);
  assert.equal(s.endpoint.averageLatencyMs, row.latencyMs);
  assert.equal(s.endpoint.throughputMbps, null);
  const bad = summarizeAnalytics(graph, [{...row, latencyMs: NaN, packetLossPercent: -1}]);
  assert.equal(bad.endpoint.averageLatencyMs, null);
  assert.equal(bad.endpoint.averagePacketLossPercent, null);
});

test("wired counts include the 40 individual lab PCs exactly once", () => {
  const a = normal.availability;
  assert.deepEqual(a.wiredPCs, {total:105, reachable:105, affected:0});
  assert.deepEqual([a.computingPCs.total,a.engineeringPCs.total,a.labPCs.total,a.servers.total],
    [60,45,40,5]);
  assert.throws(() => summarizeAnalytics({...graph,
    nodes: [...graph.nodes,...campus.computing.computers]}, raw), /logical campus/);
});

test("disabled lab PC scales aggregate demand and counts one affected PC", () => {
  const s = configured("com-lab-pcs-01", {enabled:false});
  assert.equal(s.availability.wiredPCs.reachable, 104);
  assert.equal(s.availability.labPCs.reachable, 39);
  assert.equal(link(s,"com-lab-pcs").demandMbps, 345.01);
});

test("administrative disable and temporary failure retain distinct reasons", () => {
  assert.equal(link(configured("web-server",{enabled:false}),"web-server").reason,
    "Administratively disabled");
  assert.equal(link(outage("web-server"),"web-server").reason,"Simulated device failure");
});

for (const [id,count] of [["com-lab-switch",40],["com-router",60],["eng-router",45],["core-switch",105]]) {
  test(id + " outage excludes disconnected capacity and quality", () => {
    const s = outage(id);
    assert.equal(s.availability.wiredPCs.affected, count);
    const e = s.endpoint;
    const active = s.links.filter(r => r.endpoint && r.reachable);
    const capacity = active.reduce((n,r) => n + r.capacityMbps,0);
    assert.equal(e.activeCapacityMbps, capacity);
    assert.ok(capacity < e.designedCapacityMbps);
    assert.equal(e.weightedUtilizationPercent, capacity ?
      Number((100 * e.throughputMbps / capacity).toFixed(2)) : null);
    assert.equal(e.averageLatencyMs, active.length ?
      Number((active.reduce((n,r) => n + r.latencyMs,0) / active.length).toFixed(2)) : null);
    for (const r of s.links.filter(row => !row.reachable)) {
      assert.deepEqual([r.throughputMbps,r.utilizationPercent,r.latencyMs,r.packetLossPercent],
        [0,null,null,null]);
    }
  });
}

test("core failure separates unavailable links from upstream isolation", () => {
  const s = outage("core-switch");
  assert.equal(s.diagnostics.unavailableLinks, 4);
  assert.equal(s.diagnostics.isolatedLinks, 23);
  assert.equal(link(s,"web-server").reason,"Upstream disconnection");
  assert.equal(s.endpoint.throughputMbps, 0);
  assert.equal(s.diagnostics.maxUtilizationPercent, null);
});

test("overlapping failures count the same PCs once", () => {
  assert.equal(outage("com-router","com-lab-switch","com-lab-pcs-01").availability.wiredPCs.affected,60);
});

for (const [patch,reason] of [[{vlan_id:99},"VLAN"],[{ip_address:"192.168.99.10"},"IP subnet"],
  [{subnet_mask:"255.255.0.0"},"subnet mask"]]) {
  test(reason + " mismatch blocks server traffic", () => {
    const s = configured("web-server",patch);
    assert.equal(s.availability.servers.reachable,4);
    const r = link(s,"web-server");
    assert.equal(r.reason,"Virtual configuration mismatch: " + reason);
    assert.equal(r.throughputMbps,0);
  });
}
