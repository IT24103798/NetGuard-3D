import {LocalEvidence} from "./LocalMonitoring";
import {useState} from "react";
import {socRead,writeIncident} from "../services/securityApi";
import {sceneHref} from "../services/deviceSecurity";
import {useRead} from "./useSecurityRead";
import {LoadState,Pager,Source} from "./SocShared";
import {utc} from "./socRoutes";
import {RiskBadge,RiskDetails} from "./Risk";
import {Evidence} from "./SecuritySimulation";
import "./Incidents.css";

const labels={open:"Open",investigating:"Under investigation",resolved:"Resolved",closed:"Closed"};
const href=id=>"?mode=security&tab=incidents&case="+encodeURIComponent(id);

function Action({children,submit,label}) {
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  async function save(e) {
    e.preventDefault();
    const form=e.currentTarget;
    setBusy(true);
    setError("");
    try {
      await submit(Object.fromEntries(new FormData(form)));
      form.reset();
    } catch(err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return <form onSubmit={save} className="case-action">
    {children}
    <button disabled={busy}>{busy?"Saving…":label}</button>
    {error && <span role="alert">{error}</span>}
  </form>;
}

export function CaseSelection({picked,setPicked}) {
  const [link,setLink]=useState(false);
  if (!picked.length) return null;
  async function submit({id,title,description}) {
    const alert_ids=picked.map(a=>a.id);
    const result=link ? await writeIncident(id.trim(),"alerts",{alert_ids}) :
      await writeIncident("","",{alert_ids,title,description,source:picked[0].source});
    location.assign(href(result.id));
  }
  return <section className="case-box">
    <header><strong>{picked.length} selected · <Source value={picked[0].source}/></strong>
      <button onClick={()=>setPicked([])}>Clear selection</button>
      <button onClick={()=>setLink(!link)}>{link?"New incident":"Link to existing incident"}</button></header>
    <small>{picked.map(a=>a.device_id+" · "+a.category).join(", ")}</small>
    <Action key={String(link)} submit={submit} label={link?"Link alerts":"Create incident"}>
      {link?<input required name="id" aria-label="Incident ID" placeholder="Existing incident ID" maxLength={128}/>:
        <><input required name="title" aria-label="Incident title" placeholder="Incident title" maxLength={200}/>
        <textarea required name="description" aria-label="Incident description" placeholder="Why investigate these alerts?" maxLength={4000}/></>}
    </Action>
  </section>;
}

function Finding({alert:a,event}) {
  const [open,setOpen]=useState(false);
  return <details className="case-finding" onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary>{a.device_id} · {a.category} · <RiskBadge item={a}/> · {utc(a.timestamp)}</summary>
    <p>Alert {a.id} · {a.status} · {a.rule_id} · {a.rule_name} · Version {a.rule_version??"unavailable"}</p>
    {a.explanation??"Detection explanation unavailable"}
    {event && <p>Event {event.id} · {utc(event.timestamp)}<br/>{event.description}</p>}
    {a.source==="simulation" && <a href={"?mode=security&tab=responses&device="+encodeURIComponent(a.device_id)+"&alert="+encodeURIComponent(a.id)}>Manage virtual response</a>}
    <RiskDetails item={a}/>
    {open && (a.source==="simulation" && a.evidence_id ? <Evidence id={a.event_id}/> :
      a.source==="real_local" && a.category==="Local security snapshot"?<LocalEvidence id={a.event_id}/>:<small>Evidence unavailable</small>)}
  </details>;
}

function CaseView({data:d,reload}) {
  const timeline=[
    ...d.events.map(e=>({...e,operation:"Event · "+e.device_id,note:e.description})),
    ...d.alerts.map(a=>({...a,operation:"Alert · "+a.device_id,note:a.id+" · "+a.severity})),
    ...d.timeline
  ].sort((a,b)=>Date.parse(a.timestamp)-Date.parse(b.timestamp));
  const [action,setAction]=useState(d.status==="closed"?"investigating":"");
  const reopen=action==="investigating" && d.status!=="open";
  async function submit({note}) {
    await writeIncident(d.id,action?"status":"notes",action?{status:action,note}:{note});
    setAction("");
    reload();
  }
  return <>
    <section className="sec-panel case-box">
      <header><h2>{d.title}</h2><Source value={d.source}/><RiskBadge item={d}/><strong>{labels[d.status]}</strong></header>
      <small>Incident ID · {d.id}</small>
      <p>{d.description??"Legacy case · description unavailable"}</p>
      <small>Created {utc(d.timestamp)} · Updated {utc(d.updated_at)}</small>
      <h3>Affected devices</h3>
      {d.device_ids.map(id=>{
        const url=sceneHref({device_id:id,source:d.source});
        return <div key={id}>{id} {url && <a href={url}>View in 3D →</a>}</div>;
      })}
      <h3>Related alerts and evidence</h3>
      {!d.alerts.length && "No associated alerts."}
      {d.alerts.map(a=><Finding key={a.id} alert={a} event={d.events.find(e=>e.id===a.event_id)}/>)}
    </section>
    <section className="sec-panel case-box">
      <h2>Investigation timeline</h2>
      <ol>{timeline.map(e=><li key={e.audit_id??e.operation+e.id}><small>{utc(e.timestamp)} · {e.operation}</small>{e.note}</li>)}</ol>
      {!d.timeline.length && <p>No investigation history recorded.</p>}
      <small>Decisions leave alert status and device availability unchanged. Resolution does not verify security.</small>
      <Action submit={submit} label={action?"Update status":"Add note"}>
        <select aria-label="Case action" value={action} onChange={e=>setAction(e.target.value)}>
          <option value="" disabled={d.status==="closed"}>{d.status==="closed"?"Choose action":"Investigation note"}</option>
          {d.transitions.map(key=><option key={key} value={key}>{key==="investigating" && d.status!=="open"?"Reopen":labels[key]}</option>)}
        </select>
        <textarea name="note" aria-label="Decision note" required maxLength={4000}
          placeholder={reopen?"Reason for reopening":action==="resolved"?"Resolution and supporting reasons":"Investigation note or decision reason"}/>
      </Action>
    </section>
  </>;
}

export function Incidents({caseId,source,period,revision,reload}) {
  const [filters,setFilters]=useState({offset:0});
  const change=update=>setFilters({...filters,offset:0,...update});
  const key=caseId?{path:"incidents/"+encodeURIComponent(caseId),query:{}}:
    {path:"incidents",query:{source,period,stats:true,limit:10,...filters}};
  const {data,error}=useRead(socRead,JSON.stringify(key),revision);
  const loading=<LoadState error={error} retry={reload}/>;
  if (caseId) return <>
    <a href="?mode=security&tab=incidents&period=all">← All incidents</a>
    {data?<CaseView key={data.status} data={data} reload={reload}/>:loading}
  </>;
  return <>
    <section className="sec-panel soc-list">
      <header><h2>Investigation queue</h2>
        <a href={"?mode=security&tab=alerts&period=all&source="+source}>Select alerts to create or link a case →</a></header>
      <form className="soc-tools" onSubmit={e=>{e.preventDefault();change({search:e.currentTarget.elements.query.value});}}>
        <input name="query" type="search" aria-label="Search incidents" placeholder="Title, description or ID" maxLength={128}/>
        <button>Search</button>
        <select aria-label="Incident status" onChange={e=>change({status:e.target.value})}>
          <option value="">All statuses</option>
          {Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}
        </select>
        <select aria-label="Incident severity" onChange={e=>change({severity:e.target.value})}>
          <option value="">All severities</option>
          {["critical","high","medium","low","none","unclassified"].map(l=><option key={l}>{l}</option>)}
        </select>
        <select aria-label="Incident order" onChange={e=>change({sort:e.target.value})}>
          <option value="newest">Newest</option><option value="updated">Recently updated</option><option value="oldest">Oldest</option>
        </select>
      </form>
      {!data?loading:<>
        <dl className="sec-totals">{Object.entries(labels).map(([k,v])=><div key={k}><dt>{v}</dt><dd>{data.counts[k]}</dd></div>)}</dl>
        {!data.items.length && <p>No incidents match these filters.</p>}
        {data.items.map(c=><div key={c.id} className="soc-entry">
          <div><a href={href(c.id)}>{c.title}</a><small>{c.id}</small><Source value={c.source}/></div>
          <RiskBadge item={c}/><div>{labels[c.status]}<small>{utc(c.updated_at)}</small></div>
        </div>)}
        <Pager {...data} setOffset={offset=>change({offset})}/>
      </>}
    </section>
  </>;
}
