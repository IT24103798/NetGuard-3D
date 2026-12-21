import { ConfigurationAction } from "./DeviceEditor";
import { configuredGraph } from "./configuredTopology.mjs";
import {useOverlay} from "./useOverlay";
import {SecurityOverlay,SecurityBadge} from "./SecurityOverlay";
import { SceneFrame } from "./SceneTools";

import { useEffect, useState, useMemo } from "react";

import {
  getComputerLab,
  getCombinedTopology
} from "../services/labApi";

import SimulationControls from "./SimulationControls";

import {
  getSimulationStats
} from "./simulationTopology.mjs";


import ComputerLabScene from "./ComputerLabScene";

import "./ComputerLab.css";


// Individual Computing Lab page
export default function ComputerLab({
  settings,
  params,
  navigate,
  cameras,
  simulation,
  dispatchSimulation
}) {


  const [lab, setLab] = useState(null);

  const [combinedTopology, setCombinedTopology] =
  useState(null);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState(null);

  const selectedId = params.get("device");
  const overlay=useOverlay(params,navigate);
  
  const [expanded, setExpanded] = useState(true);
  function setSelectedId(id) {
    if (id) setExpanded(true);
    navigate("?mode=computers" + overlay.suffix + (id ? "&device=" + encodeURIComponent(id) : ""), true);
  }

  const [search, setSearch] = useState("");


  // Load individual computer lab data
  useEffect(() => {

    let cancelled = false;

    async function loadLab() {

      try {

        const [data, combinedData] = await Promise.all([
  getComputerLab(),
  getCombinedTopology()
]);

        if (!cancelled) {

          setLab(data);

setCombinedTopology(combinedData);

setError(null);

        }

      } catch (error) {

        if (!cancelled) {
          setError(error.message);
        }

      } finally {

        if (!cancelled) {
          setLoading(false);
        }

      }

    }

    loadLab();

    return () => {
      cancelled = true;
    };

  }, []);


// Calculate connectivity using the entire campus
const campusSimulation = useMemo(() => {

  if (!combinedTopology) {

    return {
      nodes: [],
      links: []
    };

  }

  return configuredGraph(combinedTopology, simulation.failedDevices, settings.records);
}, [combinedTopology, simulation.failedDevices, settings.records]);

// Project campus simulation results onto lab nodes.
// Preserve the original computer-room positions.

const simulatedLab = useMemo(() => {

  if (!lab) return null;

  const nodeMap = new Map(

    campusSimulation.nodes.map(node => [
      node.id,
      node
    ])

  );

  const linkMap = new Map(

    campusSimulation.links.map(link => [
      `${link.source}-${link.target}`,
      link
    ])

  );

  return {

    ...lab,

    nodes: lab.nodes.map(node => ({

      ...node,

      ...nodeMap.get(node.id),

      position: node.position

    })),

    links: lab.links.map(link => ({

      ...link,

      ...linkMap.get(
        `${link.source}-${link.target}`
      )

    }))

  };

}, [lab, campusSimulation]);


// Calculate individual PC statistics.
// Exclude the lab access switch.

const computerStats = useMemo(() => {

  const computers = (simulatedLab?.nodes ?? [])
    .filter(node =>
      node.group_id === "com-lab-pcs"
    );

  return {

    total: computers.length,

    available: computers.filter(
      node => node.deviceAvailable
    ).length,

    disabled: computers.filter(node => node.enabled === false).length,
    failed: computers.filter(
      node => node.simulatedFailure
    ).length,

    reachable: computers.filter(
      node => node.networkReachable
    ).length,

    disconnected: computers.filter(

      node =>
        node.deviceAvailable &&
        !node.networkReachable

    ).length

  };

}, [simulatedLab]);


// Statistics for the combined virtual network

const simulationStats = useMemo(() =>

  getSimulationStats(campusSimulation),

  [campusSimulation]

);

  // Find selected virtual computer
 const displayed = simulatedLab?.nodes ?? [];
 const selectedDevice = displayed.find(
  device => device.id === selectedId
);


  // Search by computer name or IP address
  const filteredDevices = displayed.filter(
    device =>

      (!overlay.enabled || overlay.markers.devices.has(device.id)) && (device.name.toLowerCase().includes(
        search.toLowerCase()
      ) ||

      (device.ip || "").includes(search))
  );


  return (

    <div className="computer-lab">


      {/* Page header */}

      <header className="computer-lab-header">

        <div>

          <h1>Computing Computer Lab</h1>

          <p>
            Faculty of Computing — VLAN 31
          </p>

        </div>

        <button
          className="computer-back-button"
          onClick={() => navigate("?mode=lab"+overlay.suffix)}
        >
          ← Back to University
        </button>

      </header>


      <div className="twin-bar">
        <div className="twin-crumbs">
          <button onClick={() => navigate("?mode=lab"+overlay.suffix)}>Campus</button> /
          <button onClick={() => navigate("?mode=lab&zone=Computing"+overlay.suffix)}>Computing Faculty</button> / Computing Lab
        </div>
        <span className="computer-simulation">

        SIMULATION MODE

      </span>
      </div>

      {loading && (
        <p>Loading Computing Lab...</p>
      )}


      {error && (
        <p className="computer-error">
          {error}
        </p>
      )}


      {!loading && !error && lab && (

        <>
        {/* Shared campus simulation controls */}

<SimulationControls
  simulation={simulation}
  dispatch={dispatchSimulation}
  devices={campusSimulation.nodes}
  stats={simulationStats}
/>

          {/* Lab statistics */}

          <div className="computer-stats">

           {[
  ["Total Computers", computerStats.total],

  ["Available Computers", computerStats.available],

  ["Reachable Computers", computerStats.reachable],

  ["Failed Computers", computerStats.failed],
  ["Disabled Computers", computerStats.disabled],

  ["Disconnected Computers", computerStats.disconnected],

  ["Network Links", lab.links.length],

  ["Active Links", computerStats.reachable],

  ["VLAN ID", lab.vlan]

].map(([label, value]) => (

              <div
                className="computer-panel"
                key={label}
              >

                <p>{label}</p>

                <h2
                  className={
                    label === "Available Computers" ||
label === "Reachable Computers"
                      ? "computer-online"
                      : ""
                  }
                >
                  {value}
                </h2>

              </div>

            ))}

          </div>


          {/* Main lab workspace */}

          <SecurityOverlay overlay={overlay} device={selectedDevice} onFocus={()=>{
            overlay.refocus();
          }}/>
          <div className="computer-layout">


            {/* Individual device inventory */}

            <aside className="computer-panel">

              <h3>Lab Devices</h3>

              <input

                className="computer-search"

                placeholder="Search PC or IP..."

                value={search}

                onChange={event => {
                  setSearch(event.target.value);
                }}

              />

              <small>
                {filteredDevices.length} {filteredDevices.length === 1 ? "node" : "nodes"} found
              </small>


              {filteredDevices.map(device => (

                <button

                  key={device.id}

                  className={
                    selectedId === device.id
                      ? "computer-device selected"
                      : "computer-device"
                  }

                  onClick={() => {
                    setSelectedId(device.id);
                  }}

                >

                  <strong>{device.name}</strong>
                  <SecurityBadge state={overlay.markers?.devices.get(device.id)}/>

                  <small>{device.ip}{device.reason !== "Online" && " / " + device.reason}</small>

                </button>

              ))}

            </aside>


            {/* 3D Computing Lab */}

           
<SceneFrame

  className="computer-panel computer-scene"

  inspector={selectedDevice && (

    <DeviceInfo
      settings={settings}
      device={selectedDevice}
      links={simulatedLab.links}
    />

  )}

  caption={
    "Simulation · " +
    (selectedDevice?.name ?? "40 PCs") +
    (simulation.visible
      ? " · Illustrative traffic"
      : "")
  }

  tools={

    <>

      <button

        aria-pressed={simulation.running}

        onClick={() => dispatchSimulation({

          type: simulation.running
            ? "pause"
            : "resume"

        })}

      >

        {simulation.running
          ? "Pause markers"
          : "Resume markers"}

      </button>


      <button

        aria-pressed={simulation.visible}

        onClick={() => dispatchSimulation({

          type: "visibility",

          value: !simulation.visible

        })}

      >

        {simulation.visible
          ? "Hide markers"
          : "Show markers"}

      </button>


      {selectedDevice && (

        <button
          onClick={() => setSelectedId(null)}
        >
          View room
        </button>

      )}

    </>

  }

>

  {reset => (

    <ComputerLabScene

      nodes={displayed}

      links={simulatedLab.links}

      selectedId={selectedId}

      onSelect={setSelectedId}

      cameras={cameras}

      markers={overlay.markers}
      reset={reset+":"+overlay.focus}

      simulation={simulation}

    />

  )}

</SceneFrame>


            <aside className="computer-panel twin-inspector">
              <button aria-expanded={expanded} aria-controls="pc-info" onClick={() => setExpanded(!expanded)}>
                Device details <span aria-hidden="true">{expanded ? "−" : "+"}</span>
              </button>
              <div id="pc-info" hidden={!expanded}>
                {selectedDevice ? <DeviceInfo settings={settings} device={selectedDevice} links={simulatedLab.links} /> :
                  <p>Select a computer or the access switch in the room or inventory.</p>}
              </div>
            </aside>
          </div>

          <p className="computer-footer">

            Educational virtual computer laboratory.
            No actual network packets are transmitted.

          </p>

        </>

      )}

    </div>

  );

}

function DeviceInfo({ device, links, settings }) {
  const count = links.filter(link => link.target === device.id || link.source === device.id).length;
  const mask = device.subnet_mask?.split(".").map(Number);
  const subnet = mask && device.ip
    ? device.ip.split(".").map((octet, i) => Number(octet) & mask[i]).join(".")
    : "Not Available";
  const fields = [
    ["Device ID", device.id], ["Name", device.name], ["Virtual IP address", device.ip],
    ["Subnet", subnet], ["Subnet mask", device.subnet_mask ?? "Not Available"], ["VLAN", device.vlan],
    ["Device type", device.type], ["Faculty", device.zone], ["Availability",
  device.deviceAvailable
    ? "AVAILABLE"
    : "UNAVAILABLE"
],

["Core Network Reachability",
  device.networkReachable
    ? "REACHABLE"
    : "NOT REACHABLE"
],

["Simulated Failure",
  device.simulatedFailure
    ? "ACTIVE"
    : "NONE"
],
  ];
  return <div className="twin-info">
    <h3>{device.name}</h3>
    <small>SIMULATION</small>
    <ConfigurationAction device={device} settings={settings} />
    <dl>{fields.map(([label,value]) => (
      <div key={label}><dt>{label}</dt>
       <dd
  style={{

    color:

      ["AVAILABLE", "REACHABLE", "NONE"]
        .includes(value)

        ? "#20d99a"

        : ["UNAVAILABLE", "ACTIVE"].includes(value)

          ? "#ff647c"

          : value === "NOT REACHABLE"

            ? "#fbbf24"

            : undefined

  }}
>
  {value}
</dd>
      </div>
    ))}</dl>
    <h4>Network statistics</h4>
    <p>Logical links · {count}</p>
    <p>Measured traffic · Not Available</p>
    {device.type === "Workstation" && <>
      <h4>Resources</h4>
      <dl>{["CPU usage", "RAM usage", "Virtual memory", "Storage"].map(label =>
        <div key={label}><dt>{label}</dt><dd>Not Available</dd></div>)}</dl>
    </>}
    <h4>Cybersecurity</h4>
    <a style={{color:"var(--cyan)"}} href={"?mode=computers&security=1&device="+encodeURIComponent(device.id)}>View security overlay</a>
    <p>Virtual response: {device.responseBlock ?? "normal"}</p>
  </div>;
}
