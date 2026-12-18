import campus from "../lab/campus.json" with { type: "json" };
import { combineTopology } from "../services/labApi.js";
import { configuredGraph } from "../lab/configuredTopology.mjs";
import { summarizeEndpoints } from "./metrics.mjs";

const zones = [
  ["Computing", "Faculty of Computing", "computingPCs"],
  ["Engineering", "Faculty of Engineering", "engineeringPCs"],
  ["Server Room", "University Server Room", "servers"]
];

export function facultyRows(snapshot) {
  return zones.map(([zone, name, key]) => {
    const {total, reachable} = snapshot.availability[key];
    const endpoints = snapshot.links.filter(link => link.endpoint && link.zone === zone);
    return {zone, name, total, reachable, affected: total - reachable,
      unit: key === "servers" ? "servers" : "wired PCs", ...summarizeEndpoints(endpoints)};
  });
}

export function inventory(failures, records) {
  return configuredGraph(combineTopology(campus.topology), failures, records).nodes;
}

const identity = node => [node.name, node.id, node.ip].join(" ");

export function activityRows(snapshot, nodes) {
  const byId = new Map(nodes.map(node => [node.id, node]));
  const group = campus.topology.nodes.find(node => node.id === campus.computing.group_id);
  byId.set(group.id, group); // Only the logical link retains this destination.
  const links = snapshot.links.map(link => {
    const from = byId.get(link.source);
    const to = byId.get(link.target);
    return {...link, from, to, search: identity(from) + " " + identity(to)};
  });
  const endpoints = new Map(links.filter(l => l.endpoint).map(l => [l.target, l]));
  const online = snapshot.availability.labPCs.reachable;
  const devices = nodes.map(node => {
    const individual = node.group_id === group.id;
    const access = endpoints.get(individual ? group.id : node.id);
    const attached = access ? [] : links.filter(l => l.source === node.id || l.target === node.id);
    function estimate(field) {
      if (!access) return null;
      if (!node.networkReachable || (individual && !online)) return 0;
      if (access[field] == null) return null;
      return access[field] / (individual ? online : 1);
    }
    return {...node, search: identity(node), reachable: node.networkReachable,
      kind: individual ? "Lab PC" : node.device_count > 1 ? "Wired group" :
        node.type === "Laptop" ? "Wireless group" : node.type,
      demandMbps: estimate("demandMbps"), throughputMbps: estimate("throughputMbps"), attached};
  });
  return {devices, links};
}

export function filterRows(rows, {query = "", zone, availability, kind, congestion, sort} = {}) {
  const term = query.trim().toLowerCase();
  const result = rows.filter(row => row.search.toLowerCase().includes(term) &&
    (!zone || row.zone === zone) &&
    (!availability || row.reachable === (availability === "reachable")) &&
    (!kind || row.kind === kind) && (!congestion || row.trafficStatus === congestion));
  if (sort === "throughputMbps" || sort === "utilizationPercent") {
    result.sort((a,b) => (b[sort] ?? -1) - (a[sort] ?? -1));
  }
  return result;
}
