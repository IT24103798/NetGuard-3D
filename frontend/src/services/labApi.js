// The virtual views never contact the monitoring API or simulated hosts.
import campus from "../lab/campus.json";

export const getLabDevices = async () => structuredClone(campus.devices);
export const getLabTopology = async () => structuredClone(campus.topology);
export const getLabStats = async () => structuredClone(campus.stats);
export const getComputerLab = async () => structuredClone(campus.computing);
