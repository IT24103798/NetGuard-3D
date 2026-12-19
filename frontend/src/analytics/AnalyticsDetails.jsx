import { useEffect, useMemo, useRef, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip } from "recharts";
import { activityRows, facultyRows, filterRows, inventory } from "./breakdowns.mjs";

const numbers = new Intl.NumberFormat("en-US", {maximumFractionDigits: 4});
const fmt = (value, unit = "") => Number.isFinite(value) ? numbers.format(value) + unit : "N/A";

function FacultyComparison({rows}) {
  return <section className="an-detail">
    <div className="an-heading"><h2>Faculty Network Analytics</h2><span className="ng-caption">SIMULATION DATA</span></div>
    <p>Wireless groups contribute traffic. PC counts cover wired devices only.</p>
    <div className="an-zones">
      {rows.map(row => <article key={row.zone}>
        <h3>{row.name}</h3>
        <strong>{row.reachable} / {row.total} {row.unit} reachable</strong>
        <dl>
          <dt>Affected</dt><dd>{row.affected}</dd>
          <dt>Offered demand</dt><dd>{fmt(row.demandMbps," Mbps")}</dd>
          <dt>Throughput</dt><dd>{fmt(row.throughputMbps," Mbps")}</dd>
          <dt>Utilization</dt><dd>{fmt(row.weightedUtilizationPercent,"%")}</dd>
          <dt>Mean latency</dt><dd>{fmt(row.averageLatencyMs," ms")}</dd>
          <dt>Mean packet loss</dt><dd>{fmt(row.averagePacketLossPercent,"%")}</dd>
        </dl>
      </article>)}
    </div>
    <div className="an-charts">
      {[["throughputMbps","Throughput","Mbps","#53e5ce"],["weightedUtilizationPercent","Utilization","%","#bba2ff"]]
        .map(([key,label,unit,color]) => <article key={key}>
          <h3>{label} <small>{unit}</small></h3>
          <ResponsiveContainer width="100%" height={145} minWidth={0}>
            <BarChart data={rows} layout="vertical" margin={{right:22}}>
              <XAxis tick={{fill:"#b5cce5"}} type="number" domain={[0,unit === "%" ? 100 : "auto"]} minTickGap={16}/>
              <YAxis tick={{fill:"#b5cce5"}} type="category" dataKey="zone" width={88} tickLine={false}/>
              <Tooltip cursor={{fill:"#182f46"}} isAnimationActive={false}
                contentStyle={{background:"#071120",border:"1px solid #355374"}}/>
              <Bar dataKey={key} name={label} unit={" " + unit} fill={color}
                barSize={14} radius={[0,4,4,0]} isAnimationActive={false}/>
            </BarChart>
          </ResponsiveContainer>
        </article>)}
    </div>
  </section>;
}

function Identity({node}) {
  return <>{node.name}<small>{node.id}</small></>;
}

function Status({row}) {
  return <span className={row.reachable ? "an-online" : "an-offline"}>
    {row.reachable ? "Reachable" : "Unreachable"}
    {row.reason !== "Online" && <small>{row.reason}</small>}
  </span>;
}

function DeviceCells({row}) {
  return <>
    <td><Identity node={row}/></td>
    <td>{row.kind}<small>{row.zone}</small></td>
    <td>{row.ip ?? "N/A"}<small>VLAN {row.vlan ?? "N/A"}</small></td>
    <td><Status row={row}/></td>
    {row.attached.length ? <td colSpan={2}>
      <details><summary>{row.attached.length} attached {row.attached.length === 1 ? "link" : "links"}</summary>
        {row.attached.map(l => <small key={l.target}>
          {l.from.name} → {l.to.name} · {fmt(l.utilizationPercent,"%")} · {l.trafficStatus ?? l.reason}
        </small>)}
      </details>
    </td> : <><td>{fmt(row.demandMbps)}</td><td>{fmt(row.throughputMbps)}</td></>}
  </>;
}

function LinkCells({row}) {
  return <>
    <td><Identity node={row.from}/></td><td><Identity node={row.to}/><small>{row.zone}</small></td>
    {[row.capacityMbps,row.demandMbps,row.throughputMbps,row.utilizationPercent,
      row.latencyMs,row.packetLossPercent].map((v,i) => <td key={i}>{fmt(v)}</td>)}
    <td><Status row={row}/></td>
    <td className={"an-" + row.trafficStatus}>{row.trafficStatus ?? "N/A"}</td>
  </>;
}

const deviceHead = ["Device","Type / zone","Virtual IP","Core Reachability","Demand (Mbps)","Throughput (Mbps)"];
const linkHead = ["Source","Destination","Capacity (Mbps)","Demand (Mbps)","Throughput (Mbps)",
  "Utilization (%)","Latency (ms)","Loss (%)","Core Reachability","Congestion"];

function ActivityTable({rows, links = false, pc}) {
  const [filters,setFilters] = useState(() => pc ? {query:pc.id} : {});
  const section = useRef(null);
  const selectedId = pc?.id;
  useEffect(() => {
    if (selectedId) section.current.scrollIntoView({block:"center"});
  }, [selectedId]);
  const shown = filterRows(rows, filters);
  const title = links ? "Network Link Performance" : "Device Activity";
  const options = key => [...new Set(rows.map(r => r[key]))].sort().map(v => [v,v]);
  const update = key => event => setFilters({...filters,[key]:event.target.value});
  const sort = [["throughputMbps","Highest throughput"]];
  if (links) sort.push(["utilizationPercent","Highest utilization"]);
  const choices = [
    ["zone",links ? "All destination zones" : "All zones",options("zone")],
    ["availability","Core Reachability (all)",[["reachable","Reachable"],["offline","Unreachable"]]],
    links ? ["congestion","All congestion levels",["normal","moderate","congested"].map(v => [v,v])]
      : ["kind","All device types",options("kind")],
    ["sort","Topology order",sort]
  ];
  return <section ref={section} className="an-detail" aria-label={title}>
    <div className="an-heading"><h2>{title}</h2><span>{shown.length} of {rows.length}</span></div>
    {pc && <a className="pc-return" href={pc.room}>Return to Computing Lab · {pc.id}</a>}
    <p>{links ? "Logical campus links · Search either end of a link." :
      "Estimated simulation allocations · Reachable lab PCs share their group traffic equally. Infrastructure rows show attached links."}</p>
    <div className="an-filters">
      <input type="search" aria-label={title + " search"} placeholder="Name, virtual IP or ID"
        value={filters.query ?? ""} onChange={update("query")}/>
      {choices.map(([key,label,items]) => <select key={key} aria-label={title + " " + (key === "availability" ? "Core Reachability" : key)}
        value={filters[key] ?? ""} onChange={update(key)}>
        <option value="">{label}</option>
        {items.map(([value,text]) => <option key={value} value={value}>{text}</option>)}
      </select>)}
      <button onClick={() => setFilters({})}>Clear filters</button>
    </div>
    {shown.length ? <div className="an-scroll" tabIndex={0} role="region" aria-label={title + " table"}>
      <table aria-label={title}>
        <thead><tr>{(links ? linkHead : deviceHead).map(text => <th key={text} scope="col">{text}</th>)}</tr></thead>
        <tbody>{shown.map(row => <tr aria-current={selectedId && row.id === selectedId ? "true" : undefined}
          key={links ? row.source + ">" + row.target : row.id}>
          {links ? <LinkCells row={row}/> : <DeviceCells row={row}/>}
        </tr>)}</tbody>
      </table>
    </div> : <p role="status">No matching {links ? "links" : "devices"}. Try clearing the filters.</p>}
  </section>;
}

export default function AnalyticsDetails({pc, snapshot, failures, records}) {
  const nodes = useMemo(() => inventory(failures, records), [failures, records]);
  const rows = activityRows(snapshot, nodes);
  return <>
    <FacultyComparison rows={facultyRows(snapshot)}/>
    <ActivityTable key={pc?.id} pc={pc} rows={rows.devices}/>
    <ActivityTable rows={rows.links} links/>
  </>;
}
