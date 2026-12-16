import test from "node:test";
import assert from "node:assert/strict";
import { initialSimulation, simulationReducer as run } from "../src/lab/simulation.mjs";
import { recoveryStats } from "../src/lab/failureHistory.mjs";
import { analyze } from "../src/lab/failureAnalysis.mjs";
import { buildSimulationTopology } from "../src/lab/simulationTopology.mjs";
import { nodes,links } from "../src/lab/failureScenarios.mjs";
import { buildTrafficSnapshot,getTrafficStatistics } from "../src/lab/trafficSimulation.mjs";
const initial=initialSimulation();
const apply=(s,id="lab",duration=5)=>run(s,{type:"apply",id,duration});
const tick=(s,delta)=>run(s,{type:"tick",delta});
const device=(s,type,deviceId="com-lab-switch")=>run(s,{type,deviceId});
const scheduled=apply(initial);
test("invalid manual and custom IDs rejected",()=>{
  assert.equal(device(initial,"fail-device","bad"),initial);
  assert.equal(run(initial,{type:"apply",id:"custom",custom:["dns-server","bad"]}),initial);
});
test("no duplicate failure events or jobs",()=>{
  assert.equal(apply(scheduled),scheduled);
  assert.equal(device(scheduled,"fail-device"),scheduled);
  assert.equal(scheduled.open.length,1);
});
test("scenario restore preserves earlier manual targets",()=>{
  const s=apply(device(initial,"fail-device","core-switch"),"multiple");
  assert.deepEqual(run(s,{type:"restore-scenario",id:"multiple"}).failedDevices,["core-switch"]);
});
test("previewed custom IDs deduplicated on apply",()=>{
  assert.deepEqual(run(initial,{type:"apply",id:"custom",custom:["dns-server","dns-server"]}).failedDevices,["dns-server"]);
});
test("pause preserves countdown and resume honors speed",()=>{
  let s=tick(scheduled,2);
  assert.equal(s.open[0].due-s.time,3);
  s=run(s,{type:"pause"});
  assert.equal(tick(s,60),s);
  s=run(run(s,{type:"speed",value:3}),{type:"resume"});
  assert.equal(tick(s,1).failedDevices.length,0);
});
test("cancellation leaves failure active",()=>{
  const s=tick(device(scheduled,"cancel"),60);
  assert.equal(recoveryStats(s).pending,0);
  assert.equal(recoveryStats(s).cancelled,1);
  assert.equal(s.failedDevices.length,1);
});
test("manual recovery cancels deadline and cannot undo later failure",()=>{
  const s=device(tick(scheduled,2),"restore-device");
  assert.equal(recoveryStats(s).manual,1);
  assert.equal(tick(device(s,"fail-device"),10).failedDevices.length,1);
});
test("automatic restoration leaves manual failure",()=>{
  const s=tick(apply(device(initial,"fail-device","web-server")),8);
  assert.deepEqual(s.failedDevices,["web-server"]);
  assert.equal(recoveryStats(s).percent,50);
});
test("multiple deadlines use exact simulated durations",()=>{
  const s=tick(apply(apply(initial,"dns",15),"web",5),30);
  const r=recoveryStats(s);
  assert.deepEqual([r.min,r.max,r.average,r.recent,r.automatic,r.percent],[5,15,10,15,2,100]);
});
test("manual incident can be scheduled once",()=>{
  const s=device(initial,"fail-device");
  const action={type:"schedule",deviceId:"com-lab-switch",duration:10};
  const next=run(s,action);
  assert.equal(run(next,action),next);
  assert.equal(tick(next,10).open.length,0);
});
test("empty statistics have no durations",()=>{
  const r=recoveryStats(initial);
  assert.deepEqual([r.min,r.max,r.average,r.recent],[null,null,null,null]);
});
test("reset clears pending jobs and records reset",()=>{
  const s=run(scheduled,{type:"reset"});
  assert.equal(s.open.length,0);
  assert.equal(s.history.at(-1).type,"Simulation reset");
  assert.equal(s.running,false);
});
test("bounded chronological history and independent clearing",()=>{
  let s=initial;
  for(let i=0;i<55;i++) s=device(device(s,"fail-device"),"restore-device");
  assert.equal(s.history.length,100);
  assert.equal(new Set(s.history.map(e=>e.id)).size,100);
  assert.equal(s.history[0].id,11);
  assert.equal(run(s,{type:"clear-history"}).completed.length,55);
});
test("history includes reachability transitions",()=>{
  const s=tick(apply(initial,"multiple"),5);
  assert.deepEqual(s.history.map(e=>e.type),["Scenario applied","Multiple device failures",
    "Automatic recovery scheduled","Automatic recovery completed","Automatic recovery completed"]);
  assert.equal(s.history[0].before,28);
  assert.equal(s.history[0].after,0);
  assert.equal(s.history.at(-1).after,28);
});
test("full restoration returns normal campus",()=>{
  const s=run(apply(initial,"multiple"),{type:"restore-all"});
  assert.deepEqual(analyze(s.failedDevices),analyze());
  assert.equal(s.open.length,0);
});
test("core outage removes traffic and measured quality",()=>{
  const t=buildSimulationTopology(nodes,links,["core-switch"]);
  const a=getTrafficStatistics(buildTrafficSnapshot(t.nodes,t.links,"normal",0));
  assert.deepEqual([a.totalThroughputMbps,a.averageLatencyMs,a.averagePacketLossPercent],[0,null,null]);
});
