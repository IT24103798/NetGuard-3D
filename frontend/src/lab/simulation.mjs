
/*
 * NetGuard 3D - Campus Simulation Engine
 *
 * All activity is virtual.
 * No real network traffic is transmitted.
 */


// Default simulation state
export function initialSimulation(
  reducedMotion = false
) {

  return {

    running: !reducedMotion,

    speed: 1,

    visible: true,

    workload: "normal",

    failedDevices: [],

    epoch: 0

  };

}


// Manage campus simulation actions
export function simulationReducer(state, action) {

  switch (action.type) {


    // Start or resume simulation
    case "start":
    case "resume":

      return {
        ...state,
        running: true
      };


    // Pause simulation
    case "pause":

      return {
        ...state,
        running: false
      };


    // Change animation speed
    case "speed":

      if (![0.5, 1, 2, 3, 5].includes(action.value)) {
        return state;
      }

      return {
        ...state,
        speed: action.value
      };


    // Show or hide traffic markers
    case "visibility":

      return {
        ...state,
        visible: Boolean(action.value)
      };


    // Change campus workload
    case "workload":

      if (!["normal", "high"].includes(action.value)) {
        return state;
      }

      return {
        ...state,
        workload: action.value
      };


    // Simulate a virtual device failure
    case "fail-device":

      if (
        typeof action.deviceId !== "string" ||
        !action.deviceId.trim() ||
        state.failedDevices.includes(action.deviceId)
      ) {
        return state;
      }

      return {

        ...state,

        failedDevices: [
          ...state.failedDevices,
          action.deviceId
        ]

      };


    // Restore a failed virtual device
    case "restore-device":

      return {

        ...state,

        failedDevices: state.failedDevices.filter(
          id => id !== action.deviceId
        )

      };


    // Restore every virtual device
    case "restore-all":

      return {
        ...state,
        failedDevices: []
      };


    // Reset simulation settings
    case "reset":

      return {

        ...initialSimulation(),

        running: false,

        epoch: state.epoch + 1

      };


    default:

      return state;

  }

}


// Advance simulation time
export function advanceTime(
  time,
  delta,
  simulation
) {

  if (!simulation.running) {
    return time;
  }

  const safeDelta = Math.min(
    Math.max(delta, 0),
    0.05
  );

  return time + safeDelta * simulation.speed;

}


// Number of visual markers per active link
export function getMarkerCount(workload) {

  return workload === "high" ? 4 : 2;

}


// Calculate illustrative packet movement
export function markerProgress(
  time,
  index,
  lane,
  workload
) {

  const multiplier =
    workload === "high" ? 1.6 : 1;

  return (

    time * 0.28 * multiplier +

    index * 0.382 +

    lane * 0.25

  ) % 1;

}
