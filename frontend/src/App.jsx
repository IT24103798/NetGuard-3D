import {useResponseState} from "./lab/useResponseState";
import { useAnalyticsHistory } from "./analytics/useAnalyticsHistory";
import Interfaces from "./components/Interfaces";
import { useConfigurations } from "./lab/useConfigurations";
import { DeviceEditor } from "./lab/DeviceEditor";
import DashboardShell from "./components/DashboardShell";
import { lazy, useState, useEffect} from "react";
import "./App.css";

import {
  getDevices,
  getNetworkStats,
  getTopology,
  getHistory
} from "./services/api";

import { buildAnalyticsSnapshot } from "./analytics/metrics.mjs";


const Network3D = lazy(()=>import("./Network3D"));
const NetworkCharts = lazy(()=>import("./components/NetworkCharts"));
const NetworkAnalytics = lazy(()=>import("./analytics/NetworkAnalytics"));
const ResourceMonitor = lazy(()=>import("./resources/ResourceMonitor"));
const VirtualLab = lazy(()=>import("./lab/VirtualLab.jsx"));
const ComputerLab = lazy(()=>import("./lab/ComputerLab"));

function MonitoringDashboard() {

  // Store device information
  const [devices, setDevices] = useState([]);
  
  // Store topology nodes and connections
  const [topology, setTopology] = useState({
  nodes: [],
  links: []
  });

  // Store network statistics
  const [stats, setStats] = useState(null);

  // Store backend connection status
  const [connected, setConnected] = useState(false);

  // Manage loading and error states
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
   
  // Store recent monitoring measurements
  const [history, setHistory] = useState([]);


  // Automatically retrieve network information
  useEffect(() => {

    let active = true;
    let timer;

    async function loadNetworkData() {

      try {

        // Retrieve both API responses
    const [deviceData, statsData, topologyData] =
      await Promise.all([
      getDevices(),
      getNetworkStats(),
      getTopology()
    ]);
     
    const historyData = await getHistory();

        if (!active) return;

        // Update dashboard information
        setDevices(deviceData);
        setStats(statsData);
        setTopology(topologyData);
        setConnected(true);
        setError(null);

      // Restore recent saved measurements
setHistory(
  historyData.map((sample) => ({
    ...sample,

    time: new Date(
      sample.timestamp
    ).toLocaleTimeString()
  }))
);// Restore recent saved measurements


      } catch (err) {

        if (!active) return;

        console.error("Network API error:", err);

        setConnected(false);
        setError("Unable to connect to backend");

      } finally {

        if (active) {

          setLoading(false);

          // Refresh after 3 seconds
          timer = setTimeout(loadNetworkData, 3000);
        }
      }
    }

    // Initial data request
    loadNetworkData();

    // Stop polling when component is removed
    return () => {
      active = false;
      clearTimeout(timer);
    };

  }, []);


  // Select device status color
  function getStatusColor(status) {

    if (status === "online") {
      return "green";
    }

    if (status === "unreachable") {
      return "red";
    }

    return "yellow";
  }


  return (

    <div className="app">

      {/* Main dashboard */}

      <main className="main-content" id="dashboard">

        <header className="topbar">

          <div>

            <h1>Real Network Monitoring</h1>

            <p>Real measurements · Local endpoints only</p>

            <p className="yellow">
              DATA SOURCE:{" "}
              {stats
                ? stats.source.toUpperCase()
                : "UNKNOWN"}
            </p>

          </div>

          <div className="system-status">

            <span className={connected ? "green" : "red"}>
              ●
            </span>

            {" "}

            {loading
              ? "CONNECTING..."
              : connected
                ? "SYSTEM ONLINE"
                : "BACKEND OFFLINE"}

          </div>

        </header>


        {/* Error message */}

        {error && (

          <div className="panel">

            <p className="red">{error}</p>

            <p>Displayed data may be outdated.</p>

          </div>

        )}


        {/* Network statistics */}

        <section className="stats">

          <div className="stat-card">

            <p>Total Endpoints</p>

            <h2>{stats?.total_devices ?? "--"}</h2>

            <span>Registered endpoints</span>

          </div>


          <div className="stat-card">

            <p>Online Endpoints</p>

            <h2 className="green">
              {stats?.online_devices ?? "--"}
            </h2>

            <span>Currently reachable</span>

          </div>


          <div className="stat-card">

            <p>Unreachable Endpoints</p>

            <h2 className="red">
              {stats?.unreachable_devices ?? "--"}
            </h2>

            <span>Not responding</span>

          </div>


          <div className="stat-card">

            <p>Unknown Endpoints</p>

            <h2 className="yellow">{stats?.unknown_devices ?? "--"}</h2>

            <span>Awaiting a valid measurement</span>

          </div>

        </section>


        {/* Network overview */}

        <section className="panel">

          <div className="panel-heading">

            <h2>Network Overview</h2>

            <span>
              {connected ? "CONNECTED" : "DISCONNECTED"}
            </span>

          </div>

          <p>
            Unknown Endpoints:{" "}
            {stats?.unknown_devices ?? "--"}
          </p>

          <p>
            Average Latency:{" "}
            {stats?.average_latency_ms != null
              ? `${stats.average_latency_ms} ms`
              : "N/A"}
          </p>

        </section>


        {/* Topology and security alerts */}

        <section className="content-grid">

          <div className="panel topology" id="topology">

            <div className="panel-heading">

              <h2>Network Topology</h2>

              <span>
              {connected ? "API TOPOLOGY" : "STALE DATA"}
              </span>

            </div>

            <div className="network-3d">

            <Network3D
             nodes={topology.nodes}
             links={topology.links}
             devices={devices}
             connected={connected}
            /> 

            </div>

          </div>


          <div className="panel">
            <Interfaces />

          </div>

        </section>

        {/* Real-time network analytics */}

      <NetworkCharts
      history={history}
      devices={devices}
      stats={stats}
      connected={connected}
      />


        {/* Dynamic network device table */}

        <section className="panel devices-panel" id="devices">

          <div className="panel-heading">

            <h2>Network Devices</h2>

            <span>{devices.length} ENDPOINTS</span>

          </div>


          {loading && <p>Loading network devices...</p>}


          {!loading && devices.length === 0 && (

            <p>No device information available.</p>

          )}


          <div className="device-table">

            <div className="device-row table-header">

              <span>DEVICE</span>
              <span>TYPE</span>
              <span>IP ADDRESS</span>
              <span>STATUS</span>

            </div>


            {devices.map((device) => (

              <div
                className="device-row"
                key={device.device_id}
              >

                <strong>{device.name}</strong>

                <span>{device.type}</span>

                <span>{device.ip ?? "Disconnected"}</span>

                <span className={getStatusColor(device.status)}>

                  ● {device.status.toUpperCase()}

                </span>

              </div>

            ))}

          </div>

        </section>

      </main>

    </div>

  );
}

function App() {
  const [url, setUrl] = useState(() => new URL(window.location.href));
  const mode = url.searchParams.get("mode");
  const [cameras] = useState(() => new Map());

  const [{simulation, history, resources}, reduceSimulation] = useAnalyticsHistory();

  function dispatchSimulation(action) {
    reduceSimulation({...action, records:settings.records, timestamp: Date.now()});
  }

  const resourceLab = mode === "resources" && url.searchParams.get("tab") === "lab";
  const virtual = mode === "lab" || mode === "computers" || mode === "analytics" || resourceLab;
  const settings = useResponseState(virtual,useConfigurations(virtual));

  useEffect(() => {
    if (!virtual || !simulation.running) return;
    let previous = performance.now();
    const interval = setInterval(() => {
      const now = performance.now();
      reduceSimulation({type:"tick", loading:settings.loading || settings.responsePending, records:settings.records, delta:(now-previous)/1000, timestamp:Date.now()});
      previous = now;
    }, 250);
    return () => clearInterval(interval);
  }, [virtual, simulation.running, simulation.epoch, settings.records, settings.loading, settings.responsePending, reduceSimulation]);

  useEffect(() => {
    const sync = () => setUrl(new URL(window.location.href));
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  function navigate(href, replace = false) {
    const next = new URL(href, window.location.href);
    if (next.href === window.location.href) return;
    window.history[replace ? "replaceState" : "pushState"](null, "", next);
    if (next.searchParams.get("mode") !== mode || (mode === "security" &&
        next.searchParams.get("tab") !== url.searchParams.get("tab"))) window.scrollTo(0, 0);
    setUrl(next);
  }

 
return (
  <>
  <DashboardShell mode={mode} navigate={navigate} url={url}>

    {mode === "real" && (
      <MonitoringDashboard />
    )}

    {virtual && settings.responsePending && <div className="twin-bar" role="status">
      {settings.responseError?"Response state unavailable. Virtual traffic suspended.":"Checking virtual response state..."}
      {settings.responseError && <button onClick={settings.retryResponse}>Retry responses</button>}
    </div>}
    {virtual && settings.error && <div className="twin-bar" role="status">
      Simulation settings are read-only. Using {Object.keys(settings.records).length ? "cached settings" : "topology defaults"}.
      <button disabled={settings.loading} onClick={settings.retry}>Retry connection</button>
    </div>}
    {mode === "resources" && <ResourceMonitor resources={resources} lab={resourceLab} simulation={simulation}
      dispatch={dispatchSimulation} records={settings.records}/>}
    {mode === "analytics" && (
      <NetworkAnalytics records={settings.records} snapshot={buildAnalyticsSnapshot(simulation, settings.records)} history={history} simulation={simulation} dispatch={dispatchSimulation} />
    )}
    {mode === "lab" && (
      <VirtualLab
        settings={settings}
        params={url.searchParams}
        navigate={navigate}
        cameras={cameras}
        simulation={simulation}
        dispatchSimulation={dispatchSimulation}
      />
    )}

    {mode === "computers" && (
      <ComputerLab
        settings={settings}
        params={url.searchParams}
        navigate={navigate}
        cameras={cameras}
        simulation={simulation}
        dispatchSimulation={dispatchSimulation}
      />
    )}

  </DashboardShell>
  {settings.device && <DeviceEditor settings={settings} />}
  </>
);

}

export default App;
