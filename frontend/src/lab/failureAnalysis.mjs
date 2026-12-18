import { nodes, links, targetsFor } from "./failureScenarios.mjs";
import { buildSimulationTopology, getSimulationStats } from "./simulationTopology.mjs";

function model(ids) {
  return buildSimulationTopology(nodes, links, ids);
}
const baseline = model([]);
const normallyReachable = new Set(baseline.nodes.filter(n => n.networkReachable).map(n => n.id));
const sumPCs = list => list.reduce((sum,n) => sum + (n.type === "Workstation" ? n.device_count : 0), 0);
const percent = (a,b) => b ? 100*a/b : 0;

export function analyze(ids = []) {
  const topology = model(ids);
  const stats = getSimulationStats(topology);
  const reachable = new Set(topology.nodes.filter(n => n.networkReachable).map(n => n.id));
  const reachableLinks = topology.links.filter(l => l.available && reachable.has(l.source) && reachable.has(l.target)).length;
  const affected = topology.nodes.filter(n => normallyReachable.has(n.id) && !n.networkReachable);
  const zones = [...new Set(nodes.map(n => n.zone))].map(zone => {
    const local = topology.nodes.filter(n => n.zone === zone);
    const lost = affected.filter(n => n.zone === zone);
    const counts = getSimulationStats({nodes:local,links:[]});
    return {zone,...counts, computers:sumPCs(lost),
      status: !lost.length ? "Reachable" : !counts.availableNodes ? "Unavailable" :
        counts.reachableNodes ? "Partial" : "Isolated"};
  });
  return {...stats, affected, zones, affectedZones:zones.filter(z => z.status !== "Reachable"),
    availableLinks:stats.activeLinks, failedLinks:stats.inactiveLinks, reachableLinks,
    disconnectedLinks:stats.activeLinks-reachableLinks, computers:sumPCs(affected),
    availability:percent(stats.availableNodes,stats.totalNodes),
    reachability:percent(stats.reachableNodes,stats.totalNodes),
    types:Object.fromEntries(["Server","Router","Switch","Access Point"].map(type =>
      [type,affected.filter(n => n.type === type).length]))};
}

export function preview(failed, id, custom) {
  const targets = targetsFor(id, custom);
  return targets && analyze([...new Set([...failed,...targets])]);
}
