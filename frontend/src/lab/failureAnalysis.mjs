import { nodes, targetsFor } from "./failureScenarios.mjs";
import { getSimulationStats } from "./simulationTopology.mjs";
import { campusGraph } from "./configuredTopology.mjs";

const percent = (a,b) => b ? 100*a/b : 0;

export function analyze(ids = [], records = {}) {
  const topology = campusGraph(undefined, ids, records);
  const stats = getSimulationStats(topology);
  const reachable = new Set(topology.nodes.filter(n => n.networkReachable).map(n => n.id));
  const reachableLinks = topology.links.filter(l => l.available && reachable.has(l.source) && reachable.has(l.target)).length;
  const affected = topology.nodes.filter(n => n.partial || !n.networkReachable);
  const zones = [...new Set(nodes.map(n => n.zone))].map(zone => {
    const local = topology.nodes.filter(n => n.zone === zone);
    const lost = affected.filter(n => n.zone === zone);
    const counts = getSimulationStats({nodes:local,links:[]});
    return {zone,...counts, computers:counts.affectedPCs,
      status: !lost.length ? "Reachable" : !counts.availableNodes ? "Unavailable" :
        counts.reachableNodes ? "Partial" : "Isolated"};
  });
  return {...stats, affected, zones, affectedZones:zones.filter(z => z.status !== "Reachable"),
    availableLinks:stats.activeLinks, failedLinks:stats.inactiveLinks, reachableLinks,
    disconnectedLinks:stats.activeLinks-reachableLinks, computers:stats.affectedPCs,
    availability:percent(stats.availableNodes,stats.totalNodes),
    reachability:percent(stats.reachableNodes,stats.totalNodes),
    types:Object.fromEntries(["Server","Router","Switch","Access Point"].map(type =>
      [type,affected.filter(n => n.type === type).length]))};
}

export function preview(failed, id, custom, records) {
  const targets = targetsFor(id, custom);
  return targets && analyze([...new Set([...failed,...targets])], records);
}
