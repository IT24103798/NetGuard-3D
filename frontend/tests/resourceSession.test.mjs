import test from "node:test";
import assert from "node:assert/strict";
import {advance} from "../src/analytics/simulationSession.mjs";
import {initialSimulation} from "../src/lab/simulation.mjs";
import {initialResources} from "../src/resources/resourceHistory.mjs";
import {labInventory, labResources, resourceWarnings} from "../src/resources/resourceModel.mjs";

const ids = labInventory([],{}).map(pc=>pc.id);
const first = ids[0];
const GiB = 2 ** 30;
const start = () => ({simulation:initialSimulation(),history:[],resources:initialResources()});
const run = (s,type,props={}) => advance(s,{type,timestamp:1000,records:{},...props});
const tick = (s,delta=2) => run(s,"tick",{delta});
const set = (s,value,id=first) => run(s,"setMemory",{value,id});
const view = ({simulation:s,resources:r},records={}) =>
  labResources(labInventory(s.failedDevices,records),s.time,r.workload,r.overrides);
const pc = s => view(s).devices[0];

for (const [value,ram,swap,extra] of [[0,0,0,0],[4,4,0,0],[8,8,0,0],[10,8,2,0],
  [12,8,4,0],[14,8,4,2],[16,8,4,4]]) {
  test("manual allocation at "+value+" GiB",()=>{
    const d = pc(set(start(),value));
    assert.deepEqual([d.requestedBytes,d.ramUsedBytes,d.swapUsedBytes,d.unallocatedBytes]
      .map(n=>n/GiB),[value,ram,swap,extra]);
  });
}

test("reject invalid requests and foreign IDs",()=>{
  const s = set(start(),0.5);
  for (const value of [""," ","1",null,undefined,false,-1,Infinity,NaN,0.25,16.5])
    assert.equal(set(s,value),s);
  assert.equal(set(s,2,"__proto__"),s);
  assert.equal(pc(s).requestedBytes,GiB/2);
});

test("all 40 overrides survive independent workload changes and selective clear",()=>{
  const s = ids.reduce((state,id,i)=>set(state,(i%33)/2,id),start());
  const high = run(s,"resourceWorkload",{value:"high"});
  assert.equal(high.simulation,s.simulation);
  assert.equal(high.simulation.workload,"normal");
  assert.deepEqual(view(high).devices.map(d=>d.requestedBytes/GiB),ids.map((_,i)=>(i%33)/2));
  const cleared = run(high,"clearMemory",{id:first});
  assert.equal(pc(cleared).requestedBytes/GiB,pc(cleared).automaticGiB);
  assert.ok(pc(cleared).automaticGiB>=7);
  assert.equal(view(cleared).devices[1].manualGiB,0.5);
  assert.equal(run(cleared,"workload",{value:"high"}).resources,cleared.resources);
});

test("inclusive warnings and persistent storage pressure",()=>{
  const d = {active:true,cpuPercent:90,ramPercent:85,storageBytes:100,storageUsedBytes:90,
    swapUsedBytes:1,unallocatedBytes:1};
  assert.equal(resourceWarnings(d).length,5);
  assert.deepEqual(resourceWarnings({...d,active:false}),["Low storage"]);
  assert.deepEqual(resourceWarnings({...d,cpuPercent:89.99,ramPercent:84.99,
    storageUsedBytes:89,swapUsedBytes:0,unallocatedBytes:0}),[]);
  assert.equal(view(set(start(),14)).warningCount,1);
});

test("only a device failure suspends the allocation until recovery",()=>{
  const s = set(start(),14);
  const offline = pc(run(s,"fail-device",{deviceId:"com-lab-switch"}));
  assert.equal(offline.reachable,false);
  assert.equal(offline.unallocatedBytes,2*GiB);
  const failed = run(s,"fail-device",{deviceId:first});
  const d = pc(failed);
  assert.deepEqual([d.manualGiB,d.cpuPercent,d.ramUsedBytes,d.swapUsedBytes,d.warnings],
    [14,0,0,0,[]]);
  assert.equal(d.storageUsedBytes,pc(s).storageUsedBytes);
  assert.deepEqual(pc(run(failed,"restore-device",{deviceId:first})),pc(s));
});

test("shared clock skips missing buckets, paused edits never rewrite observations",()=>{
  let s = tick(start(),1);
  assert.equal(s.resources.history.length,0);
  s = tick(tick(s,1),0.5);
  const saved = s.resources.history;
  assert.equal(saved.length,1);
  s = tick(set(run(run(s,"pause"),"resourceWorkload",{value:"high"}),16));
  assert.equal(s.resources.history,saved);
  assert.equal(s.simulation.time,2.5);
  s = tick(run(s,"resume"),6);
  assert.deepEqual(s.resources.history.map(x=>x.bucket),[1,4]);
  assert.deepEqual(s.history.map(x=>x.bucket),[1,4]);
  const last = s.resources.history[1];
  assert.deepEqual([last.source,last.workload,last.unallocatedGiB,last.active,last.reachable,
    last.epoch,last.elapsedSeconds,last.timestamp],["simulation","high",4,40,40,0,8.5,"1970-01-01T00:00:01.000Z"]);
  assert.equal(s.history[1].workload,"normal");
});

test("timed PC recovery restores manual demand on the shared accelerated clock",()=>{
  const configured = set(start(),14);
  const failed = run(configured,"fail-device",{deviceId:first,duration:5});
  const fast = run(failed,"speed",{value:2});
  const before = tick(fast,2);
  assert.equal(pc(before).requestedBytes,0);
  assert.equal(pc(before).manualGiB,14);
  assert.equal(before.resources.history.at(-1).active,39);
  const recovered = tick(before,0.5);
  assert.equal(recovered.simulation.time,5);
  assert.equal(pc(recovered).requestedBytes,14*GiB);
  assert.equal(pc(recovered).unallocatedBytes,2*GiB);
  const sampled = tick(recovered,0.5);
  const latest = sampled.resources.history.at(-1);
  assert.deepEqual([latest.active,latest.reachable,latest.unallocatedGiB],[40,40,2]);
  assert.equal(latest.timestamp,sampled.history.at(-1).timestamp);
  assert.deepEqual(sampled.resources.history.map(row=>row.elapsedSeconds),[4,6]);
});

test("retain only the latest 300 observations",()=>{
  let s=start();
  for(let i=0;i<302;i++) s=tick(s);
  assert.equal(s.resources.history.length,300);
  assert.equal(s.resources.history[0].bucket,3);
});

test("no active PCs means unavailable CPU and zero memory, reset keeps configuration",()=>{
  const records = Object.fromEntries(ids.map(id=>[id,{device_id:id,enabled:false,name:id}]));
  const s = run(set(start(),10),"tick",{delta:2,records});
  const d = s.resources.history[0];
  assert.deepEqual([d.averageCpuPercent,d.ramGiB,d.swapGiB,d.unallocatedGiB],[null,0,0,0]);
  const reset = run(run(s,"resourceWorkload",{value:"high"}),"reset",{records});
  assert.deepEqual(reset.resources,initialResources());
  assert.equal(view(reset,records).active,0);
  assert.equal(reset.simulation.epoch,1);
});
