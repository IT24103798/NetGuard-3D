import test from "node:test";
import assert from "node:assert/strict";
import campus from "../src/lab/campus.json" with {type:"json"};
import { searchDevices } from "../src/lab/deviceSearch.mjs";
import { inventory } from "../src/analytics/breakdowns.mjs";

const nodes = campus.topology.nodes;
const pcs = campus.computing.computers;
const ids = (...args) => searchDevices(...args).map(device => device.id);

test("full stable ID ignores case and surrounding whitespace", () => {
  assert.deepEqual(ids(pcs,"  CoM-LaB-PCs-40  "),["com-lab-pcs-40"]);
});

test("partial campus IDs match across zones in inventory order", () => {
  assert.deepEqual(ids(nodes,"LAB-SWITCH"),["com-lab-switch","eng-lab-switch"]);
});

test("device names accept full and partial case-insensitive queries", () => {
  assert.deepEqual(ids(nodes," Computing LAB switch "),["com-lab-switch"]);
  assert.deepEqual(ids(nodes,"puting lab sw"),["com-lab-switch"]);
});

test("virtual IP accepts full and partial matches and missing IPs", () => {
  assert.deepEqual(ids([...pcs,{id:"no-ip",ip:null}]," 192.168.31.10 "),[pcs[0].id]);
  assert.deepEqual(searchDevices(pcs,"168.31."),pcs);
});

test("configured names and permanent IDs both find a renamed PC", () => {
  const id = pcs[0].id;
  const devices = inventory([],{[id]:{name:"Design Desk", enabled:true,
    ip_address:pcs[0].ip, subnet_mask:pcs[0].subnet_mask, vlan_id:pcs[0].vlan}});
  assert.deepEqual(ids(devices,"design desk"),[id]);
  assert.deepEqual(ids(devices,id),[id]);
});

test("empty and whitespace-only searches preserve original inventory and identity", () => {
  assert.deepEqual(searchDevices(nodes,""),nodes);
  assert.deepEqual(searchDevices(pcs,"   "),pcs);
  assert.equal(searchDevices(pcs,pcs[0].id)[0],pcs[0]);
});

test("zone applies to partial ID matches and survives clearing search", () => {
  assert.deepEqual(ids(nodes,"lab-switch","Engineering"),["eng-lab-switch"]);
  assert.deepEqual(ids(nodes,"eng-lab-switch","Computing"),[]);
  assert.deepEqual(searchDevices(nodes," ","Computing"),nodes.filter(n=>n.zone==="Computing"));
});

test("unmatched text returns an empty inventory", () => {
  assert.deepEqual(searchDevices(pcs,"com-lab-pcs-41"),[]);
});
