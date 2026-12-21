import {sceneHref} from "../services/deviceSecurity";
import {AreaChart, Area, CartesianGrid, XAxis, YAxis, PieChart, Pie, ResponsiveContainer, Tooltip} from "recharts";
import {useRead} from "./useSecurityRead";
import {socRead} from "../services/securityApi";
import {RiskBadge} from "./Risk";
import {socHref,utc} from "./socRoutes";
import {LoadState,Source} from "./SocShared";

const metrics = [
  ["events","Security events","M4 5h16M4 12h10M4 19h13","Stored records"],
  ["active_alerts","Active alerts","M12 3 2 21h20zM12 10v4m0 3v.2","Includes acknowledged"],
  ["identities","Monitored identities","M2 4h20v13H2zM8 21h8m-4-4v4","Current inventory"],
  ["open_incidents","Open incidents","M3 5h7l2 3h9v11H3z","Unavailable until Phase 28"]
];
const palette = {critical:"#ff8798",high:"#ffb374",medium:"#ffe080",low:"#67dfff",unclassified:"#b4c5dc",none:"#8394ae"};
const tip = {background:"#0b2036",border:"1px solid #37546d",borderRadius:10,color:"white"};
const number = n => n == null ? "Unavailable" : n.toLocaleString();

function Timeline({data}) {
  const {activity,period,summary} = data;
  const short = period==="24h" || (period==="all" && Date.parse(activity[1].start)-Date.parse(activity[0].start)<86400000);
  const format = value => short ? value.slice(11,16) : value.slice(5,10);
  return <section className="sec-panel soc-trend">
    <header><h2>Security activity</h2><small>UTC · Created in range</small></header>
    <div className="soc-keys"><span>Events</span><span>Active alerts</span></div>
    <div className="soc-plot">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <AreaChart data={activity} margin={{top:10,right:15,bottom:0,left:-20}}>
          <defs><linearGradient id="soc-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#41dafa" stopOpacity={.35}/><stop offset="100%" stopColor="#41dafa" stopOpacity={0}/>
          </linearGradient></defs>
          <CartesianGrid vertical={false} stroke="#20374e" strokeDasharray="4 5"/>
          <XAxis dataKey="start" tickFormatter={format} tickLine={false} axisLine={false} minTickGap={24} tickMargin={10}/>
          <YAxis allowDecimals={false} domain={[0,n=>Math.max(1,n)]} tickLine={false} axisLine={false}/>
          <Tooltip labelFormatter={utc} contentStyle={tip} isAnimationActive={false}/>
          <Area dataKey="events" name="Events" stroke="#56e4ff" strokeWidth={2} fill="url(#soc-fill)" isAnimationActive={false}/>
          <Area dataKey="alerts" name="Active alerts" stroke="#ffb374" strokeWidth={2} fill="none" isAnimationActive={false}/>
        </AreaChart>
      </ResponsiveContainer>
      {!summary.events && !summary.active_alerts && <span className="soc-zero">No activity in this range</span>}
    </div>
    <details className="soc-values"><summary>View interval counts</summary>
      {activity.map(row=><div key={row.start}>{utc(row.start)} · {row.events} events · {row.alerts} active alerts</div>)}
    </details>
  </section>;
}

function Distribution({summary}) {
  const levels = Object.entries(palette).map(([name,fill])=>({name,fill,
    value:name==="none" ? summary.no_risk_alerts : summary[name+"_alerts"]})).filter(d=>d.name!=="none" || d.value);
  return <section className="sec-panel">
    <header><h2>Alert severity</h2><small>Active</small></header>
    <div className="soc-distribution">
      <div className="soc-ring">
        {summary.active_alerts>0 && <PieChart width={146} height={146}>
          <Pie data={levels.filter(d=>d.value)} dataKey="value" innerRadius={54} outerRadius={68}
            stroke="#0d1d32" startAngle={90} endAngle={-270} isAnimationActive={false}/>
        </PieChart>}
        <div><b>{number(summary.active_alerts)}</b><small>Active</small></div>
      </div>
      <dl>{levels.map(d=><div key={d.name}><dt><i style={{background:d.fill}}/>{d.name==="none"?"No scored risk":d.name}</dt>
        <dd>{number(d.value)}</dd></div>)}</dl>
    </div>
  </section>;
}

function Recent({name,items,scope}) {
  return <section className="sec-panel">
    <header><h2>Recent {name}</h2><a href={socHref(name,scope)}>View {name} →</a></header>
    {!items.length && <p>No {name==="alerts"?"active alerts":"events"} in this range.</p>}
    {items.map(item=><div className="soc-entry" key={item.id}>
      <div><strong>{item.category ?? "Uncategorized"}</strong>
        <small>{item.device_id} · <Source value={item.source}/></small></div>
      <div>{name==="alerts" && <RiskBadge item={item}/>}<small>{utc(item.timestamp)}</small></div>
    </div>)}
  </section>;
}

export default function SocOverview({source,period,revision,reload}) {
  const {data,error}=useRead(socRead,JSON.stringify({path:"overview",query:{source,period}}),revision);
  if (!data) return <LoadState error={error} retry={reload}/>;
  const {summary,health,categories,identities}=data;
  return <>
    <div className="soc-health">
      <span data-ok={health.detection_enabled}>Detection {health.detection_enabled?"enabled":"unavailable"} · Synthetic only</span>
      <span data-ok={health.database==="available"}>Database {health.database}</span>
      <span data-ok={health.integration==="available"}>Integration {health.integration}</span>
      <span data-ok={health.event_service==="validation_only"}>Events · {health.event_service==="validation_only"?"Validation only":"Unavailable"}</span>
      <small>Updated {utc(data.as_of)}</small>
    </div>
    <dl className="soc-metrics sec-totals">{metrics.map(([key,label,path,note])=>
      <div key={key}><dt><svg aria-hidden="true" viewBox="0 0 24 24"><path d={path}/></svg>{label}</dt>
        <dd>{number(key==="identities"?identities:summary[key])}</dd><small>{note}</small></div>)}</dl>
    <div className="soc-pair soc-main">
      <Timeline data={data}/><Distribution summary={summary}/>
    </div>
    <div className="soc-pair">
      <section className="sec-panel"><header><h2>Alert categories</h2><small>Active</small></header>
        {Object.keys(categories).length ? Object.entries(categories).map(([category,count])=>
          <div key={category} className="soc-category"><span>{category}</span><b>{count}</b>
          <progress aria-label={category} value={count} max={summary.active_alerts}/></div>) :
          <p>No active alerts to group.</p>}
      </section>
      <section className="sec-panel"><header><h2>Highest-risk devices</h2><a href={socHref("risk",{source,period})}>Assess risk →</a></header>
        {!summary.priority_devices.length && <p>No devices with active alerts.</p>}
        {summary.priority_devices.map(d=><div className="soc-entry" key={d.source+d.device_id}>
          <div><strong>{d.device_id}</strong> {sceneHref(d) && <a href={sceneHref(d)}>View in 3D &rarr;</a>}<small><Source value={d.source}/> · {d.active_alerts} active</small></div>
          <RiskBadge item={d}/>
        </div>)}
      </section>
      <Recent name="alerts" items={data.recent_alerts} scope={{source,period}}/>
      <Recent name="events" items={data.recent_events} scope={{source,period}}/>
    </div>
    <small>Current inventory includes virtual groups. Counts use record creation time. Empty results do not verify security.</small>
  </>;
}
