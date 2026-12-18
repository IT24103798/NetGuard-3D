import { useReducer } from "react";
import { initialSimulation, simulationReducer } from "../lab/simulation.mjs";
import { buildAnalyticsSnapshot } from "./metrics.mjs";
import { intervalSeconds, recordSample } from "./history.mjs";

function advance(state, action) {
  const simulation = simulationReducer(state.simulation, action);
  if (simulation === state.simulation) return state;
  let history = simulation.epoch === state.simulation.epoch ? state.history : [];
  const bucket = Math.floor(simulation.time / intervalSeconds);
  if (action.type === "tick" && simulation.running && !action.loading &&
      bucket > (history.at(-1)?.bucket ?? 0)) {
    const snapshot = buildAnalyticsSnapshot(simulation, action.records);
    history = recordSample(history, snapshot, true, new Date(action.timestamp).toISOString());
  }
  return {simulation, history};
}

export function useAnalyticsHistory() {
  return useReducer(advance, undefined, () => ({
    simulation: initialSimulation(window.matchMedia("(prefers-reduced-motion: reduce)").matches),
    history: []
  }));
}
