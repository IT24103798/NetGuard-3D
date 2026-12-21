
/*
 * NetGuard 3D - Virtual Connectivity Model
 *
 * This module calculates connectivity using
 * application topology data only.
 */


// Apply simulated failures to registered nodes
export function effectiveNodes(
  nodes,
  failedDevices = []
) {

  const failed = new Set(failedDevices);

  return nodes.map(node => {

    const available =

      node.status === "online" && node.enabled !== false &&

      !failed.has(node.id);

    return {

      ...node,

      status: available
        ? "online"
        : "unreachable",

      deviceAvailable: available,

      simulatedFailure: failed.has(node.id)

    };

  });

}


// Determine which logical links are available
export function effectiveLinks(nodes, links) {

  const nodeMap = new Map(

    nodes.map(node => [
      node.id,
      node
    ])

  );

  return links.map(link => {

    const source = nodeMap.get(link.source);

    const target = nodeMap.get(link.target);

    const available = Boolean(

      source?.deviceAvailable &&

      target?.deviceAvailable &&
      (!source.responseBlock || source.responseBlock==="restricted") &&
      (!target.responseBlock || target.responseBlock==="restricted") && !source.mismatch && !target.mismatch

    );

    return {

      ...link,

      available,

      status: available
        ? "online"
        : "unreachable"

    };

  });

}


// Build virtual network adjacency graph
export function buildGraph(nodes, links) {

  const graph = new Map();

  nodes.forEach(node => {

    if (node.deviceAvailable && !node.responseBlock) {

      graph.set(node.id, []);

    }

  });

  links.forEach(link => {

    if (

      link.available &&

      graph.has(link.source) &&

      graph.has(link.target)

    ) {

      graph.get(link.source).push(
        link.target
      );

      graph.get(link.target).push(
        link.source
      );

    }

  });

  return graph;

}


// Calculate reachable devices from a reference node
export function reachableFrom(graph, startId) {

  const visited = new Set();

  if (!graph.has(startId)) {

    return visited;

  }

  const queue = [startId];

  visited.add(startId);

  let index = 0;

  while (index < queue.length) {

    const current = queue[index++];

    for (const next of graph.get(current) ?? []) {

      if (!visited.has(next)) {

        visited.add(next);

        queue.push(next);

      }

    }

  }

  return visited;

}


// Build the current simulation topology
export function buildSimulationTopology(

  nodes,

  links,

  failedDevices = [],

  referenceId = "core-switch"

) {

  const updatedNodes = effectiveNodes(

    nodes,

    failedDevices

  );

  const updatedLinks = effectiveLinks(

    updatedNodes,

    links

  );

  const graph = buildGraph(

    updatedNodes,

    updatedLinks

  );

  const reachable = reachableFrom(

    graph,

    referenceId

  );

  return {

    nodes: updatedNodes.map(node => ({

      ...node,

      networkReachable: reachable.has(node.id)

    })),

    links: updatedLinks,

    referenceId

  };

}


// Calculate virtual topology statistics
export function getSimulationStats(topology) {

  const nodes = topology.nodes;

  const links = topology.links;

  return {

    totalNodes: nodes.length,

    availableNodes: nodes.filter(
      node => node.deviceAvailable
    ).length,

    disabledNodes: nodes.filter(node => node.enabled === false).length,
    unavailableNodes: nodes.filter(node => !node.deviceAvailable).length,
    affectedPCs: nodes.reduce((sum, node) => {
      if (node.type !== "Workstation") return sum;
      const count = node.device_count ?? 1;
      return sum + count - (node.reachablePCs ?? (node.networkReachable ? count : 0));
    }, 0),

    failedNodes: nodes.filter(
      node => node.simulatedFailure
    ).length,

    reachableNodes: nodes.filter(
      node => node.networkReachable
    ).length,

    disconnectedNodes: nodes.filter(

      node =>
        node.deviceAvailable &&
        !node.networkReachable

    ).length,

    totalLinks: links.length,

    activeLinks: links.filter(
      link => link.available
    ).length,

    inactiveLinks: links.filter(
      link => !link.available
    ).length,

    source: "simulation"

  };

}
