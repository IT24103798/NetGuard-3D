import test from "node:test";
import assert from "node:assert/strict";
import {inventory,levels,sceneHref,mapSecurity,fetchSecurity} from "../src/services/deviceSecurity.js";

function row(device_id,severity="high",risk_score=73) {
  return {device_id,source:"simulation",severity,risk_score,active_alerts:2,
    unclassified_alerts:risk_score===null?2:0};
}
const snapshot=(...rows)=>({priority_devices:rows,priority_total:rows.length,active_alerts:rows.length*2});

test("stable identities and supported SOC destinations",()=>{
  assert.equal(new Set(inventory.map(d=>d.id)).size,68);
  for(let n=1;n<=40;n++){
    const id="com-lab-pcs-"+String(n).padStart(2,"0");
    assert.equal(sceneHref(row(id)),"?mode=computers&security=1&device="+id);
    assert.equal(mapSecurity(snapshot(row(id))).devices.get(id).score,73);
  }
  assert.match(sceneHref(row("dns-server")),/view=logical&zone=Server\+Room/);
  assert.equal(sceneHref({...row("dns-server"),source:"real_local"}),null);
  assert.equal(sceneHref(row("missing")),null);
});

test("campus and group count PCs once and preserve unclassified findings",()=>{
  const pc=row("com-lab-pcs-01"),unknown=row("com-lab-pcs-02","unclassified",null);
  const state=mapSecurity(snapshot(pc,unknown,row("com-switch","critical",90),row("dns-server")));
  assert.deepEqual(state.zones.get("Computing"),{count:6,affected:3,unclassified:2,score:90,level:"critical"});
  assert.equal(state.devices.get("com-lab-pcs").affected,2);
  assert.equal(state.zones.get("Server Room").affected,1);
  assert.equal(state.zones.get("Engineering").level,"clear");
  assert.equal(mapSecurity(snapshot(unknown)).zones.get("Computing").level,"unknown");
  assert.throws(()=>mapSecurity(snapshot(pc,pc)));
});

test("severity palette and independent availability",()=>{
  assert.deepEqual(Object.values(levels).map(v=>v[0]),["#52edaa","#65b6ff","#ffe167","#ff9747","#ff596b","#bcc7d6"]);
  for(const level of ["low","medium","high","critical"]){
    const d={...row("web-server",level),deviceAvailable:false};
    assert.equal(mapSecurity(snapshot(d)).devices.get(d.device_id).level,level);
  }
  assert.equal(mapSecurity(null).devices.get("web-server").count,null);
  assert.equal(mapSecurity(snapshot()).devices.get("internet-01").level,"unknown");
  assert.equal(mapSecurity(snapshot(row("web-server","none",0))).devices.get("web-server").level,"unknown");
});

test("a single simulation read fails closed on incomplete pagination",async t=>{
  const response={...snapshot(),priority_total:1,events:0,open_incidents:0,critical_alerts:0,high_alerts:0,
    medium_alerts:0,low_alerts:0,unclassified_alerts:0,pending_scores:0,risk_score:0,severity:"none"};
  const fetch=t.mock.method(globalThis,"fetch",async url=>{
    assert.match(url,/summary\?source=simulation&period=all&priority_limit=100/);
    return Response.json(response);
  });
  await assert.rejects(fetchSecurity(true),/Incomplete/);
  assert.equal(fetch.mock.callCount(),1);
});
