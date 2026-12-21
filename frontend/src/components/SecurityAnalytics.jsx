import {useState} from "react";
import {AreaChart,Area,CartesianGrid,ResponsiveContainer,Tooltip,XAxis,YAxis} from "recharts";
import {socRead,downloadReport} from "../services/securityApi";
import {useRead} from "./useSecurityRead";
import {LoadState,Source} from "./SocShared";
import {RiskBadge} from "./Risk";
import {utc} from "./socRoutes";
import "./SecurityAnalytics.css";

const periods={"24h":"Last 24 hours","7d":"Last 7 days","30d":"Last 30 days","90d":"Last 90 days",custom:"Custom UTC dates"};
const duration=n=>n==null?"Unavailable":n<60?n+" s":n<3600?(n/60).toFixed(1)+" min":(n/3600).toFixed(1)+" h";
const labels={investigating:"Under investigation",none:"No scored risk",acknowledge:"Acknowledged",isolate:"Isolated",restore:"Restored"};

function Bars({title,counts,unavailable}) {
  const rows=Object.entries(counts).sort((a,b)=>b[1]-a[1]);
  return <section className="sec-panel"><header><h2>{title}</h2></header>
    {!rows.length && <p>{unavailable?"Unavailable for real-local records":"No matching records"}</p>}
    {rows.map(([name,value])=><div className="soc-category" key={name}>
      <span>{Object.hasOwn(labels,name)?labels[name]:name}</span><b>{value}</b>
      <progress data-level={name} aria-label={name} value={value} max={rows[0][1]}/>
    </div>)}
  </section>;
}

function Reports({filters,summary}) {
  const {data,error}=useRead(socRead,JSON.stringify({path:"reports",query:{}}));
  const [busy,setBusy]=useState("");
  const [message,setMessage]=useState("");
  async function download(id) {
    setBusy(id);
    setMessage("");
    try {
      await downloadReport(id,filters);
      setMessage("CSV download requested.");
    } catch(err) {
      setMessage(err.message);
    } finally {
      setBusy("");
    }
  }
  return <section className="sec-panel report-center">
    <header><h2>Report Center</h2><button onClick={()=>window.print()}>Print executive summary</button></header>
    <small>Current filters · UTC · Up to 5,000 rows · Empty downloads include column headers</small>
    {error?<p role="alert">Report list unavailable. Refresh to retry.</p>:!data?<p>Loading reports…</p>:
      data.map(r=>{
        const count=r.id==="executive"?1:summary[r.id];
        return <div className="soc-entry" key={r.id}>
          <div><strong>{r.title}</strong><small>{r.description} {count==null?"Unavailable":count===0?"No matching records":count+" rows"}</small>
            <details><summary>Preview columns</summary>{r.fields.join(" · ")}</details></div>
          <button disabled={!!busy || count==null} aria-label={"Download "+r.title} onClick={()=>download(r.id)}>
            {busy===r.id?"Preparing…":"CSV ↓"}</button>
        </div>;
      })}
    <span role="status">{message}</span>
  </section>;
}

function Snapshot({data,revision}) {
  const {filters:f,summary:s}=data;
  const short=data.activity.length<=24 && Date.parse(f.end)-Date.parse(f.start)<=86400000;
  return <>
    <header className="analytics-scope"><Source value={f.source}/>{utc(f.start)} – {utc(f.end)}
      <small>{["faculty","device_id","category","status","severity"].filter(k=>f[k]).map(k=>k+" · "+f[k]).join(" / ")}</small>
    </header>
    <dl className="sec-totals">{[["Security events",s.events],["Alerts created",s.alerts],["Devices with active alerts",s.devices],["Incidents created",s.incidents]].map(([k,v])=>
      <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    <section className="sec-panel"><header><h2>Activity over time</h2><small>UTC · {short?"Hourly":"Daily"}</small></header>
      <div className="soc-keys"><span>Events</span><span>Alerts</span></div>
      <div className="soc-plot">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <AreaChart data={data.activity} margin={{left:-20,right:12,top:12}}>
            <CartesianGrid vertical={false} stroke="#25405b"/>
            <XAxis dataKey="start" tickFormatter={v=>short?v.slice(11,16):v.slice(5,10)} minTickGap={25}/>
            <YAxis allowDecimals={false}/>
            <Tooltip labelFormatter={utc} contentStyle={{background:"#0b2036",border:"1px solid #355575"}}/>
            <Area dataKey="events" stroke="#56e4ff" fill="#56e4ff" fillOpacity={.14} isAnimationActive={false}/>
            <Area dataKey="alerts" stroke="#ffb374" fill="#ffb374" fillOpacity={.1} isAnimationActive={false}/>
          </AreaChart>
        </ResponsiveContainer>
        {!s.events && !s.alerts && <span className="soc-zero">No matching activity</span>}
      </div>
      <details className="soc-values"><summary>Interval counts</summary>{data.activity.map(b=><div key={b.start}>{utc(b.start)} · {b.events} events · {b.alerts} alerts</div>)}</details>
    </section>
    <div className="soc-pair">
      <Bars title="Alert severity" counts={data.severity}/>
      <Bars title="Alert categories" counts={data.categories}/>
      <Bars title="Matched detection rules" counts={data.rules}/>
      <section className="sec-panel"><header><h2>Faculty and zone comparison</h2></header>
        {!Object.keys(data.zones).length && <p>No matching zones</p>}
        {Object.entries(data.zones).map(([zone,v])=><div className="soc-entry" key={zone}><strong>{zone}</strong>{v.events} events · {v.alerts} alerts</div>)}
      </section>
      <section className="sec-panel"><header><h2>Highest-risk devices</h2><small>Top 10 · Active alerts</small></header>
        {!data.devices.length && <p>No devices with matching active alerts</p>}
        {data.devices.slice(0,10).map(d=><div className="soc-entry" key={d.device_id}><strong>{d.device_id}</strong>{d.active} active<RiskBadge item={{...d,risk_score:d.score}}/></div>)}
      </section>
      <Bars title="Incident lifecycle" counts={data.statuses}/>
      <section className="sec-panel"><header><h2>Resolution and investigation</h2></header>
        <dl>{[["Resolved or closed",s.resolved],["Cases with timing",s.timed_cases],["Mean investigation",duration(s.mean_investigation_seconds)],["Mean creation to resolution",duration(s.mean_resolution_seconds)]].map(([k,v])=>
          <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      </section>
      <Bars title="Virtual response actions" counts={data.actions} unavailable={s.responses==null}/>
    </div>
    <section className="sec-panel"><header><h2>Recent virtual responses</h2><small>Latest 10 · Simulation only</small></header>
      {!data.history.length && <p>{s.responses==null?"Unavailable for real-local records":"No matching actions"}</p>}
      {data.history.map(r=><div key={r.id} className="soc-entry"><strong>{r.device_id}</strong>{r.action} · {r.outcome}<small>{utc(r.timestamp)}</small></div>)}
    </section>
    <Reports key={revision+JSON.stringify(f)} filters={f} summary={s}/>
  </>;
}

export default function SecurityAnalytics({source,period,revision,reload}) {
  const [filters,set]=useState({source:source||"simulation",period:Object.hasOwn(periods,period)?period:"7d"});
  const [dates,choose]=useState({start:"",end:""});
  const custom=filters.period==="custom";
  const valid=!custom || (dates.start && dates.end && dates.start<=dates.end && Date.parse(dates.end)-Date.parse(dates.start)<=365*86400000);
  const query={...filters};
  if (custom && valid) {
    query.start=new Date(dates.start).toISOString();
    query.end=new Date(Date.parse(dates.end)+86400000).toISOString();
  }
  const {data,error}=useRead(valid?socRead:skip,JSON.stringify({path:"analytics/summary",query}),revision);
  function select(field,title,values,all=true) {
    return <label>{title}<select value={filters[field]??""} onChange={e=>set({...filters,
      ...(field==="source"?{device_id:"",faculty:"",category:""}:{}),[field]:e.target.value})}>
      {all && <option value="">All</option>}
      {(Array.isArray(values)?values.map(v=>[v,v]):Object.entries(values)).map(([k,v])=><option key={k} value={k}>{v}</option>)}
    </select></label>;
  }
  return <div className="security-analytics">
    <section className="sec-panel analytics-filters">
      {select("period","Reporting period",periods,false)}
      {custom && ["start","end"].map(k=><label key={k}>{k} date UTC<input type="date" value={dates[k]} onChange={e=>choose({...dates,[k]:e.target.value})}/></label>)}
      {select("source","Report source",{simulation:"Simulation",real_local:"Real local"},false)}
      {select("severity","Severity",["critical","high","medium","low","unclassified","none"])}
      {select("category","Security category",data?.options.categories??[])}
      {select("device_id","Device",data?.options.devices??[])}
      {select("faculty","Faculty or zone",["Computing","Engineering","Server Room","Core","Unassigned"])}
      {select("status","Incident status",["open","investigating","resolved","closed"])}
    </section>
    {!valid?<p role="status">Choose both UTC dates in order, up to 366 days inclusive.</p>:!data?
      <LoadState error={error} retry={reload}/>:<Snapshot data={data} revision={revision}/>}
  </div>;
}

async function skip(){return null;}
