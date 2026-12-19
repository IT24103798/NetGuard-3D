import { useReducer } from "react";
import { initialSimulation } from "../lab/simulation.mjs";
import { initialResources } from "../resources/resourceHistory.mjs";
import { advance } from "./simulationSession.mjs";

export function useAnalyticsHistory() {
  return useReducer(advance, undefined, () => ({
    simulation: initialSimulation(window.matchMedia("(prefers-reduced-motion: reduce)").matches),
    history: [], resources: initialResources()
  }));
}
