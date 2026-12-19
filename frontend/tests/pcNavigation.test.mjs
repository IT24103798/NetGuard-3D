import test from "node:test";
import assert from "node:assert/strict";
import {pcLinks} from "../src/lab/pcNavigation.mjs";
import {initialSimulation} from "../src/lab/simulation.mjs";
import {advance} from "../src/analytics/simulationSession.mjs";
import {initialResources} from "../src/resources/resourceHistory.mjs";
import {labInventory, labResources} from "../src/resources/resourceModel.mjs";
import {inventory, activityRows, filterRows} from "../src/analytics/breakdowns.mjs";
import {buildAnalyticsSnapshot} from "../src/analytics/metrics.mjs";

const first = "com-lab-pcs-01";
const records = {[first]:{device_id:first, name:"Design Desk", enabled:true,
  ip_address:"192.168.31.10", subnet_mask:"255.255.255.0", vlan_id:31}};
const resolve = url => pcLinks(new URLSearchParams(url).get("device"));

test("all 40 stable IDs round-trip through both destinations to the room",()=>{
  for(let i=1;i<=40;i++){
    const id = "com-lab-pcs-" + String(i).padStart(2,"0");
    const links = pcLinks(id);
    assert.equal(links.room,"?mode=computers&device="+id);
    assert.equal(links.activity,"?mode=analytics&device="+id);
    assert.equal(links.resources,"?mode=resources&tab=lab&device="+id);
    for(const url of [links.activity,links.resources]){
      assert.equal(resolve(resolve(url).room).id,id);
    }
  }
});

test("missing, malformed, aggregate and switch IDs cannot target a PC",()=>{
  assert.equal(resolve("?mode=analytics"),null);
  for(const id of [undefined,"","com-lab-pcs","com-lab-switch","com-lab-pcs-00",
    "com-lab-pcs-41","com-lab-pcs-1","eng-lab-pcs",first+"&mode=real"]){
    assert.equal(pcLinks(id),null);
  }
});

test("ID filter locates the renamed PC even when unreachable",()=>{
  const simulation = {...initialSimulation(),failedDevices:["com-lab-switch"]};
  const snapshot = buildAnalyticsSnapshot(simulation,records);
  const rows = activityRows(snapshot,inventory(simulation.failedDevices,records));
  const query = resolve(pcLinks(first).activity).id;
  const matches = filterRows(rows.devices,{query});
  assert.deepEqual(matches.map(d=>[d.id,d.name,d.reachable]),[[first,"Design Desk",false]]);
});

test("both destination models read the same paused session without mutating it",()=>{
  let state = {simulation:initialSimulation(),resources:initialResources(),history:[]};
  for(const action of [{type:"speed",value:2},{type:"workload",value:"high"},
    {type:"resourceWorkload",value:"high"},{type:"setMemory",id:first,value:10},
    {type:"fail-device",deviceId:"com-lab-switch"},{type:"tick",delta:1},{type:"pause"}]){
    state = advance(state,{...action,records,timestamp:1000});
  }
  const before = structuredClone(state);
  const {simulation:s,resources:r} = state;
  const {activity} = pcLinks(first);
  const target = resolve(resolve(activity).resources);
  const snapshot = buildAnalyticsSnapshot(s,records);
  const lab = labResources(labInventory(s.failedDevices,records),s.time,r.workload,r.overrides);
  const pc = lab.devices.find(d=>d.id===target.id);
  assert.equal(snapshot.availability.labPCs.reachable,0);
  assert.equal(pc.manualGiB,10);
  assert.equal(pc.name,"Design Desk");
  assert.deepEqual([state.history.length,r.history.length],[1,1]);
  assert.deepEqual(state,before);
});
