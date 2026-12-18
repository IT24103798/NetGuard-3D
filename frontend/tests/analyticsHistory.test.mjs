import test from "node:test";
import assert from "node:assert/strict";
import { chartRows, recordSample } from "../src/analytics/history.mjs";
import { initialSimulation, simulationReducer } from "../src/lab/simulation.mjs";
import { buildAnalyticsSnapshot } from "../src/analytics/metrics.mjs";

const utc = "2026-12-18T00:00:00.000Z";
const add = (rows, elapsedSeconds, epoch = 0, running = true) =>
  recordSample(rows, {elapsedSeconds,epoch}, running, utc);

test("first observation occurs in the two-second bucket with actual time and UTC", () => {
  assert.deepEqual(add([],1.99), []);
  const rows = add([],2.15);
  assert.equal(rows[0].elapsedSeconds,2.15);
  assert.equal(rows[0].timestamp,utc);
  assert.equal(add(rows,4).length,2);
});

test("same bucket and stale updates cannot duplicate observations", () => {
  const rows = add([],4);
  for (const t of [4,4.5,5.99,2]) assert.equal(add(rows,t), rows);
});

test("retain only the last 300 samples", () => {
  let rows = [];
  for (let t=2; t<=610; t+=2) rows = add(rows,t);
  assert.equal(rows.length,300);
  assert.equal(rows[0].elapsedSeconds,12);
  assert.equal(rows.at(-1).elapsedSeconds,610);
});

test("pause and resume preserve earlier samples", () => {
  const rows = add([],2);
  assert.equal(add(rows,4,0,false), rows);
  assert.equal(add(rows,4).length,2);
});

test("speed changes and hidden markers use shared elapsed time", () => {
  let state = initialSimulation();
  let rows = [];
  for (const action of [{type:"visibility",value:false},{type:"tick",delta:1},
    {type:"speed",value:5},{type:"tick",delta:0.2},{type:"tick",delta:0.4}]) {
    state = simulationReducer(state,action);
    rows = recordSample(rows, buildAnalyticsSnapshot(state),state.running,utc);
  }
  assert.deepEqual(rows.map(r => r.elapsedSeconds),[2,4]);
});

test("reset clears measurements even while stopped and new epochs start fresh", () => {
  const state = simulationReducer(initialSimulation(),{type:"reset"});
  const rows = add([],6);
  assert.deepEqual(recordSample(rows,buildAnalyticsSnapshot(state),state.running,utc),[]);
  assert.deepEqual(add(rows,2,1),add([],2,1));
});

test("missing values are null and valid zero survives", () => {
  const [row] = recordSample([], {epoch:0,elapsedSeconds:2,endpoint:{
    demandMbps:0,throughputMbps:0,averageLatencyMs:NaN,averagePacketLossPercent:0
  }},true,utc);
  assert.deepEqual([row.demandMbps,row.throughputMbps,row.averageLatencyMs,
    row.averagePacketLossPercent,row.weightedUtilizationPercent],[0,0,null,0,null]);
});

test("skipped buckets break chart lines without generating samples", () => {
  const rows = add(add([],2),12);
  assert.deepEqual(chartRows(rows),[rows[0],{elapsedSeconds:4},rows[1]]);
  assert.equal(rows.length,2);
  assert.deepEqual(chartRows([]),[]);
});

test("sampling and chart projection preserve inputs", () => {
  const rows = Object.freeze(add([],2));
  const snapshot = Object.freeze({...buildAnalyticsSnapshot(initialSimulation()),elapsedSeconds:4});
  const before = structuredClone([rows,snapshot]);
  chartRows(recordSample(rows,snapshot,true,utc));
  assert.deepEqual([rows,snapshot],before);
});
