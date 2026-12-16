import campus from "../lab/campus.json";

export const getLabDevices = async () =>
  structuredClone(campus.devices);

export const getLabTopology = async () =>
  structuredClone(campus.topology);

export const getLabStats = async () =>
  structuredClone(campus.stats);

export const getComputerLab = async () =>
  structuredClone(campus.computing);


// Build a combined campus and individual PC topology
export const getCombinedTopology = async () => {

  const campusTopology = await getLabTopology();

  const computerLab = await getComputerLab();

  // The aggregate PC group is replaced by its
  // 40 individual computers in the combined graph.

  const campusNodes = campusTopology.nodes.filter(
    node => node.id !== "com-lab-pcs"
  );

  const campusLinks = campusTopology.links.filter(
    link =>
      link.source !== "com-lab-pcs" &&
      link.target !== "com-lab-pcs"
  );

  // Use a Map to prevent duplicate device IDs.
  const nodeMap = new Map(
    campusNodes.map(node => [node.id, node])
  );

  for (const node of computerLab.nodes) {

    if (!nodeMap.has(node.id)) {

      nodeMap.set(node.id, node);

    }

  }

  return {

    nodes: [...nodeMap.values()],

    links: [
      ...campusLinks,
      ...computerLab.links
    ],

    source: "simulation"

  };

};
