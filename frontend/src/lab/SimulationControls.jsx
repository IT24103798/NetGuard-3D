
import { useState } from "react";
import "./SimulationControls.css";

export default function SimulationControls({
  simulation,
  dispatch,
  devices = [],
  stats = null
}) {

  const [selectedId, setSelectedId] = useState("");
  const [search, setSearch] = useState("");

  // Filter the existing virtual device inventory
  const filteredDevices = devices.filter(device => {

    const query = search.toLowerCase();

    return [
      device.id,
      device.name,
      device.type,
      device.faculty,
      device.zone
    ].some(value =>
      String(value ?? "")
        .toLowerCase()
        .includes(query)
    );

  });

  const selectedDevice = devices.find(
    device => device.id === selectedId
  );

  const isFailed =
    simulation.failedDevices.includes(selectedId);

  // Send actions only for registered virtual devices
  function failSelectedDevice() {

    if (!selectedDevice || isFailed) return;

    dispatch({
      type: "fail-device",
      deviceId: selectedId
    });

  }

  function restoreSelectedDevice() {

    if (!selectedDevice || !isFailed) return;

    dispatch({
      type: "restore-device",
      deviceId: selectedId
    });

  }

  return (

    <section className="simulation-controls">

      {/* Header */}

      <div className="simulation-header">

        <h3>Campus Simulation Controls</h3>

        <span className="simulation-source">
          SIMULATION
        </span>

      </div>


      {/* Status information */}

      <div className="simulation-summary">

        <div className="simulation-stat">

          <span>Simulation Status</span>

          <strong className={
            simulation.running
              ? "simulation-running"
              : "simulation-paused"
          }>

            {simulation.running
              ? "Running"
              : "Paused"}

          </strong>

        </div>

        <div className="simulation-stat">

          <span>Active Failures</span>

          <strong className="simulation-failed">

            {simulation.failedDevices.length}

          </strong>

        </div>

      </div>


      {/* Start, Pause, Resume and Reset */}

      <div className="simulation-row">

        <button
          type="button"
          onClick={() => dispatch({
            type: simulation.running
              ? "pause"
              : "resume"
          })}
        >

          {simulation.running
            ? "Pause"
            : "Start / Resume"}

        </button>

        <button
          type="button"
          onClick={() => dispatch({
            type: "reset"
          })}
        >

          Reset

        </button>

      </div>


      {/* Speed selection */}

      <div className="simulation-row">

        <label htmlFor="simulation-speed">
          Simulation Speed
        </label>

        <select
          id="simulation-speed"
          value={simulation.speed}
          onChange={event => dispatch({
            type: "speed",
            value: Number(event.target.value)
          })}
        >

          {[0.5, 1, 2, 3, 5].map(speed => (

            <option key={speed} value={speed}>
              {speed}x Speed
            </option>

          ))}

        </select>

      </div>


      {/* Workload selection */}

      <div className="simulation-row">

        <label htmlFor="simulation-workload">
          Network Workload
        </label>

        <select
          id="simulation-workload"
          value={simulation.workload}
          onChange={event => dispatch({
            type: "workload",
            value: event.target.value
          })}
        >

          <option value="normal">
            Normal Workload
          </option>

          <option value="high">
            High Workload
          </option>

        </select>

      </div>


      {/* Traffic visibility */}

      <label className="simulation-checkbox">

        <input
          type="checkbox"
          checked={simulation.visible}
          onChange={event => dispatch({
            type: "visibility",
            value: event.target.checked
          })}
        />

        Show Traffic Markers

      </label>


      <hr />


      {/* Virtual device failure controls */}

      <h4>Virtual Device Failure Simulation</h4>

      <input
        type="search"
        className="simulation-search"
        placeholder="Search name, ID or device type..."
        value={search}
        onChange={event => {
          setSearch(event.target.value);
          setSelectedId("");
        }}
      />

      <select
        className="simulation-device-select"
        aria-label="Select virtual device"
        value={selectedId}
        onChange={event =>
          setSelectedId(event.target.value)
        }
      >

        <option value="">
          Select a virtual device
        </option>

        {filteredDevices.map(device => (

          <option
            key={device.id}
            value={device.id}
          >

            {device.name || device.id}

            {simulation.failedDevices.includes(device.id)
              ? " - Failed"
              : ""}

          </option>

        ))}

      </select>


      {/* Selected device details */}

      {selectedDevice && (

        <div className="simulation-device-details">

          <p>
            <strong>Device ID: </strong>
            {selectedDevice.id}
          </p>

          <p>
            <strong>Type: </strong>
            {selectedDevice.type || "Virtual device"}
          </p>

          <p>
            <strong>Simulated failure: </strong>

            <span className={
              isFailed
                ? "simulation-failed"
                : "simulation-running"
            }>

              {isFailed ? "Active" : "None"}

            </span>

          </p>

        </div>

      )}


      {/* Failure and recovery buttons */}

      <div className="simulation-row">

        <button
          type="button"
          className="simulation-fail-button"
          disabled={!selectedDevice || isFailed}
          onClick={failSelectedDevice}
        >

          Simulate Failure

        </button>

        <button
          type="button"
          className="simulation-restore-button"
          disabled={!selectedDevice || !isFailed}
          onClick={restoreSelectedDevice}
        >

          Restore Device

        </button>

      </div>


      {/* List active failures */}

      <div className="simulation-failure-list">

        <h4>Active Virtual Failures</h4>

        {simulation.failedDevices.length === 0 ? (

          <p className="simulation-running">
            No active simulated failures
          </p>

        ) : (

          simulation.failedDevices.map(id => {

            const device = devices.find(
              item => item.id === id
            );

            return (

              <div
                className="simulation-failure-item"
                key={id}
              >

                <span>
                  {device?.name || id}
                </span>

                <button
                  type="button"
                  onClick={() => dispatch({
                    type: "restore-device",
                    deviceId: id
                  })}
                >

                  Restore

                </button>

              </div>

            );

          })

        )}

      </div>


      <button
        type="button"
        className="simulation-restore-button"
        disabled={
          simulation.failedDevices.length === 0
        }
        onClick={() => dispatch({
          type: "restore-all"
        })}
      >

        Restore All Devices

      </button>


      {/* Connectivity statistics */}

      {stats && (

        <>

          <hr />

          <h4>Virtual Network Statistics</h4>

          <div className="simulation-summary">

            <div className="simulation-stat">
              <span>Available Devices</span>
              <strong className="simulation-running">
                {stats.availableNodes}
              </strong>
            </div>

            <div className="simulation-stat">
              <span>Administratively Disabled</span>
              <strong>{stats.disabledNodes}</strong>
            </div>
            <div className="simulation-stat">
              <span>Failed Devices</span>
              <strong className="simulation-failed">
                {stats.failedNodes}
              </strong>
            </div>

            <div className="simulation-stat">
              <span>Reachable Devices</span>
              <strong className="simulation-running">
                {stats.reachableNodes}
              </strong>
            </div>

            <div className="simulation-stat">
              <span>Disconnected Devices</span>
              <strong className="simulation-paused">
                {stats.disconnectedNodes}
              </strong>
            </div>

            <div className="simulation-stat">
              <span>Available Links</span>
              <strong>
                {stats.activeLinks}
              </strong>
            </div>

            <div className="simulation-stat">
              <span>Unavailable Links</span>
              <strong>
                {stats.inactiveLinks}
              </strong>
            </div>

          </div>

        </>

      )}


      <p className="simulation-disclaimer">

        Virtual simulation only.
        No actual network traffic is transmitted.

      </p>

    </section>

  );

}

