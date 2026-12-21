import test from "node:test";
import assert from "node:assert/strict";
import { securityOverview, generateEvents, eventHistory, simulationOptions, syntheticEvidence, detectionView, evaluatePending } from "../src/services/securityApi.js";

const health = {database:"available", integration:"available", event_service:"validation_only", detection_enabled:false};
const empty = {events:0, active_alerts:0, critical_alerts:0, open_incidents:0,
  high_alerts:0,medium_alerts:0,low_alerts:0,unclassified_alerts:0,pending_scores:0,
  risk_score:0,severity:"none",priority_devices:[]};

test("detection requests scope alert filters and bound explicit evaluation", async t => {
  const calls = [];
  t.mock.method(globalThis,"fetch",async (url,options) => {
    calls.push({url,options});
    return Response.json({items:[]});
  });
  await detectionView({source:"simulation",category:"Malware indicator",offset:10,severity:"medium",sort:"risk_desc"});
  assert.ok(calls.every(c => !c.options.method));
  const params = new URL(calls.find(c => c.url.includes("/alerts?")).url).searchParams;
  assert.equal(params.get("category"),"Malware indicator");
  assert.equal(params.get("source"),"simulation");
  assert.equal(params.get("severity"),"medium");
  assert.equal(params.get("sort"),"risk_desc");
  await evaluatePending();
  assert.equal(calls.at(-1).options.method,"POST");
  assert.deepEqual(JSON.parse(calls.at(-1).options.body),{limit:25});
});

test("missing evidence stays unclassified and invalid scores fail closed",async t => {
  const unknown = {...empty,active_alerts:1,unclassified_alerts:1,risk_score:null,severity:"unclassified"};
  const responses = [health,unknown,health,{...empty,risk_score:101}];
  t.mock.method(globalThis,"fetch",async () => Response.json(responses.shift()));
  assert.deepEqual((await securityOverview("simulation")).summary,unknown);
  await assert.rejects(securityOverview("simulation"),/Invalid risk/);
});

test("simulation posts only explicit settings and encodes history filters", async t => {
  const calls = [];
  t.mock.method(globalThis,"fetch",async (url,options) => {
    calls.push({url,options});
    return Response.json({});
  });
  await simulationOptions();
  await generateEvents("benign","com-lab-pcs-01",3);
  await eventHistory({source:"simulation",category:"Normal benign activity",device_id:"",offset:10});
  await syntheticEvidence("test-id");
  assert.equal(calls.filter(c => c.options.method === "POST").length,1);
  assert.deepEqual(JSON.parse(calls[2].options.body),{scenario_id:"benign",device_id:"com-lab-pcs-01",count:3});
  assert.equal(new URL(calls[3].url).searchParams.get("category"),"Normal benign activity");
  assert.ok(calls[4].url.endsWith("/simulation/events/test-id/evidence"));
});

test("rejected batches are never retried automatically", async t => {
  const mock = t.mock.method(globalThis,"fetch",async () => new Response(null,{status:422}));
  await assert.rejects(generateEvents("unknown","pc-01",11), /scenario/);
  assert.equal(mock.mock.callCount(),1);
});

test("overview uses the requested source and retains valid zero counts", async t => {
  const calls = [];
  t.mock.method(globalThis,"fetch",async url => {
    calls.push(url);
    return Response.json(calls.length === 1 ? health : empty);
  });
  assert.deepEqual(await securityOverview("simulation"), {health,summary:empty});
  assert.ok(calls[1].endsWith("/summary?source=simulation"));
});

test("database outage keeps service status and withholds totals", async t => {
  const offline = {...health,database:"unavailable",event_service:"unavailable"};
  const request = t.mock.method(globalThis,"fetch",async () => Response.json(offline));
  assert.deepEqual(await securityOverview(""),{health:offline,summary:null});
  assert.equal(request.mock.callCount(),1);
});

test("errors and invalid counts never become a successful empty state", async t => {
  const responses = [new Response(null,{status:503}), Response.json({}), Response.json(health),
    Response.json({...empty,critical_alerts:-1})];
  t.mock.method(globalThis,"fetch",async () => responses.shift());
  for (let i=0;i<3;i++) await assert.rejects(securityOverview(""));
});
