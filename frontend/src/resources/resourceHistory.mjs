import {maxSamples} from "../analytics/history.mjs";
import {labInventory, labResources, validDemand} from "./resourceModel.mjs";

const ids = new Set(labInventory([], {}).map(pc => pc.id));

export function initialResources() {
  return {workload:"normal", overrides:{}, history:[]};
}

export function editResources(state, {type, id, value}) {
  if (type === "resourceWorkload" && ["normal","high"].includes(value)) {
    return {...state, workload:value};
  }
  if (!ids.has(id)) return state;
  const overrides = {...state.overrides};
  if (type === "setMemory" && validDemand(value)) overrides[id] = value;
  else if (type === "clearMemory") delete overrides[id];
  else return state;
  return {...state, overrides};
}

// Called only when the shared analytics clock accepts a new observation.
export function observeResources(state, simulation, records, bucket, timestamp) {
  const {time, epoch, failedDevices} = simulation;
  const {workload, overrides, history} = state;
  const lab = labResources(labInventory(failedDevices, records), time, workload, overrides);
  const sample = {
    source:"simulation", epoch, elapsedSeconds:time, bucket, timestamp, workload,
    active:lab.active, reachable:lab.reachable, averageCpuPercent:lab.averageCpuPercent,
    ramGiB:lab.ramUsedBytes / 2 ** 30, swapGiB:lab.swapUsedBytes / 2 ** 30,
    unallocatedGiB:lab.unallocatedBytes / 2 ** 30
  };
  return {...state, history:[...history.slice(1 - maxSamples), sample]};
}
