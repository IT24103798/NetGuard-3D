import test from "node:test";
import assert from "node:assert/strict";
import campus from "../src/lab/campus.json" with {type:"json"};
import { initialSimulation, simulationReducer } from "../src/lab/simulation.mjs";
import { buildAnalyticsSnapshot } from "../src/analytics/metrics.mjs";
import { inventory, activityRows, facultyRows, filterRows } from "../src/analytics/breakdowns.mjs";

const pcs = campus.computing.computers;
const first = pcs[0].id;
const initial = initialSimulation();
const config = (n, patch) => ({name:n.name,ip_address:n.ip,vlan_id:n.vlan,
  subnet_mask:n.subnet_mask,enabled:true,...patch});
function read(state = initial, records = {}) {
  const snapshot = buildAnalyticsSnapshot(state, records);
  return {snapshot, zones:facultyRows(snapshot),
    ...activityRows(snapshot,inventory(state.failedDevices,records))};
}
const sum = (rows,key) => rows.reduce((acc,row) => acc + row[key],0);
const close = (a,b) => assert.ok(Math.abs(a-b)<1e-8, a+" vs "+b);

for (const workload of ["normal","high"]) {
  test(workload + " zones reconcile disjoint endpoint rates and capacity", () => {
    const {snapshot,zones} = read({...initial,workload,time:14});
    assert.deepEqual(zones.map(z=>z.totalLinks),[3,3,5]);
    assert.deepEqual(zones.map(z=>z.total),[60,45,5]);
    for (const field of ["demandMbps","throughputMbps","activeCapacityMbps"]) {
      close(sum(zones,field),snapshot.endpoint[field]);
    }
    for (const z of zones) {
      assert.equal(z.weightedUtilizationPercent,
        Number((100*z.throughputMbps/z.activeCapacityMbps).toFixed(2)));
    }
  });
}

test("all stable IDs and logical directed links survive without duplicate group",()=>{
  const {devices,links} = read();
  assert.equal(devices.length,67);
  assert.ok(!devices.some(d=>d.id==="com-lab-pcs"));
  assert.deepEqual(devices.filter(d=>d.kind==="Lab PC").map(d=>d.id),
    Array.from({length:40},(_,i)=>"com-lab-pcs-"+String(i+1).padStart(2,"0")));
  assert.equal(links.length,27);
  assert.deepEqual(links.map(l=>[l.source,l.target]),campus.topology.links.map(l=>[l.source,l.target]));
  const core = devices.find(d=>d.id==="core-switch");
  assert.equal(core.throughputMbps,null);
  assert.equal(core.attached.length,4);
});

for (const online of [40,39,1,0]) {
  test("equal allocation among "+online+" reachable lab PCs",()=>{
    const records = Object.fromEntries(pcs.slice(online).map(n=>[n.id,config(n,{enabled:false})]));
    const {devices,links,snapshot} = read(initial,records);
    const lab = devices.filter(d=>d.kind==="Lab PC");
    assert.equal(snapshot.availability.wiredPCs.reachable,65+online);
    assert.equal(lab.filter(d=>d.reachable).length,online);
    const aggregate = links.find(l=>l.target==="com-lab-pcs");
    for (const key of ["demandMbps","throughputMbps"]) {
      close(sum(lab,key),aggregate[key]);
      for (const d of lab) assert.equal(d[key],d.reachable ? aggregate[key]/online : 0);
    }
  });
}

test("configuration changes preserve membership, search and input objects",()=>{
  const records = {[first]:config(pcs[0],{name:"New station",ip_address:"192.168.31.201"})};
  const before = structuredClone([campus,records]);
  const {devices,zones} = read(initial,records);
  for(const query of ["NEW station","192.168.31.201",first]){
    assert.deepEqual(filterRows(devices,{query}).map(d=>d.id),[first]);
  }
  assert.deepEqual(zones,read().zones);
  assert.deepEqual([campus,records],before);
});

for (const change of [{vlan_id:95},{ip_address:"192.168.95.5"}]) {
  test("mismatch excludes "+Object.keys(change)[0]+" from allocation",()=>{
    const {devices,zones} = read(initial,{[first]:config(pcs[0],change)});
    const pc = devices.find(d=>d.id===first);
    assert.match(pc.reason,/mismatch/);
    assert.equal(pc.throughputMbps,0);
    assert.equal(zones[0].reachable,59);
  });
}

for (const [id,expected] of [["com-lab-switch",65],["com-router",45],["eng-router",60],["core-switch",0]]) {
  test(id+" propagates upstream failure to dependent devices",()=>{
    const {zones,devices,snapshot} = read({...initial,failedDevices:[id]});
    assert.equal(sum(zones.slice(0,2),"reachable"),expected);
    assert.equal(devices.find(d=>d.id===first).reachable,id==="eng-router");
    close(sum(zones,"throughputMbps"),snapshot.endpoint.throughputMbps);
    if (!expected) for (const z of zones) {
      assert.equal(z.throughputMbps,0);
      assert.equal(z.weightedUtilizationPercent,null);
      assert.equal(z.averageLatencyMs,null);
      assert.equal(z.averagePacketLossPercent,null);
    }
  });
}

test("overlap counts wired impacts once and excludes unavailable quality",()=>{
  const {zones,links} = read({...initial,failedDevices:["com-lab-switch",first,"com-lab-pcs"]});
  assert.equal(zones[0].affected,40);
  const live = links.filter(l=>l.zone==="Computing" && l.endpoint && l.reachable);
  assert.equal(zones[0].activeCapacityMbps,1300);
  assert.equal(zones[0].averageLatencyMs,Number((sum(live,"latencyMs")/2).toFixed(2)));
});

test("independent filters and sort leave original measurements intact",()=>{
  const data = read({...initial,workload:"high"});
  const before = structuredClone(data);
  const group = filterRows(data.devices,{zone:"Computing",availability:"reachable",kind:"Lab PC"});
  assert.equal(group.length,40);
  const selected = filterRows(data.links,{congestion:"congested",sort:"utilizationPercent"});
  assert.equal(selected.length,data.snapshot.diagnostics.congestedLinks);
  assert.equal(selected[0].utilizationPercent,data.snapshot.diagnostics.maxUtilizationPercent);
  assert.equal(filterRows(data.links,{query:"core-switch"}).length,4);
  assert.deepEqual(filterRows(data.devices,{availability:"offline"}),[]);
  assert.deepEqual(data,before);
});

test("pause, speed, automatic recovery and reset respect saved disablement",()=>{
  const records = {[first]:config(pcs[0],{enabled:false})};
  let state = initial;
  const act = action => {
    state = simulationReducer(state,{...action,records});
    return read(state,records).zones[0].reachable;
  };
  assert.equal(act({type:"apply",id:"lab",duration:5}),20);
  act({type:"pause"});
  assert.equal(act({type:"tick",delta:6}),20);
  act({type:"speed",value:5});
  act({type:"resume"});
  assert.equal(act({type:"tick",delta:1}),59);
  assert.equal(act({type:"reset"}),59);
  assert.equal(act({type:"start"}),59);
});
