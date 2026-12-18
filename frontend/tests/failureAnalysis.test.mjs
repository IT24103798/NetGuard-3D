import test from "node:test";
import assert from "node:assert/strict";
import { analyze, preview } from "../src/lab/failureAnalysis.mjs";
import { scenarios, targetsFor } from "../src/lab/failureScenarios.mjs";

test("all presets resolve in the logical inventory", () => {
  assert.equal(new Set(scenarios.map(s=>s.id)).size,12);
  for (const s of scenarios) assert.ok(targetsFor(s.id,["dns-server"]));
  assert.equal(targetsFor("custom",["unknown"]),null);
  assert.equal(targetsFor("none"),null);
});
test("preview preserves manual failures without mutation", () => {
  const ids = Object.freeze(["web-server"]);
  assert.equal(preview(ids,"dns").failedNodes,2);
  assert.equal(preview(ids,"normal").failedNodes,1);
});
for (const [name,ids,expected] of [
  ["normal",[],[28,0,28,0,27,0,0,27,0]],
  ["lab",["com-lab-switch"],[27,1,26,1,25,2,0,25,40]],
  ["core",["core-switch"],[27,1,0,27,23,4,23,0,105]],
  ["combined",["core-switch","com-lab-switch"],[26,2,0,26,21,6,21,0,105]]
]) test(name+" campus impact",()=>{
  const a=analyze(ids);
  assert.deepEqual([a.availableNodes,a.failedNodes,a.reachableNodes,a.disconnectedNodes,
    a.availableLinks,a.failedLinks,a.disconnectedLinks,a.reachableLinks,a.computers],expected);
});
test("faculty isolation leaves other zones intact",()=>{
  const a=analyze(["com-router"]);
  assert.deepEqual(a.affectedZones.map(z=>z.zone),["Computing"]);
  assert.equal(a.computers,60);
  assert.equal(a.types["Access Point"],1);
  assert.equal(analyze(["eng-router"]).computers,45);
});
