import { useLocalResources } from "./useLocalResources";
import { gib, mbps, percent, uptime, warnings } from "./localResources.mjs";

function Metric({title, value, note, children}) {
  return <article>
    <h2>{title}</h2>
    <strong>{percent(value)}</strong>
    <div className="rs-track" aria-hidden="true">
      {Number.isFinite(value) && <div style={{width:value+"%"}}/>}
    </div>
    <dl>{children}</dl>
    {note && <small>{note}</small>}
  </article>;
}

function Interfaces({rows}) {
  return <section className="rs-interfaces">
    <h2>Local network interfaces</h2>
    <p>Selected local adapters · Receive and send rates use consecutive counter readings.</p>
    {rows?.length ? <div className="rs-scroll" role="region" aria-label="Interface statistics" tabIndex={0}>
      <table>
        <thead><tr>{["Interface","Status","Received","Sent","Receive rate","Send rate"].map(label =>
          <th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{rows.map(row => <tr key={row.name}>
          <th scope="row">{row.name}</th>
          <td>{row.up == null ? "N/A" : row.up ? "Up" : "Down"}</td>
          <td>{gib(row.rx_bytes)}</td><td>{gib(row.tx_bytes)}</td>
          <td>{mbps(row.rx_bytes_per_second)}</td><td>{mbps(row.tx_bytes_per_second)}</td>
        </tr>)}</tbody>
      </table>
    </div> : <p>{rows ? "No local interfaces selected or available." : "Interface statistics unavailable."}</p>}
  </section>;
}

export default function LocalSystem() {
  const {status, data, stale, retry} = useLocalResources();
  const notes = warnings(data);
  const {cpu, ram, swap, disk} = data ?? {};
  return <>
    <div className="rs-status">
      <span role="status" className={status === "Connected" && !stale ? "rs-ready" : ""}>
        {status}{stale && data && " · Stale measurements"}
      </span>
      {status !== "Connected" && status !== "Loading" && <button onClick={retry}>Retry now</button>}
      <span>Uptime <b>{uptime(data?.uptime_seconds)}</b></span>
      <span>Last sample <b>{data ? new Date(data.measured_at_utc).toUTCString() : "N/A"}</b></span>
    </div>
    <section className="rs-grid" aria-label="System usage">
      <Metric title="CPU utilization" value={cpu?.percent} note={notes[0]}>
        <dt>Physical cores</dt><dd>{cpu?.physical_cores ?? "N/A"}</dd>
        <dt>Logical processors</dt><dd>{cpu?.logical_processors ?? "N/A"}</dd>
      </Metric>
      {[["RAM", ram], ["Swap / pagefile", swap], ["System disk", disk]].map(([title, info],i) =>
        <Metric key={title} title={title} value={info?.percent}
          note={title === "Swap / pagefile" && info?.total_bytes === 0 ? "Swap disabled" : notes[i+1]}>
          <dt>Used</dt><dd>{gib(info?.used_bytes)}</dd>
          <dt>{title === "RAM" ? "Available" : "Free"}</dt>
          <dd>{gib(info?.available_bytes ?? info?.free_bytes)}</dd>
          <dt>Total</dt><dd>{gib(info?.total_bytes)}</dd>
        </Metric>)}
    </section>
    <Interfaces rows={data?.interfaces}/>
    <p>Refreshes every 3 seconds. N/A indicates an unavailable reading. Usage notices are informational only.</p>
  </>;
}
