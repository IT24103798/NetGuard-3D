
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  getLinkCapacity,
  generateTrafficDemand,
  calculateBandwidth,
  calculateLinkQuality,
  buildTrafficSnapshot,
  getTrafficStatistics
} from "../src/lab/trafficSimulation.mjs";

import {
  buildSimulationTopology
} from "../src/lab/simulationTopology.mjs";


// Load the existing virtual university data
const campus = JSON.parse(
  readFileSync(
    new URL(
      "../src/lab/campus.json",
      import.meta.url
    ),
    "utf8"
  )
);


// Reusable virtual network snapshot
function createSnapshot(
  workload = "normal",
  failures = [],
  time = 0
) {

  const topology = buildSimulationTopology(
    campus.topology.nodes,
    campus.topology.links,
    failures,
    "core-switch"
  );

  return buildTrafficSnapshot(
    topology.nodes,
    topology.links,
    workload,
    time
  );

}


// Test 01 — Core backbone capacity
test("Core backbone capacity is 10000 Mbps", () => {

  const capacity = getLinkCapacity(
    { id: "core-switch", type: "Switch" },
    { id: "com-router", type: "Router" }
  );

  assert.equal(capacity, 10000);

});


// Test 02 — Wireless link capacity
test("Wireless link capacity is 300 Mbps", () => {

  const capacity = getLinkCapacity(
    { type: "Switch" },
    { type: "Access Point" }
  );

  assert.equal(capacity, 300);

});


// Test 03 — Normal traffic generation
test("Normal workload produces valid demand", () => {

  const demand = generateTrafficDemand({
    capacity: 1000,
    workload: "normal",
    time: 0
  });

  assert.equal(demand, 300);

});


// Test 04 — High traffic generation
test("High workload produces increased demand", () => {

  const demand = generateTrafficDemand({
    capacity: 1000,
    workload: "high",
    time: 0
  });

  assert.equal(demand, 815);

});


// Test 05 — Failed link traffic
test("Failed links generate zero traffic", () => {

  const demand = generateTrafficDemand({
    capacity: 1000,
    available: false
  });

  assert.equal(demand, 0);

});


// Test 06 — Disconnected link traffic
test("Disconnected links generate zero traffic", () => {

  const demand = generateTrafficDemand({
    capacity: 1000,
    reachable: false
  });

  assert.equal(demand, 0);

});


// Test 07 — Bandwidth utilization
test("Bandwidth utilization is calculated correctly", () => {

  const result = calculateBandwidth(1000, 815);

  assert.equal(result.utilizationPercent, 81.5);
  assert.equal(result.throughputMbps, 815);
  assert.equal(result.remainingCapacityMbps, 185);
  assert.equal(result.congestion, "moderate");

});


// Test 08 — Link capacity limit
test("Throughput cannot exceed link capacity", () => {

  const result = calculateBandwidth(1000, 1200);

  assert.equal(result.throughputMbps, 1000);
  assert.equal(result.utilizationPercent, 100);
  assert.equal(result.excessDemandMbps, 200);
  assert.equal(result.congestion, "congested");

});


// Test 09 — Invalid bandwidth inputs
test("Invalid bandwidth inputs are rejected", () => {

  assert.throws(
    () => calculateBandwidth(0, 100),
    RangeError
  );

  assert.throws(
    () => calculateBandwidth(1000, -100),
    RangeError
  );

});


// Test 10 — Latency increases under high load
test("High utilization increases simulated latency", () => {

  const normal = calculateLinkQuality({
    utilizationPercent: 30
  });

  const high = calculateLinkQuality({
    utilizationPercent: 95
  });

  assert.ok(high.latencyMs > normal.latencyMs);
  assert.ok(high.packetLossPercent > 0);

});


// Test 11 — Unavailable link quality
test("Unavailable links have no measurable latency", () => {

  const result = calculateLinkQuality({
    available: false
  });

  assert.equal(result.latencyMs, null);
  assert.equal(result.packetLossPercent, null);
  assert.equal(result.quality, "unreachable");

});


// Test 12 — Campus baseline
test("Normal campus has 27 reachable links", () => {

  const stats = getTrafficStatistics(
    createSnapshot("normal")
  );

  assert.equal(stats.totalLinks, 27);
  assert.equal(stats.activeLinks, 27);
  assert.equal(stats.normalLinks, 27);
  assert.equal(stats.failedLinks, 0);

});


// Test 13 — High workload
test("High workload increases network utilization", () => {

  const normal = getTrafficStatistics(
    createSnapshot("normal")
  );

  const high = getTrafficStatistics(
    createSnapshot("high")
  );

  assert.ok(
    high.averageUtilizationPercent >
    normal.averageUtilizationPercent
  );

  assert.ok(
    high.averageLatencyMs >
    normal.averageLatencyMs
  );

  assert.ok(high.congestedLinks > 0);

});


// Test 14 — Computing Lab Switch failure
test("Lab Switch failure disables two links", () => {

  const stats = getTrafficStatistics(
    createSnapshot(
      "normal",
      ["com-lab-switch"]
    )
  );

  assert.equal(stats.totalLinks, 27);
  assert.equal(stats.activeLinks, 25);
  assert.equal(stats.failedLinks, 2);

});


// Test 15 — Core Switch failure
test("Core Switch failure removes core reachability", () => {

  const stats = getTrafficStatistics(
    createSnapshot(
      "normal",
      ["core-switch"]
    )
  );

  assert.equal(stats.activeLinks, 0);
  assert.equal(stats.failedLinks, 4);
  assert.equal(stats.disconnectedLinks, 23);
  assert.equal(stats.totalThroughputMbps, 0);
  assert.equal(stats.averageLatencyMs, null);

});


// Test 16 — Multiple device failures
test("Multiple failures are handled correctly", () => {

  const stats = getTrafficStatistics(
    createSnapshot(
      "normal",
      ["core-switch", "com-lab-switch"]
    )
  );

  assert.equal(stats.activeLinks, 0);
  assert.equal(stats.failedLinks, 6);
  assert.equal(stats.disconnectedLinks, 21);

});


// Test 17 — Network recovery
test("Restoring devices restores network reachability", () => {

  const failed = getTrafficStatistics(
    createSnapshot("normal", ["core-switch"])
  );

  const restored = getTrafficStatistics(
    createSnapshot("normal", [])
  );

  assert.equal(failed.activeLinks, 0);
  assert.equal(restored.activeLinks, 27);
  assert.equal(restored.failedLinks, 0);

});


// Test 18 — Traffic changes over simulation time
test("Traffic demand changes with simulation time", () => {

  const first = createSnapshot("normal", [], 0);

  const second = createSnapshot("normal", [], 2);

  assert.notDeepEqual(
    first.map(link => link.throughputMbps),
    second.map(link => link.throughputMbps)
  );

});


// Test 19 — Link distribution consistency
test("Link distribution accounts for every link", () => {

  const stats = getTrafficStatistics(
    createSnapshot(
      "high",
      ["com-lab-switch"]
    )
  );

  const countedLinks =
    stats.normalLinks +
    stats.moderateLinks +
    stats.congestedLinks +
    stats.disconnectedLinks +
    stats.failedLinks;

  assert.equal(countedLinks, stats.totalLinks);

});


// Test 20 — Empty network
test("Empty network statistics are handled safely", () => {

  const stats = getTrafficStatistics([]);

  assert.equal(stats.totalLinks, 0);
  assert.equal(stats.activeLinks, 0);
  assert.equal(stats.totalThroughputMbps, 0);
  assert.equal(stats.averageLatencyMs, null);
  assert.equal(stats.averageUtilizationPercent, null);

});
