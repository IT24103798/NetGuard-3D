import { SceneFrame } from "./SceneTools";

import { useEffect, useState } from "react";

import { getComputerLab } from "../services/labApi";

import ComputerLabScene from "./ComputerLabScene";

import "./ComputerLab.css";


// Individual Computing Lab page
export default function ComputerLab({ params, navigate, cameras }) {

  const [lab, setLab] = useState(null);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState(null);

  const selectedId = params.get("device");
  const [animate, setAnimate] = useState(() => !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [expanded, setExpanded] = useState(true);
  function setSelectedId(id) {
    if (id) setExpanded(true);
    navigate("?mode=computers" + (id ? "&device=" + encodeURIComponent(id) : ""), true);
  }

  const [search, setSearch] = useState("");


  // Load individual computer lab data
  useEffect(() => {

    let cancelled = false;

    async function loadLab() {

      try {

        const data = await getComputerLab();

        if (!cancelled) {

          setLab(data);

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


  // Find selected virtual computer
  const selectedDevice = lab?.nodes.find(
    device => device.id === selectedId
  );


  // Search by computer name or IP address
  const filteredDevices = (lab?.nodes ?? []).filter(
    device =>

      device.name.toLowerCase().includes(
        search.toLowerCase()
      ) ||

      (device.ip || "").includes(search)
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
          onClick={() => navigate("?mode=lab")}
        >
          ← Back to University
        </button>

      </header>


      <div className="twin-bar">
        <div className="twin-crumbs">
          <button onClick={() => navigate("?mode=lab")}>Campus</button> /
          <button onClick={() => navigate("?mode=lab&zone=Computing")}>Computing Faculty</button> / Computing Lab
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

          {/* Lab statistics */}

          <div className="computer-stats">

            {[
              ["Total Computers", lab.total_computers],
              ["Online Computers", lab.online_computers],
              ["Network Links", lab.links.length],
              ["VLAN ID", lab.vlan]
            ].map(([label, value]) => (

              <div
                className="computer-panel"
                key={label}
              >

                <p>{label}</p>

                <h2
                  className={
                    label === "Online Computers"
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
                {filteredDevices.length} nodes found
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

                  <small>{device.ip}</small>

                </button>

              ))}

            </aside>


            {/* 3D Computing Lab */}

            <SceneFrame className="computer-panel computer-scene"
              inspector={selectedDevice && <DeviceInfo device={selectedDevice} links={lab.links} />}
              caption={"Simulation · " + (selectedDevice?.name ?? "40 PCs") + (animate ? " · Illustrative traffic" : "")}
              tools={<>
                <button aria-pressed={animate} onClick={() => setAnimate(!animate)}>
                  {animate ? "Pause markers" : "Show markers"}
                </button>
                {selectedDevice && <button onClick={() => setSelectedId(null)}>View room</button>}
              </>}>
              {reset => <ComputerLabScene nodes={lab.nodes} links={lab.links} selectedId={selectedId}
                onSelect={setSelectedId} cameras={cameras} reset={reset} animate={animate} />}
            </SceneFrame>

            <aside className="computer-panel twin-inspector">
              <button aria-expanded={expanded} aria-controls="pc-info" onClick={() => setExpanded(!expanded)}>
                Device details <span aria-hidden="true">{expanded ? "−" : "+"}</span>
              </button>
              <div id="pc-info" hidden={!expanded}>
                {selectedDevice ? <DeviceInfo device={selectedDevice} links={lab.links} /> :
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

function DeviceInfo({ device, links }) {
  const count = links.filter(link => link.target === device.id || link.source === device.id).length;
  const mask = device.subnet_mask?.split(".").map(Number);
  const subnet = mask && device.ip
    ? device.ip.split(".").map((octet, i) => Number(octet) & mask[i]).join(".")
    : "Not Available";
  const fields = [
    ["Device ID", device.id], ["Name", device.name], ["Virtual IP address", device.ip],
    ["Subnet", subnet], ["Subnet mask", device.subnet_mask ?? "Not Available"], ["VLAN", device.vlan],
    ["Device type", device.type], ["Faculty", device.zone], ["Availability", device.status.toUpperCase()],
  ];
  return <div className="twin-info">
    <h3>{device.name}</h3>
    <small>SIMULATION</small>
    <dl>{fields.map(([label,value]) => (
      <div key={label}><dt>{label}</dt>
        <dd className={label === "Availability" && value === "ONLINE" ? "computer-online" : ""}>{value}</dd>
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
    <p>Coming Soon</p>
  </div>;
}
