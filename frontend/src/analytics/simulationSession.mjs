import { simulationReducer } from "../lab/simulation.mjs";
import { buildAnalyticsSnapshot } from "./metrics.mjs";
import { intervalSeconds, recordSample } from "./history.mjs";

import {initialResources, editResources, observeResources} from "../resources/resourceHistory.mjs";

export function advance(state, action) {
  let resources = editResources(state.resources, action);
  if (resources !== state.resources) return {...state, resources};
  const simulation = simulationReducer(state.simulation, action);
  if (simulation === state.simulation) return state;
  if (simulation.epoch !== state.simulation.epoch) resources = initialResources();
  let history = simulation.epoch === state.simulation.epoch ? state.history : [];
  const bucket = Math.floor(simulation.time / intervalSeconds);
  if (action.type === "tick" && simulation.running && !action.loading &&
      bucket > (history.at(-1)?.bucket ?? 0)) {
    const snapshot = buildAnalyticsSnapshot(simulation, action.records);
    const timestamp = new Date(action.timestamp).toISOString();
    history = recordSample(history, snapshot, true, timestamp);
    resources = observeResources(resources, simulation, action.records, bucket, timestamp);
  }
  return {simulation, history, resources};
}
