import test from "node:test";
import assert from "node:assert/strict";
import campus from "../src/lab/campus.json" with {type:"json"};
import { combineTopology } from "../src/services/labApi.js";
import { campusGraph, configuredGraph } from "../src/lab/configuredTopology.mjs";
import { analyze, preview } from "../src/lab/failureAnalysis.mjs";
import { initialSimulation, simulationReducer } from "../src/lab/simulation.mjs";
import { buildTrafficSnapshot, getTrafficStatistics } from "../src/lab/trafficSimulation.mjs";

const group = "com-lab-pcs";
const pc = group + "-01";
const combined = combineTopology(campus.topology);
const find = (graph, id) => graph.nodes.find(n => n.id === id);
function record(id, patch) {
  const n = find(combined, id);
  return {device_id:id, name:n.name, ip_address:n.ip, vlan_id:n.vlan,
    subnet_mask:n.subnet_mask ?? null, enabled:true, ...patch};
}
const off = (...ids) => Object.fromEntries(ids.map(id => [id,record(id,{enabled:false})]));
function traffic(records, failures = []) {
  const graph = campusGraph(undefined, failures, records);
  return buildTrafficSnapshot(graph.nodes,graph.links);
}

test("default model preserves topology, PC count, identity and positions", () => {
  const before = structuredClone(campus);
  const graph = campusGraph();
  assert.equal(graph.nodes.length,28);
  assert.equal(graph.links.length,27);
  assert.equal(graph.nodes.reduce((n,d)=>n+(d.type==="Workstation"?d.device_count:0),0),105);
  assert.equal(find(graph,group).reachablePCs,40);
  assert.equal(combined.nodes.length,67);
  assert.equal(combined.links.length,66);
  assert.equal(new Set(combined.nodes.map(n=>n.id)).size,67);
  assert.equal(analyze().computers,0);
  assert.ok(traffic({}).every(l=>l.reachable && l.demandScale===1));
  campusGraph(undefined,["com-router"],off(pc));
  assert.deepEqual(campus,before);
});

test("one PC disabled leaves 39 online and one partial group", () => {
  const records = off(pc);
  const room = configuredGraph(combined, [], records);
  assert.equal(find(room,pc).reason,"Administratively disabled");
  assert.equal(room.nodes.filter(n=>!n.networkReachable).length,1);
  assert.equal(room.links.filter(l=>!l.available).length,1);
  const summary = find(campusGraph(undefined,[],records),group);
  assert.equal(summary.partial,true);
  assert.equal(summary.reachablePCs,39);
  const state = analyze([],records);
  assert.equal(state.computers,1);
  assert.equal(state.affectedZones[0].status,"Partial");
  assert.equal(state.failedNodes,0);
  assert.equal(state.affected.length,1);
  assert.equal(preview([], "computing", [], records).computers,60);
});

test("individual failures and multiple disabled PCs are counted once",()=>{
  const records=off(pc, group+"-40");
  assert.equal(analyze([pc,group+"-02"],records).computers,3);
  assert.equal(analyze([group],records).computers,40);
  const all=off(...campus.computing.computers.map(n=>n.id));
  assert.equal(find(campusGraph(undefined,[],all),group).deviceAvailable,false);
  assert.equal(analyze([],all).computers,40);
  assert.equal(traffic(all).find(l=>l.target===group).throughputMbps,0);
});

for (const [id,count] of [["com-lab-switch",40],["com-router",60],["eng-router",45],["core-switch",105]]) {
  test(id+" has matching administrative and simulated downstream impact",()=>{
    const disabled=analyze([],off(id));
    assert.equal(disabled.computers,count);
    assert.equal(disabled.failedNodes,0);
    assert.equal(disabled.disabledNodes,1);
    assert.equal(analyze([id]).computers,count);
    const room=configuredGraph(combined,[],off(id));
    const lost=room.nodes.filter(n=>n.group_id && !n.networkReachable);
    assert.equal(lost.length,id==="eng-router"?0:40);
    assert.ok(lost.every(n=>n.reason==="Upstream disconnection" && n.deviceAvailable));
  });
}

test("overlapping campus, faculty, switch and PC outages cap at 105",()=>{
  const state=analyze(["core-switch","com-router","com-lab-switch",pc],off(pc,"eng-router"));
  assert.equal(state.computers,105);
  assert.equal(state.zones.reduce((a,z)=>a+z.computers,0),105);
  assert.equal(state.reachableLinks,0);
  assert.equal(getTrafficStatistics(traffic(off("core-switch"))).totalThroughputMbps,0);
});

for (const patch of [{vlan_id:32},{ip_address:"192.168.32.88"},{subnet_mask:"255.255.255.128"}]) {
  test("access mismatch and restoration "+JSON.stringify(patch),()=>{
    const records={[pc]:record(pc,patch)};
    const n=find(configuredGraph(combined,[],records),pc);
    assert.equal(n.deviceAvailable,true);
    assert.equal(n.networkReachable,false);
    assert.match(n.reason,/configuration mismatch/);
    assert.equal(analyze([],records).computers,1);
    assert.equal(find(configuredGraph(combined,[],{}),pc).reason,"Online");
  });
}

test("valid address changes and switch management settings do not alter access VLANs",()=>{
  const sw="com-lab-switch";
  const records={[pc]:record(pc,{ip_address:"192.168.31.90",name:"Desk"}),
    [sw]:record(sw,{vlan_id:300,ip_address:"10.9.0.1"})};
  const room=configuredGraph(combined,[],records);
  assert.equal(find(room,pc).name,"Desk");
  assert.equal(find(room,pc).ip,"192.168.31.90");
  assert.equal(analyze([],records).computers,0);
  assert.equal(find(room,sw).subnet_mask,null);
});

test("server mismatch removes only its access traffic",()=>{
  const id="web-server";
  const records={[id]:record(id,{vlan_id:40})};
  const state=analyze([],records);
  assert.equal(state.reachableNodes,27);
  assert.equal(state.computers,0);
  assert.equal(traffic(records).find(l=>l.target===id).demandMbps,0);
});

test("branch demand scales with reachable clients and preserves the other faculty",()=>{
  const demand=(records,target)=>traffic(records).find(l=>l.target===target).demandMbps;
  assert.equal(demand(off(pc),group),Number((demand({},group)*39/40).toFixed(2)));
  assert.ok(demand(off(pc),"com-router")<demand({},"com-router"));
  assert.equal(demand(off(pc),"eng-router"),demand({},"eng-router"));
  assert.equal(demand(off("com-lab-switch"),"com-lab-switch"),0);
});

for(const action of [{type:"reset"},{type:"restore-all"},{type:"tick",delta:6}]){
  test(action.type+" never enables a disabled PC",()=>{
    const records=off(pc);
    const failed=simulationReducer(initialSimulation(),{type:"fail-device",deviceId:pc,duration:5,records});
    assert.equal(find(configuredGraph(combined,failed.failedDevices,records),pc).simulatedFailure,true);
    const next=simulationReducer(failed,{...action,records});
    assert.deepEqual(next.failedDevices,[]);
    assert.equal(find(configuredGraph(combined,next.failedDevices,records),pc).deviceAvailable,false);
    assert.equal(analyze(next.failedDevices,records).computers,1);
  });
}
