import test from "node:test";
import assert from "node:assert/strict";
import {gib, mbps, percent, uptime, warnings, pollResources} from "../src/resources/localResources.mjs";

test("binary capacities, decimal rates and uptime", () => {
  assert.equal(gib(2**30), "1.00 GiB");
  assert.equal(mbps(125000), "1.000 Mbps");
  assert.equal(uptime(90061), "1d 1h 1m 1s");
});

test("unavailable and zero are distinct", () => {
  for (const format of [gib,mbps,percent,uptime]) {
    for (const value of [null,undefined,NaN,Infinity]) assert.equal(format(value),"N/A");
    assert.match(format(0),/^0/);
  }
});

test("warning thresholds are inclusive and swap requires positive usage", () => {
  const sample = (p,used) => ({cpu:{percent:p}, ram:{percent:p-5},
    disk:{percent:p},swap:{used_bytes:used}});
  assert.ok(warnings(sample(90,1)).every(Boolean));
  assert.ok(!warnings(sample(89.9,0)).some(Boolean));
  assert.ok(!warnings(null).some(Boolean));
});

function setup(request) {
  const timers = new Map();
  const states = [];
  const {stop,retry} = pollResources(s=>states.push(s),request,{
    setTimeout(fn,delay) { timers.set(fn,delay); return fn; },
    clearTimeout(fn) { timers.delete(fn); }
  });
  return {stop,retry,timers,states,run(delay) {
    const fn = [...timers.keys()].find(key => timers.get(key) === delay);
    assert.ok(fn,"expected timer for "+delay);
    timers.delete(fn);
    return fn();
  }};
}
const flush = () => new Promise(resolve => setImmediate(resolve));
const sample = (age=0,source="local") => ({ok:true,status:200,json:async()=>({
  source,measured_at_utc:new Date(Date.now()-age).toISOString(),uptime_seconds:0
})});

test("initial wait, fresh reading, loss of connection and recovery", async()=>{
  const replies = [{status:202},sample(),{status:503},sample()];
  const t = setup(async()=>replies.shift());
  await flush();
  assert.match(t.states.at(-1).status,/Awaiting/);
  await t.run(3000);
  const good = t.states.at(-1);
  assert.equal(good.status,"Connected");
  await t.run(3000);
  assert.match(t.states.at(-1).status,/unavailable/);
  assert.equal(t.states.at(-1).data,good.data);
  await t.run(3000);
  assert.equal(t.states.at(-1).status,"Connected");
  t.stop();
  assert.equal(t.timers.size,0);
});

test("stale samples and expiry are visible", async()=>{
  const replies = [sample(12000),sample()];
  const t = setup(async()=>replies.shift());
  await flush();
  assert.equal(t.states.at(-1).stale,true);
  await t.run(3000);
  assert.equal(t.states.at(-1).stale,false);
  await t.run(Math.max(...t.timers.values()));
  assert.equal(t.states.at(-1).stale,true);
  t.stop();
});

test("reject virtual readings and cap retries at thirty seconds",async()=>{
  const t = setup(async()=>sample(0,"simulation"));
  await flush();
  for (const delay of [3000,6000,12000,24000,30000,30000]) {
    assert.equal(t.states.at(-1).data,null);
    await t.run(delay);
  }
  t.stop();
});

test("access denial does not loop",async()=>{
  const t = setup(async()=>({status:403}));
  await flush();
  assert.match(t.states.at(-1).status,/Access denied/);
  assert.equal(t.timers.size,0);
  t.stop();
});

test("manual retry preserves the original reading expiry and one poll timer",async()=>{
  const replies = [sample(),{status:503},{status:503}];
  const t = setup(async()=>replies.shift());
  await flush();
  await t.run(3000);
  await t.retry();
  assert.equal(t.timers.size,2);
  await t.run(Math.max(...t.timers.values()));
  assert.equal(t.states.at(-1).stale,true);
  assert.deepEqual([...t.timers.values()],[3000]);
  t.stop();
});

test("no overlap, timeout aborts and navigation cancels pending work",async()=>{
  let signal;
  const t = setup((url,opts)=>new Promise((resolve,reject)=>{
    signal=opts.signal;
    signal.addEventListener("abort",()=>reject(new Error()));
  }));
  assert.deepEqual([...t.timers.values()],[5000]);
  t.run(5000);
  await flush();
  assert.ok(signal.aborted);
  const retry = t.run(3000);
  assert.equal(signal.aborted,false);
  t.stop();
  await retry;
  assert.ok(signal.aborted);
  assert.equal(t.states.length,1);
  assert.equal(t.timers.size,0);
});
