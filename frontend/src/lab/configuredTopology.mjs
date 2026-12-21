import campus from "./campus.json" with { type: "json" };
import { combineTopology } from "../services/labApi.js";
import { displayDevices } from "../services/configurationApi.mjs";
import { buildSimulationTopology, effectiveLinks } from "./simulationTopology.mjs";

const groupId = "com-lab-pcs";
const endpoints = new Set(["Server", "Workstation", "Laptop", "Access Point"]);

// The original endpoint defines its access segment. A switch management
// address or VLAN never determines what can transit the switch.
function mismatch(node, original) {
  if (!endpoints.has(node.type) || !original.ip) return null;
  if (node.vlan !== original.vlan) return "VLAN";
  const mask = original.subnet_mask ?? "255.255.255.0";
  if ((node.subnet_mask ?? "255.255.255.0") !== mask) return "subnet mask";
  const expected = original.ip.split(".");
  const actual = node.ip.split(".");
  return mask.split(".").some((m,i) => (actual[i] & m) !== (expected[i] & m)) ? "IP subnet" : null;
}

function reason(node) {
  if (node.responseBlock) return "Virtual traffic " + node.responseBlock;
  if (node.enabled === false) return "Administratively disabled";
  if (node.simulatedFailure) return "Simulated device failure";
  if (node.mismatch) return "Virtual configuration mismatch: " + node.mismatch;
  if (!node.deviceAvailable) return "Unavailable";
  return node.networkReachable ? "Online" : "Upstream disconnection";
}

export function configuredGraph(topology, failures = [], records = {}) {
  const failed = new Set(failures);
  const nodes = displayDevices(topology.nodes, records).map((node, i) => {
    if (node.group_id === groupId && failed.has(groupId)) failed.add(node.id);
    const response=records.responseStates?.[node.id];
    const responseBlock=records.responseStates===null?"pending":
      response && response.resulting!=="normal"?response.resulting:null;
    return {...node,response,responseBlock, mismatch: mismatch(node, topology.nodes[i])};
  });
  const graph = buildSimulationTopology(nodes, topology.links, [...failed]);
  for (const node of graph.nodes) node.reason = reason(node);
  return graph;
}

// Demand follows the share of reachable endpoints below each directed
// campus branch. The perimeter has no modeled clients of its own.
function scaleBranches(nodes, links) {
  const totals = new Map();
  const children = new Map();
  for (const {source, target} of links) {
    if (!children.has(source)) children.set(source, []);
    children.get(source).push(target);
  }
  const byId = new Map(nodes.map(n => [n.id, n]));
  function count(id) {
    if (totals.has(id)) return totals.get(id);
    const n = byId.get(id);
    const weight = endpoints.has(n.type) && n.type !== "Access Point" ? n.device_count ?? 1 : 0;
    const result = {total: weight, online: n.reachablePCs ?? (n.networkReachable ? weight : 0)};
    for (const child of children.get(id) ?? []) {
      const part = count(child);
      result.total += part.total;
      result.online += part.online;
    }
    totals.set(id, result);
    return result;
  }
  for (const link of links) {
    const {total, online} = count(link.target);
    link.demandScale = total ? online / total : 1;
  }
}

export function campusGraph(topology = campus.topology, failures = [], records = {}) {
  const group = topology.nodes.find(n => n.id === groupId);
  if (!group) return configuredGraph(topology, failures, records);
  const pcs = campus.computing.computers;
  const graph = configuredGraph(combineTopology(topology), failures, records);
  const byId = new Map(graph.nodes.map(n => [n.id, n]));
  const children = pcs.map(pc => byId.get(pc.id));
  const available = children.filter(n => n.deviceAvailable).length;
  const reachable = children.filter(n => n.networkReachable).length;
  const partial = reachable > 0 && reachable < pcs.length;
  const summary = {
    ...group, responseBlock:children.every(n=>n.responseBlock)?"blocked":null,
    blockedPCs:children.filter(n=>n.responseBlock).length, availablePCs: available, reachablePCs: reachable, partial,
    deviceAvailable: available > 0, networkReachable: reachable > 0,
    simulatedFailure: failures.includes(groupId),
    status: available ? "online" : "unreachable",
    mismatch: available > 0 && children.every(n => !n.deviceAvailable || n.mismatch)
  };
  summary.reason = partial ? "Partial availability" :
    reachable ? "Online" : summary.simulatedFailure ? "Simulated device failure" :
    !available ? "All PCs unavailable" : summary.mismatch ? "Virtual configuration mismatch" :
    "Upstream disconnection";
  byId.set(groupId, summary);
  const nodes = topology.nodes.map(n => byId.get(n.id));
  const links = effectiveLinks(nodes, topology.links);
  scaleBranches(nodes, links);
  return {nodes, links, referenceId: graph.referenceId};
}
