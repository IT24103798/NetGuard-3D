import test from "node:test";
import assert from "node:assert/strict";
import campus from "../src/lab/campus.json" with {type:"json"};
import {initialSimulation, simulationReducer} from "../src/lab/simulation.mjs";
import {allocateMemory,labInventory,labResources,searchDevices} from "../src/resources/resourceModel.mjs";

const GiB = 2 ** 30;
const first = "com-lab-pcs-01";
const ids = Array.from({length:40}, (_,i) => "com-lab-pcs-" + String(i+1).padStart(2,"0"));
const base = initialSimulation();
const view = (state = base, records = {}) =>
  labResources(labInventory(state.failedDevices, records), state.time);
const healthy = view();
const patch = changes => ({[first]:{device_id:first, name:"Desk One", enabled:true, vlan_id:31,
  ip_address:"192.168.31.101", subnet_mask:"255.255.255.0", ...changes}});

test("only the 40 canonical Computing Lab PCs contribute installed hardware",()=>{
  assert.deepEqual(healthy.devices.map(d=>d.id),ids);
  assert.deepEqual([healthy.total,healthy.active,healthy.reachable,healthy.cores],[40,40,40,160]);
  assert.deepEqual([healthy.ramBytes,healthy.swapBytes,healthy.memoryBytes,healthy.storageBytes]
    .map(n=>n/GiB),[320,160,480,10240]);
  for (const pc of healthy.devices) {
    assert.deepEqual([pc.cores,pc.ramBytes/GiB,pc.swapBytes/GiB,pc.storageBytes/GiB],[4,8,4,256]);
  }
});

test("stable IDs determine independent values regardless of row order or names",()=>{
  const nodes = labInventory([],{});
  assert.deepEqual(labResources(nodes,0),healthy);
  assert.deepEqual(labResources([...nodes].reverse(),0).devices.reverse(),healthy.devices);
  assert.equal(new Set(healthy.devices.map(pc=>pc.cpuPercent)).size,40);
  const renamed = view(base,patch({})).devices[0];
  assert.equal(renamed.name,"Desk One");
  assert.equal(renamed.ip,"192.168.31.101");
  assert.equal(renamed.vlan,31);
  assert.equal(renamed.requestedBytes,healthy.devices[0].requestedBytes);
});

for (const [mode,min,max,lo,hi] of [["normal",15,45,2,5],["high",65,95,7,11]]) {
  test(mode+" resources stay bounded across time and conserve demand",()=>{
    const nodes=labInventory([],{});
    for (const time of [0,2,10,100,500,10000]) {
      const lab=labResources(nodes,time,mode);
      assert.equal(lab.ramUsedBytes+lab.ramAvailableBytes,lab.activeRamBytes);
      assert.ok(lab.averageCpuPercent>=min && lab.averageCpuPercent<=max);
      assert.equal(lab.storageUsedBytes,healthy.storageUsedBytes);
      if(mode==="high") assert.ok(lab.swapUsedBytes>0);
      for(const pc of lab.devices){
        assert.ok(pc.cpuPercent>=min && pc.cpuPercent<=max);
        assert.ok(pc.requestedBytes>=lo*GiB && pc.requestedBytes<=hi*GiB);
        assert.equal(pc.requestedBytes,pc.ramUsedBytes+pc.swapUsedBytes+pc.unallocatedBytes);
        assert.ok(pc.ramPercent>=0 && pc.ramPercent<=100);
        for(const key of ["ram","swap","storage"]){
          assert.ok(pc[key+"UsedBytes"]>=0 && pc[key+"UsedBytes"]<=pc[key+"Bytes"]);
        }
      }
    }
  });
}

test("allocation respects fractional GiB, RAM and swap limits, and excess",()=>{
  for(const [demand,ram,swap,excess] of [[0,0,0,0],[1.5,1.5,0,0],[8,8,0,0],
    [10,8,2,0],[12,8,4,0],[14,8,4,2]]){
    assert.deepEqual(allocateMemory(demand),{requestedBytes:demand*GiB,ramUsedBytes:ram*GiB,
      swapUsedBytes:swap*GiB,unallocatedBytes:excess*GiB});
  }
});

test("reject unsupported precision, unsafe and invalid demand",()=>{
  for(const value of [-1,NaN,Infinity,null,true,"2","",undefined,0.00001,Number.MAX_VALUE]){
    assert.throws(()=>allocateMemory(value),RangeError);
  }
});

test("disable suspends only one PC, retaining storage and excluding its capacity",()=>{
  const lab=view(base,patch({enabled:false}));
  const pc=lab.devices[0];
  assert.deepEqual([lab.active,lab.reachable,lab.activeRamBytes/GiB,lab.activeSwapBytes/GiB],[39,39,312,156]);
  assert.equal(lab.activeCores,156);
  assert.deepEqual([pc.cpuPercent,pc.requestedBytes,pc.ramUsedBytes,pc.swapUsedBytes],[0,0,0,0]);
  assert.equal(pc.storageUsedBytes,healthy.devices[0].storageUsedBytes);
  assert.equal(pc.reason,"Administratively disabled");
  assert.deepEqual(lab.devices.slice(1),healthy.devices.slice(1));
  assert.equal(lab.averageCpuPercent,lab.devices.slice(1).reduce((a,p)=>a+p.cpuPercent,0)/39);
});

test("direct PC failure and restore use the shared reducer",()=>{
  const failed=simulationReducer(base,{type:"fail-device",deviceId:first});
  assert.equal(view(failed).devices[0].reason,"Simulated device failure");
  assert.equal(view(failed).active,39);
  assert.deepEqual(view(simulationReducer(failed,{type:"restore-device",deviceId:first})),healthy);
});

for(const id of ["com-lab-switch","com-router","core-switch"]){
  test(id+" disconnects all PCs without suspending computation",()=>{
    const lab=view({...base,failedDevices:[id]});
    assert.deepEqual([lab.active,lab.reachable],[40,0]);
    assert.equal(lab.averageCpuPercent,healthy.averageCpuPercent);
    assert.equal(lab.ramUsedBytes,healthy.ramUsedBytes);
    assert.equal(lab.devices[0].reason,"Upstream disconnection");
  });
}

for(const changes of [{vlan_id:99},{ip_address:"192.168.99.11"},{subnet_mask:"255.255.0.0"}]){
  test(Object.keys(changes)[0]+" mismatch leaves CPU active",()=>{
    const lab=view(base,patch(changes));
    assert.deepEqual([lab.active,lab.reachable],[40,39]);
    assert.match(lab.devices[0].reason,/mismatch/);
    assert.equal(lab.devices[0].cpuPercent,healthy.devices[0].cpuPercent);
  });
}

test("timed network recovery preserves an administrative suspension",()=>{
  const records=patch({enabled:false});
  const failed=simulationReducer(base,{type:"apply",id:"lab",duration:5,records});
  assert.equal(view(failed,records).reachable,0);
  const restored=simulationReducer(failed,{type:"tick",delta:5,records});
  assert.deepEqual(view(restored,records),view({...base,time:5},records));
});

test("pause, resume, speed and reset follow simulation time",()=>{
  let state=base;
  const run=action=>{state=simulationReducer(state,action);return view(state);};
  run({type:"pause"});
  assert.deepEqual(run({type:"tick",delta:2}),healthy);
  run({type:"speed",value:3});
  run({type:"resume"});
  assert.deepEqual(run({type:"tick",delta:2}),view({...base,time:6}));
  assert.notEqual(view(state).devices[0].cpuPercent,healthy.devices[0].cpuPercent);
  assert.deepEqual(run({type:"reset"}),healthy);
  assert.equal(view(state,patch({enabled:false})).active,39);
});

test("zero active PCs produce no mean CPU and no active memory pool",()=>{
  const lab=view({...base,failedDevices:ids});
  assert.equal(lab.averageCpuPercent,null);
  assert.deepEqual([lab.active,lab.reachable,lab.ramUsedBytes,lab.ramAvailableBytes,lab.swapUsedBytes],[0,0,0,0,0]);
  assert.equal(lab.storageUsedBytes,healthy.storageUsedBytes);
  assert.equal(lab.memoryBytes,480*GiB);
});

test("search does not change the lab totals, configuration or topology",()=>{
  const records=patch({});
  const before=structuredClone([records,campus]);
  const nodes=labInventory([],records);
  const copy=structuredClone(nodes);
  const lab=labResources(nodes,0);
  const unchanged=structuredClone(lab);
  for(const q of ["desk ONE",first,"192.168.31.101"]) {
    assert.deepEqual(searchDevices(lab.devices,q).map(d=>d.id),[first]);
  }
  assert.deepEqual(searchDevices(lab.devices,"missing"),[]);
  assert.deepEqual(lab,unchanged);
  assert.deepEqual(nodes,copy);
  assert.deepEqual([records,campus],before);
});

test("simulation readings ignore local measurements and network workload",()=>{
  assert.equal(healthy.source,"simulation");
  assert.ok(healthy.devices.every(pc=>pc.source==="simulation"));
  assert.deepEqual(view({...base,workload:"high",cpu:{percent:99}}),healthy);
  assert.throws(()=>labResources([],0,"local"),RangeError);
});
