
import test from "node:test";

import assert from "node:assert/strict";

import {

  initialSimulation,

  simulationReducer,

  advanceTime,

  getMarkerCount

} from "../src/lab/simulation.mjs";

import {

  buildSimulationTopology,

  getSimulationStats

} from "../src/lab/simulationTopology.mjs";


// Small virtual network test fixture
const nodes = [

  { id: "core-switch", status: "online" },

  { id: "com-router", status: "online" },

  { id: "com-lab-switch", status: "online" },

  { id: "com-lab-pcs-01", status: "online" },

  { id: "eng-router", status: "online" },

  { id: "dns-server", status: "online" }

];

const links = [

  {
    source: "core-switch",
    target: "com-router"
  },

  {
    source: "com-router",
    target: "com-lab-switch"
  },

  {
    source: "com-lab-switch",
    target: "com-lab-pcs-01"
  },

  {
    source: "core-switch",
    target: "eng-router"
  },

  {
    source: "core-switch",
    target: "dns-server"
  }

];


// Test 1 - Pause and resume
test("Pause and resume", () => {

  const paused = simulationReducer(

    initialSimulation(),

    { type: "pause" }

  );

  assert.equal(paused.running, false);

  const resumed = simulationReducer(

    paused,

    { type: "resume" }

  );

  assert.equal(resumed.running, true);

});


// Test 2 - Simulation speed
test("Speed control", () => {

  const state = simulationReducer(

    initialSimulation(),

    { type: "speed", value: 3 }

  );

  assert.equal(state.speed, 3);

});


// Test 3 - Workload settings
test("High workload increases markers", () => {

  assert.equal(getMarkerCount("normal"), 2);

  assert.equal(getMarkerCount("high"), 4);

});


// Test 4 - Paused clock
test("Paused simulation freezes time", () => {

  const state = {

    ...initialSimulation(),

    running: false

  };

  assert.equal(

    advanceTime(5, 0.01, state),

    5

  );

});


// Test 5 - Multiple device failures
test("Multiple virtual failures", () => {

  let state = initialSimulation();

  state = simulationReducer(state, {

    type: "fail-device",

    deviceId: "com-router"

  });

  state = simulationReducer(state, {

    type: "fail-device",

    deviceId: "dns-server"

  });

  assert.equal(state.failedDevices.length, 2);

});


// Test 6 - Router failure and reachability
test("Computing router failure disconnects its branch", () => {

  const topology = buildSimulationTopology(

    nodes,

    links,

    ["com-router"]

  );

  const pc = topology.nodes.find(

    node => node.id === "com-lab-pcs-01"

  );

  const engineering = topology.nodes.find(

    node => node.id === "eng-router"

  );

  assert.equal(pc.deviceAvailable, true);

  assert.equal(pc.networkReachable, false);

  assert.equal(engineering.networkReachable, true);

});


// Test 7 - Core switch failure
test("Core switch failure removes core reachability", () => {

  const topology = buildSimulationTopology(

    nodes,

    links,

    ["core-switch"]

  );

  const stats = getSimulationStats(topology);

  assert.equal(stats.reachableNodes, 0);

  assert.equal(stats.failedNodes, 1);

});


// Test 8 - Individual PC failure
test("Individual PC failure", () => {

  const topology = buildSimulationTopology(

    nodes,

    links,

    ["com-lab-pcs-01"]

  );

  const pc = topology.nodes.find(

    node => node.id === "com-lab-pcs-01"

  );

  assert.equal(pc.deviceAvailable, false);

  assert.equal(pc.networkReachable, false);

});


// Test 9 - Restore device
test("Restore failed virtual device", () => {

  const state = {

    ...initialSimulation(),

    failedDevices: ["com-router"]

  };

  const restored = simulationReducer(state, {

    type: "restore-device",

    deviceId: "com-router"

  });

  assert.equal(restored.failedDevices.length, 0);

  const topology = buildSimulationTopology(

    nodes,

    links,

    restored.failedDevices

  );

  assert.equal(

    getSimulationStats(topology).reachableNodes,

    nodes.length

  );

});


// Test 10 - Reset simulation
test("Reset restores default settings", () => {

  const state = {

    ...initialSimulation(),

    speed: 5,

    workload: "high",

    visible: false,

    failedDevices: ["core-switch"]

  };

  const reset = simulationReducer(

    state,

    { type: "reset" }

  );

  assert.equal(reset.speed, 1);

  assert.equal(reset.workload, "normal");

  assert.equal(reset.visible, true);

  assert.equal(reset.running, false);

  assert.equal(reset.failedDevices.length, 0);

});
