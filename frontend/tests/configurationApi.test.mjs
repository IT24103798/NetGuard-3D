import test from "node:test";
import assert from "node:assert/strict";
import campus from "../src/lab/campus.json" with { type: "json" };
import { configurationApi, changes, displayDevices } from "../src/services/configurationApi.mjs";

const pc = campus.computing.computers[0];
const id = pc.id;
const original = { device_id: id, name: pc.name, enabled: true, ip_address: pc.ip,
  subnet_mask: pc.subnet_mask, vlan_id: pc.vlan };
const detail = { configuration: original, editable_fields: ["name", "enabled", "subnet_mask", "vlan_id"] };
const reply = data => Response.json({source:"simulation", ...data});

test("load all effective configurations and single-device permissions", async () => {
  const api = configurationApi(async (url, init) => {
    assert.equal(init.method, "GET");
    assert.equal(init.cache, "no-store");
    return url.endsWith("/configurations") ? reply({configurations:{[id]:original}}) : reply(detail);
  });
  assert.deepEqual(await api.all(), {[id]:original});
  assert.deepEqual((await api.one(id)).editable_fields, detail.editable_fields);
});

test("partial patch respects permissions, null and scalar types", () => {
  assert.deepEqual(changes(detail, {device_id:"other", enabled:false, name:" Desk ",
    ip_address:"forbidden", subnet_mask:"", vlan_id:"31", position:[]}),
    {name:"Desk", enabled:false, subnet_mask:null});
  assert.deepEqual(changes(detail, {vlan_id:"32"}), {vlan_id:32});
  assert.deepEqual(changes({...detail,editable_fields:[]}, {name:"New"}), {});
});

test("save, refresh and restore use the authoritative response", async () => {
  let config = original;
  const api = configurationApi(async (url, init) => {
    if (init.method === "PATCH") {
      assert.ok(url.endsWith("/configurations/" + id));
      assert.deepEqual(JSON.parse(init.body), {name:"Desk"});
      config = {...original,name:"Confirmed desk"};
    } else if (init.method === "POST") {
      assert.ok(url.endsWith("/" + id + "/reset"));
      assert.equal(init.body, undefined);
      config = original;
    }
    return reply({...detail, configuration:config});
  });
  const saved = await api.save(id, {name:"Desk"});
  assert.equal(saved.configuration.name, "Confirmed desk");
  assert.deepEqual(await api.one(id), saved);
  assert.deepEqual((await api.reset(id)).configuration, original);
});

for (const [status, message, expected] of [
  [403, "restricted", /local dashboard/], [404, "missing", /inventory/],
  [409, "Duplicate IP", /Duplicate IP/], [422, "Invalid subnet mask", /subnet mask/],
  [422, [{msg:"Invalid VLAN"}], /VLAN/], [500, "internal traceback", /storage/]
]) {
  test("configuration feedback " + status + " " + JSON.stringify(message), async () => {
    const api = configurationApi(async () => Response.json({detail:message}, {status}));
    await assert.rejects(api.save(id, {name:"New"}), expected);
  });
}

test("offline and invalid responses never confirm a write", async () => {
  const offline = configurationApi(async () => {throw new TypeError("offline");});
  await assert.rejects(offline.all(), /Cannot reach/);
  await assert.rejects(offline.save(id, {enabled:false}), /Cannot reach/);
  await assert.rejects(configurationApi(async () => reply({})).reset(id), /Invalid/);
});

test("timeout aborts a pending request", async () => {
  const api = configurationApi((url, {signal}) => new Promise((resolve, reject) =>
    signal.addEventListener("abort", () => reject(signal.reason))), 5);
  await assert.rejects(api.one(id), /timed out/);
});

test("simultaneous save and reset submit only once", async () => {
  let calls = 0;
  const api = configurationApi(async () => { calls++; return reply(detail); });
  const saving = api.save(id, {enabled:false});
  await assert.rejects(api.reset(id), /pending/);
  await saving;
  assert.equal(calls, 1);
  await api.reset(id);
  assert.equal(calls, 2);
});

test("all 40 PCs are independent and display edits leave simulation input unchanged", () => {
  const nodes = campus.computing.computers;
  assert.equal(nodes.length, 40);
  for (const [index, node] of nodes.entries()) {
    assert.equal(node.id, "com-lab-pcs-" + String(index+1).padStart(2,"0"));
    const result = displayDevices(nodes, {[node.id]:{...original,device_id:node.id,name:"Desk",enabled:false}});
    assert.equal(result.filter((n,i) => n !== nodes[i]).length, 1);
    assert.equal(result[index].name, "Desk");
    assert.equal(result[index].enabled, false);
    assert.equal(result[index].status, node.status);
    assert.notEqual(node.name, "Desk");
  }
});
