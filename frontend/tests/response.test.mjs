import test from "node:test";
import assert from "node:assert/strict";
import campus from "../src/lab/campus.json" with {type:"json"};
import {combineTopology} from "../src/services/labApi.js";
import {configuredGraph,campusGraph} from "../src/lab/configuredTopology.mjs";
import {buildTrafficSnapshot} from "../src/lab/trafficSimulation.mjs";
import {initialSimulation,simulationReducer} from "../src/lab/simulation.mjs";

for(const resulting of ["restricted","isolated"]) test(resulting+" survives reset and suspends only selected PC traffic",()=>{
  const id="com-lab-pcs-40";
  const records={responseStates:{[id]:{resulting}}};
  const simulation=simulationReducer(initialSimulation(),{type:"reset",records,timestamp:1});
  const graph=configuredGraph(combineTopology(campus.topology),simulation.failedDevices,records);
  const pc=graph.nodes.find(n=>n.id===id);
  assert.equal(pc.deviceAvailable,true);
  assert.equal(pc.networkReachable,false);
  const links=buildTrafficSnapshot(graph.nodes,graph.links,simulation.workload,1);
  assert.equal(links.find(l=>l.target===id).throughputMbps,0);
  assert.ok(links.find(l=>l.target==="com-lab-pcs-39").throughputMbps>0);
  assert.equal(campusGraph(undefined,[],records).nodes.find(n=>n.id==="com-lab-pcs").reachablePCs,39);
  records.responseStates[id].resulting="normal";
  assert.equal(campusGraph(undefined,[],records).nodes.find(n=>n.id==="com-lab-pcs").reachablePCs,40);
  assert.equal(campusGraph(undefined,[id],records).nodes.find(n=>n.id==="com-lab-pcs").reachablePCs,39);
});
