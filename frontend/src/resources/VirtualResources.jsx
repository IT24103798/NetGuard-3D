import { useMemo, useState } from "react";
import { labInventory, labResources, searchDevices } from "./resourceModel.mjs";
import { gib, percent } from "./localResources.mjs";

import MemoryPanel from "./MemoryPanel";
import ResourceCharts from "./ResourceCharts";

function Summary({lab}) {
  const capacity = bytes => (bytes / 2 ** 30).toLocaleString("en-US") + " GiB";
  const cards = [
    ["Virtual PCs", lab.total, "Active", lab.active + " / " + lab.total,
      "Reachable", lab.reachable + " / " + lab.total],
    ["Virtual CPU cores", lab.cores, "Active cores", lab.activeCores,
      "Mean CPU (active PCs)", percent(lab.averageCpuPercent)],
    ["Installed RAM", capacity(lab.ramBytes), "Active pool", capacity(lab.activeRamBytes),
      "Used", gib(lab.ramUsedBytes), "Available", gib(lab.ramAvailableBytes)],
    ["Simulated swap", capacity(lab.swapBytes), "Active pool", capacity(lab.activeSwapBytes),
      "Used", gib(lab.swapUsedBytes)],
    ["Virtual storage", capacity(lab.storageBytes), "Used (all PCs)", capacity(lab.storageUsedBytes),
      "Free", capacity(lab.storageBytes - lab.storageUsedBytes)]
  ];
  return <section className="rs-grid vr-grid" aria-label="Lab capacity and usage">
    {cards.map(([title,value,...items]) => <article key={title}>
      <h2>{title}</h2><strong>{value}</strong>
      <dl>{items.map((item,i) => i%2 ? <dd key={i}>{item}</dd> : <dt key={i}>{item}</dt>)}</dl>
    </article>)}
  </section>;
}

export default function VirtualResources({pc, onSelectPC, resources, simulation, dispatch, records}) {
  const [query,setQuery] = useState("");
  const {time, speed, running, failedDevices} = simulation;
  const nodes = useMemo(() => labInventory(failedDevices, records), [failedDevices, records]);
  const lab = labResources(nodes, time, resources.workload, resources.overrides);
  const rows = searchDevices(lab.devices, query);
  return <>
    <div className="vr-controls">
      <strong>{running ? "Running" : "Paused"} · {time.toFixed(1)} s</strong>
      <button onClick={() => dispatch({type:running ? "pause" : time ? "resume" : "start"})}>
        {running ? "Pause" : time ? "Resume" : "Start"}
      </button>
      <button onClick={() => dispatch({type:"reset"})}>Reset simulation</button>
      <label>Speed <select value={speed} onChange={event =>
        dispatch({type:"speed",value:Number(event.target.value)})}>
        {[0.5,1,2,3,5].map(n => <option key={n} value={n}>{n}×</option>)}
      </select></label>
      <label>Resource workload <select value={resources.workload}
        onChange={event=>dispatch({type:"resourceWorkload", value:event.target.value})}>
        <option value="normal">Normal</option><option value="high">High</option>
      </select></label>
    </div>
    <Summary lab={lab}/>
    <p>{gib(lab.memoryBytes)} installed RAM + swap. Suspended PCs release RAM and swap but retain storage.
      {" "}Disconnected PCs can continue computing.</p>
    <p className="vr-warning">{lab.warningCount} PCs with resource warnings · {gib(lab.unallocatedBytes)} unallocated</p>
    <MemoryPanel selection={pc} onSelectPC={onSelectPC} lab={lab} dispatch={dispatch} epoch={simulation.epoch}/>
    <ResourceCharts history={resources.history}/>
    <section className="rs-interfaces">
      <div className="vr-search">
        <h2>Computing Lab · {rows.length} of {lab.total} PCs</h2>
        <input type="search" placeholder="Name, ID or virtual IP" aria-label="Search virtual PCs"
          value={query} onChange={event=>setQuery(event.target.value)}/>
      </div>
      <p>Each PC has 4 cores, 8 GiB RAM, 4 GiB swap and 256 GiB storage. Expand a name for memory details.</p>
      {rows.length ? <div className="rs-scroll vr-scroll" tabIndex={0} role="region" aria-label="Virtual PC usage">
        <table>
          <thead><tr>{["Virtual PC","Virtual IP","CPU","RAM used","Swap used","Storage used","Compute","Network"]
            .map(label=><th key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody>{rows.map(pc=><tr key={pc.id}>
            <th scope="row">
              <details>
                <summary>{pc.name}</summary>
                <small>Requested {gib(pc.requestedBytes)}</small>
                <small>RAM utilization {percent(pc.ramPercent)}</small>
                <small>Unallocated {gib(pc.unallocatedBytes)}</small>
              </details>
              <small>{pc.id}{pc.manualGiB !== null && " · Manual"}</small>
              {pc.warnings.map(message=><small className="vr-warning" key={message}>{message}</small>)}
            </th>
            <td>{pc.ip ?? "N/A"}<small>VLAN {pc.vlan ?? "N/A"}</small></td>
            <td>{percent(pc.cpuPercent)}</td>
            <td>{gib(pc.ramUsedBytes)}</td>
            <td>{gib(pc.swapUsedBytes)}</td>
            <td>{gib(pc.storageUsedBytes)}</td>
            <td className={pc.active ? "vr-on" : "vr-off"}>{pc.active ? "Active" : "Suspended"}</td>
            <td className={pc.reachable ? "vr-on" : "vr-off"}>
              {pc.reachable ? "Reachable" : "Disconnected"}
              {!pc.reachable && <small>{pc.reason}</small>}
            </td>
          </tr>)}</tbody>
        </table>
      </div> : <p role="status">No matching PCs. Clear the search to see the full lab.</p>}
    </section>
  </>;
}
