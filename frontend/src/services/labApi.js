import campus from "../lab/campus.json" with { type: "json" };

export const getLabDevices = async () =>
  structuredClone(campus.devices);

export const getLabTopology = async () =>
  structuredClone(campus.topology);

export const getLabStats = async () =>
  structuredClone(campus.stats);

export const getComputerLab = async () =>
  structuredClone(campus.computing);


// Keep campus switch coordinates here. The room restores its own positions.
export function combineTopology(topology, room = campus.computing) {
  const keep = id => id !== room.group_id;
  return {
    nodes: [...topology.nodes.filter(n => keep(n.id)), ...room.computers],
    links: [...topology.links.filter(l => keep(l.source) && keep(l.target)), ...room.links],
    source: "simulation"
  };
}

export const getCombinedTopology = async () =>
  structuredClone(combineTopology(campus.topology));
