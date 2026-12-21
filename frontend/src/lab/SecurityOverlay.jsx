import {memo,useState} from "react";
import {levels,inventory,sceneHref} from "../services/deviceSecurity";
import {socRead} from "../services/securityApi";
import {useRead} from "../components/useSecurityRead";
import {utc} from "../components/socRoutes";
import {Evidence} from "../components/SecuritySimulation";
import "./SecurityOverlay.css";

export function SecurityBadge({state}) {
  if (!state) return null;
  const [color,label]=levels[state.level];
  return <span className="threat-badge" style={{"--risk":color}}>
    {label}{state.count!=null && " · "+state.count}
    {state.affected!=null && <span>{state.affected} affected · {state.unclassified} unclassified</span>}
  </span>;
}

function Alert({item}) {
  const [open,setOpen]=useState(false);
  return <details onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary>{item.category} · {item.severity} · {utc(item.timestamp)}</summary>
    <p>{item.explanation ?? "Detection explanation unavailable"}</p>
    <a href={"?mode=security&tab=alerts&source=simulation&period=all&alert="+encodeURIComponent(item.id)}>Open SOC alert →</a>
    {item.incident_id && <a href={"?mode=security&tab=incidents&case="+encodeURIComponent(item.incident_id)}>Open incident {item.incident_id}</a>}
    {open && (item.evidence_id ? <Evidence id={item.event_id}/> : <p>Evidence unavailable</p>)}
  </details>;
}

function Recent({id,revision}) {
  const {data,error}=useRead(socRead,JSON.stringify({path:"alerts",query:{
    source:"simulation",device_id:id,limit:3,sort:"newest"
  }}),revision);
  if (error) return <span role="alert">Alert details unavailable. Refresh to retry.</span>;
  if (!data) return <span role="status">Loading alerts…</span>;
  return data.items.length ? data.items.map(item=><Alert key={item.id} item={item}/>) : "No recent alerts recorded.";
}

function Details({device:d,state,revision}) {
  return <section className="threat-details" aria-label="Device security">
    <div><strong>{d.name} · {d.id}</strong>
      <div>{d.zone} · {d.type} · {d.ip || "IP unavailable"} · VLAN {d.vlan??"unavailable"}</div>
      <div>Availability {d.deviceAvailable==null?"unknown":d.deviceAvailable?"available":"unavailable"} · {d.reason}</div>
    </div>
    <div><SecurityBadge state={state}/>
      <div>Risk {state?.score==null?"unscored":state.score+"/100"} · {state?.count??"Unknown"} active alerts</div>
      <div>Virtual response: {d.responseBlock??"normal"}</div>
      {d.response && <>
        <a href={"?mode=security&tab=responses&device="+encodeURIComponent(d.id)}>Response history</a>
        <a href={"?mode=security&tab=incidents&case="+encodeURIComponent(d.response.incident_id)}>Related case</a>
      </>}
      <small>Simulation only · Security unverified</small>
    </div>
    <div><strong>Recent alerts</strong>
      {d.id==="com-lab-pcs" ? <a href="?mode=computers&security=1">Inspect individual computers →</a> :
        <Recent id={d.id} revision={revision}/>}</div>
  </section>;
}

function FindDevice() {
  const [query,setQuery]=useState("");
  const results=query.trim() ? inventory.filter(d=>[d.name,d.id,d.ip].join(" ").toLowerCase().includes(query.trim().toLowerCase())) : [];
  return <div className="threat-find">
    <input type="search" value={query} aria-label="Find virtual device" placeholder="Find name, ID or IP"
      onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==="Escape") setQuery("");}}/>
    {query.trim() && <div>{!results.length && "No matching devices"}
      {results.map(d=><a key={d.id} href={sceneHref({source:"simulation",device_id:d.id})}
        onClick={()=>setQuery("")}>{d.name} · {d.id}</a>)}</div>}
  </div>;
}

export const SecurityOverlay=memo(function SecurityOverlay({overlay:o,device,onFocus}) {
  return <section className={"threat-tools"+(o.enabled?" is-on":"")}>
    <div className="threat-row">
      <button aria-pressed={o.enabled} onClick={o.toggle}>Security overlay · {o.enabled?"On":"Off"}</button>
      {o.enabled && <>
        <FindDevice/>
        <select aria-label="Security severity" value={o.filter} onChange={e=>o.select(e.target.value)}>
          <option value="">All severities</option>
          {Object.entries(levels).map(([key,[,label]])=><option key={key} value={key}>{label}</option>)}
        </select>
        <button disabled={!device} onClick={onFocus}>Focus selected</button>
        <button aria-pressed={o.auto} onClick={()=>o.setAuto(!o.auto)}>Auto · {o.auto?"60s":"Off"}</button>
        <button onClick={o.refresh}>{o.error?"Retry security":"Refresh security"}</button>
        <a href="?mode=security&source=simulation&period=all">SOC Overview →</a>
      </>}
    </div>
    {o.enabled && <>
      <div className="threat-row threat-legend">
        {Object.entries(levels).map(([level])=><SecurityBadge key={level} state={{level}}/>)}
      </div>
      <div className="threat-status">Simulation only · All time · Traffic shows network activity · {" "}
        {o.error?<span role="alert">Security data unavailable</span>:o.state.updated?
          "Updated "+utc(o.state.updated):<span role="status">Loading security…</span>}
      </div>
      {device && <Details device={device} state={o.state.devices.get(device.id)} revision={o.revision}/>}
    </>}
  </section>;
});
