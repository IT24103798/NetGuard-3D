import FailureScenarioPanel from "./FailureScenarioPanel";
import { ConfigurationAction } from "./DeviceEditor";
import { campusGraph } from "./configuredTopology.mjs";
import {useOverlay} from "./useOverlay";
import {SecurityOverlay,SecurityBadge} from "./SecurityOverlay";
import { SceneFrame } from "./SceneTools";
import { zones } from "./zones";


import { useEffect, useState, useMemo } from "react";

import LabScene from "./LabScene";

import {
  getLabTopology,
  getLabStats
} from "../services/labApi";

import "./VirtualLab.css";

import SimulationControls from "./SimulationControls";

import {
  getSimulationStats
} from "./simulationTopology.mjs";

import {
  buildTrafficSnapshot,
  getTrafficStatistics
} from "./trafficSimulation.mjs";

import TrafficStatistics from "./TrafficStatistics";

import LinkInspector from "./LinkInspector";

export default function VirtualLab({
  settings,
  params,
  navigate,
  cameras,
  simulation,
  dispatchSimulation
}) {

  const [topology, setTopology] = useState({
    nodes: [],
    links: []
  });
  const trafficTime = simulation.time;

// Store the currently selected network link
const [selectedLinkId, setSelectedLinkId] =
  useState(null);

  const [stats, setStats] = useState(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const selectedId = params.get("device");
  const overlay=useOverlay(params,navigate);
  const activeZone = [...Object.keys(zones), "Core"].includes(params.get("zone")) ? params.get("zone") : "All";
  const logical = params.get("view") === "logical" || activeZone === "Core";
  function show(zone, topologyView, id, replace = false) {
    const next = new URLSearchParams({mode: "lab"});
    if (zone !== "All") next.set("zone", zone);
    if (topologyView) next.set("view", "logical");
    if (id) next.set("device", id);
    navigate("?" + next + overlay.suffix, replace);
  }
  function openZone(zone) {
    setDeviceSearch("");
    show(zone, logical || zone === "Core");
  }
 function setSelectedId(id) {

  // Close the link inspector
  setSelectedLinkId(null);

  show(activeZone, logical, id, true);

}

// Select a virtual network connection
function handleLinkSelect(linkId) {

  // Clear the selected device
  show(activeZone, logical, null, true);

  // Select the network link
  setSelectedLinkId(linkId);

}
  function onOpenLab() {
    navigate("?mode=computers"+overlay.suffix);
  }

  const [error, setError] = useState(null);

  const [loading, setLoading] = useState(true);

  const [deviceSearch, setDeviceSearch] = useState("");



  // Load virtual network information
  useEffect(() => {

    let active = true;

    async function loadLab() {

      try {

        const [topologyData, statsData] =
          await Promise.all([
            getLabTopology(),
            getLabStats()
          ]);

        if (!active) return;

        setTopology(topologyData);

        setStats(statsData);

        setError(null);

      } catch (err) {

        if (active) {
          setError(err.message);
        }

      } finally {

        if (active) {
          setLoading(false);
        }

      }
    }

    loadLab();

    return () => {
      active = false;
    };

  }, []);

  // Calculate current virtual campus connectivity

const simulatedTopology = useMemo(
  () => campusGraph(topology, simulation.failedDevices, settings.records),
  [topology, simulation.failedDevices, settings.records]
);

// Calculate current simulation statistics

const simulationStats = useMemo(() => {

  return getSimulationStats(
    simulatedTopology
  );

}, [simulatedTopology]);


// Generate live virtual network traffic metrics
const trafficSnapshot = useMemo(() => {

  return buildTrafficSnapshot(

    simulatedTopology.nodes,

    simulatedTopology.links,

    simulation.workload,

    trafficTime

  );

}, [

  simulatedTopology,

  simulation.workload,

  trafficTime

]);

// Calculate live campus-wide traffic statistics
const trafficStats = useMemo(() => {

  return getTrafficStatistics(
    trafficSnapshot
  );

}, [trafficSnapshot]);

// Retrieve live metrics for the selected link
const selectedLink = trafficSnapshot.find(
  link =>
    `${link.source}-${link.target}` === selectedLinkId
);

  // Get selected device information
  const displayed = simulatedTopology.nodes;
  const selectedDevice = displayed.find(
  (node) => node.id === selectedId
);

  // Filter virtual devices by faculty and search text
const filteredDevices = displayed.filter(device => {

  const matchesZone =
    activeZone === "All" ||
    device.zone === activeZone;

  const query = deviceSearch.toLowerCase();

  const matchesSearch =
    device.name.toLowerCase().includes(query) ||
    (device.ip || "").includes(query);

  return matchesZone && matchesSearch && (!overlay.enabled || overlay.markers.devices.has(device.id));

});

  return (

    <section className="virtual-lab">


      <header className="lab-header">

        <div>

          <h1>Virtual University</h1>

          <p>
            Simulated campus · No physical devices required
          </p>

        </div>

        <span className="lab-mode">
          SIMULATION MODE
        </span>

      </header>
      <div className="twin-bar">
        <div className="twin-crumbs">
          <button onClick={() => { setDeviceSearch(""); show("All", false); }}>Campus</button>
          {activeZone !== "All" && <span> / {zones[activeZone]?.name ?? "Core Network"}</span>}
        </div>
        {activeZone !== "All" && <button onClick={() => openZone("All")}>Back to campus</button>}
        <button className="open-lab" onClick={onOpenLab}>
          Open Computing Lab · 40 PCs
        </button>
      </div>
      {loading && (

        <p>Loading virtual lab...</p>

      )}


      {error && (

        <div className="lab-error">
          Unable to load virtual lab: {error}
        </div>

      )}


      {!loading && !error && (

        <>

          <SecurityOverlay overlay={overlay} device={selectedDevice} onFocus={()=>{
            if (!logical) show(selectedDevice.zone,true,selectedId);
            overlay.refocus();
          }}/>
          <div className="lab-layout">


            {/* Left network inventory panel */}

            <aside className="lab-panel">

              <h3>{activeZone === "All" ? "Network Devices" : activeZone + " inventory"}</h3>


<input
  className="lab-search"
  placeholder="Search name or IP..."
  value={deviceSearch}
  onChange={event => {
    setDeviceSearch(event.target.value);
  }}
/>

<select
  className="lab-zone-select"
  value={activeZone}
  onChange={event => {
    openZone(event.target.value);
  }}
>

  <option value="All">All Network Zones</option>

  <option value="Core">Core Network</option>

  <option value="Server Room">Server Room</option>

  <option value="Computing">Faculty of Computing</option>

  <option value="Engineering">Faculty of Engineering</option>

</select>

<small className="lab-result-count">
  {filteredDevices.length} {filteredDevices.length === 1 ? "node" : "nodes"} found
</small>


              {filteredDevices.map((device) => (

                <button

                  key={device.id}

                  className={
                    selectedId === device.id
                      ? "lab-device active"
                      : "lab-device"
                  }

                  onClick={() => {
                    setSelectedId(device.id);
                  }}

                >

                  <strong>{device.name}</strong>
                  <SecurityBadge state={overlay.markers?.devices.get(device.id)}/>

                  <small>
                    {device.ip || "Virtual WAN"}{device.reason !== "Online" && " / " + device.reason}
                  </small>

                </button>

              ))}

            </aside>


            {/* Central interactive 3D scene */}

            <SceneFrame className="lab-panel lab-scene" caption="Simulation · Drag to orbit / Scroll to zoom"
              tools={<>
                {activeZone !== "All" && <button onClick={() => openZone("All")}>Campus overview</button>}
                {activeZone === "Computing" && <button onClick={onOpenLab}>Enter lab</button>}
                <button aria-pressed={!logical} onClick={() => show(activeZone === "Core" ? "All" : activeZone, false, selectedId)}>Campus 3D</button>
                <button aria-pressed={logical} onClick={() => show(activeZone, true, selectedId)}>Logical topology</button>
              </>}>
             {reset => (

  <LabScene

  nodes={displayed}

  links={trafficSnapshot}

  selectedId={selectedId}

  onSelect={setSelectedId}

  selectedLinkId={selectedLinkId}

  onLinkSelect={handleLinkSelect}

  zone={activeZone}

  onZone={openZone}

  logical={logical}

  cameras={cameras}

  markers={overlay.markers}
      reset={reset+":"+overlay.focus}

  simulation={simulation}

/>

)}
            </SceneFrame>

            {/* Right device details panel */}

            <aside className="lab-panel">
              {selectedLink && (

  <LinkInspector

    link={selectedLink}

    nodes={simulatedTopology.nodes}

    onClose={() => setSelectedLinkId(null)}

  />

)}

              <h3>{selectedDevice ? "Node Details" : "Explore campus"}</h3>
              {!selectedLink && (

  <>

    {/* Existing Node Details and Explore Campus content */}

  </>

)}
              {!selectedDevice && <>
                {Object.entries(zones).map(([key, info]) => (
                  <button key={key} className="twin-zone" style={{"--zone":info.color}}
                    aria-pressed={activeZone === key} onClick={() => openZone(key)}>{info.name}</button>
                ))}
                {activeZone === "Computing" && <button className="lab-open-computer-button" onClick={onOpenLab}>
                  Enter Computing Lab
                </button>}
              </>}

              {selectedDevice ? (



                <div className="lab-details">

                  <button className="twin-zone" onClick={() => setSelectedId(null)}>Clear selection</button>
                  <h2>{selectedDevice.name}</h2>
                  <ConfigurationAction device={selectedDevice} settings={settings} />
                  <p>Subnet mask</p>
                  <strong>{selectedDevice.subnet_mask ?? "Not set"}</strong>

                  <p>Device ID</p>

                  <strong>
                    {selectedDevice.id}
                  </strong>

                  <p>IP Address</p>

                  <strong>
                    {selectedDevice.ip || "Virtual WAN"}
                  </strong>

                  <p>Device Type</p>

                  <strong>
                    {selectedDevice.type}
                  </strong>


<p>Network Zone</p>

<strong>
  {selectedDevice.zone || "Not assigned"}
</strong>

<p>VLAN ID</p>

<strong>
  {selectedDevice.vlan ?? "Not assigned"}
</strong>

<p>Represented Devices</p>

<strong>
  {selectedDevice.device_count ?? 1}
</strong>


                 <p>Device Availability</p>

<strong
  style={{
    color: selectedDevice.deviceAvailable
      ? "#20d99a"
      : "#ff647c"
  }}
>
  {selectedDevice.deviceAvailable
    ? selectedDevice.partial ? "PARTIAL" : "AVAILABLE"
    : "UNAVAILABLE"}
</strong>


<p>Core Network Reachability</p>

<strong
  style={{
    color: selectedDevice.networkReachable
      ? "#20d99a"
      : "#fbbf24"
  }}
>
  {selectedDevice.networkReachable
    ? "REACHABLE"
    : "NOT REACHABLE"}
</strong>


<p>Simulated Failure</p>

<strong
  style={{
    color: selectedDevice.simulatedFailure
      ? "#ff647c"
      : "#20d99a"
  }}
>
  {selectedDevice.simulatedFailure
    ? "ACTIVE"
    : "NONE"}
</strong>


<p>Data Source</p>

<strong>SIMULATION</strong>

                  {selectedDevice.id === "com-lab-pcs" && (
  <button
    className="lab-open-computer-button"
    onClick={onOpenLab}
  >
    Open Computer Lab (40 PCs)
  </button>
)}

                </div>

              ) : (

                <p>
                  Select a building to filter the inventory. Select a device for details.
                </p>

              )}

            </aside>

          </div>


          <div className="twin-bar">
            <button
              type="button"
              aria-expanded={detailsOpen}
              aria-controls="campus-details"
              onClick={() => setDetailsOpen(open => !open)}
            >
              <span aria-hidden="true">{detailsOpen ? "−" : "+"}</span>
              {detailsOpen ? " Minimize details" : " Show simulation details"}
            </button>
          </div>
        <div id="campus-details" hidden={!detailsOpen}>
        {/* Campus-wide simulation controls */}

<SimulationControls
  simulation={simulation}
  dispatch={dispatchSimulation}
  devices={simulatedTopology.nodes}
  stats={simulationStats}
/>
<FailureScenarioPanel records={settings.records} simulation={simulation} dispatch={dispatchSimulation} selected={selectedId}
  select={id=>{
    setSelectedLinkId(null);
    show("All",true,id,true);
    requestAnimationFrame(()=>document.querySelector(".lab-scene")?.scrollIntoView({block:"center"}));
  }}/>
{/* Live virtual network performance */}

<TrafficStatistics
  stats={trafficStats}
  simulation={simulation}
/>

          {/* Network statistics */}


<div className="lab-stats">

  {[


  ["Topology Nodes", stats?.total_devices],

  ["Available Nodes", simulationStats.availableNodes],

  ["Reachable Nodes", simulationStats.reachableNodes],

  ["Failed Nodes", simulationStats.failedNodes],

  ["Disconnected Nodes", simulationStats.disconnectedNodes],

  ["Network Links", stats?.total_links],

  ["Available Links", simulationStats.activeLinks],

  ["Unavailable Links", simulationStats.inactiveLinks],

  ["Total PCs", stats?.total_pcs],
  ["Affected PCs", simulationStats.affectedPCs],
  ["Reachable PCs", stats?.total_pcs - simulationStats.affectedPCs],
  ["Disabled Nodes", simulationStats.disabledNodes],

  ["Servers", stats?.total_servers],

  ["Switches", stats?.total_switches],

  ["Routers", stats?.total_routers],

  ["Access Points", stats?.total_access_points]

].map(([label, value]) => (

    <div className="lab-panel" key={label}>

      <p>{label}</p>

      <h2
       className={
  label === "Available Nodes" ||
  label === "Reachable Nodes"
    ? "lab-green"
    : ""
}
      >
        {value ?? "--"}
      </h2>

    </div>

  ))}

</div>



        </div>

          <p className="lab-notice">

            Educational virtual network model.
            No actual network packets are transmitted.

          </p>

        </>

      )}

    </section>

  );
}
