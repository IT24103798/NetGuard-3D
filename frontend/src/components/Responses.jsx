import {useRef,useState} from "react";
import {confirmResponse,socRead} from "../services/securityApi";
import {sceneHref} from "../services/deviceSecurity";
import {useRead} from "./useSecurityRead";
import {LoadState,Pager} from "./SocShared";
import {utc} from "./socRoutes";
import "./Responses.css";

const labels={acknowledge:"Acknowledge alert",isolate:"Isolate virtual device",
  restrict:"Restrict virtual access",review:"Record recovery review",restore:"Restore virtual connectivity"};
const caseUrl=id=>"?mode=security&tab=incidents&case="+encodeURIComponent(id);

function Controls({device,data,alertId,reload,onSaved}) {
  const [choice,choose]=useState(alertId??"");
  const [pending,setPending]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const dialog=useRef(null);
  const reason=useRef(null);
  const state=data.states[device];
  const blocked=state && state.resulting!=="normal";
  const selected=blocked?state:data.choices.find(c=>c.alert_id===choice);
  const actions=blocked?[state.reviewed?"restore":"review"]:
    selected?[...(selected.status==="active"?["acknowledge"]:[]),"restrict","isolate"]:[];
  function request(action) {
    if (!reason.current.value.trim()) {
      setError("Enter a response reason.");
      return;
    }
    setError("");
    setPending({action,alert_id:selected.alert_id,incident_id:selected.incident_id,
      device_id:device,reason:reason.current.value.trim(),version:state?.version??0});
    dialog.current.showModal();
  }
  async function save() {
    setBusy(true);
    try {
      const result=await confirmResponse(pending);
      reason.current.value="";
      onSaved(labels[result.action]+" · "+result.outcome+" · "+result.resulting);
    } catch(e) {
      setError(e.message+" Check response history before retrying.");
    } finally {
      dialog.current?.close();
      setBusy(false);
      reload();
    }
  }
  return <section className="sec-panel case-box response-controls">
    <header><h2>{data.eligible[device]??device} · {state?.resulting??"normal"}</h2>
      <a href={sceneHref({source:"simulation",device_id:device})}>View in 3D →</a></header>
    {!blocked && (data.choices.length?<select aria-label="Incident and alert" value={choice} onChange={e=>choose(e.target.value)}>
      <option value="">Choose incident and alert</option>
      {data.choices.map(c=><option key={c.alert_id} value={c.alert_id}>{c.title} · {c.alert_id} · {c.status}</option>)}
    </select>:<p>No active case with an outstanding alert. <a href="?mode=security&tab=incidents&source=simulation">Investigate incidents</a></p>)}
    {selected && <>
      <a href={caseUrl(selected.incident_id)}>Incident {selected.incident_id}</a>
      <small>Alert {selected.alert_id}</small>
      {blocked && <p>{state.reviewed?"Review recorded. Virtual access remains blocked until restoration.":"Review recovery evidence before restoring connectivity."}</p>}
      <textarea ref={reason} aria-label="Response reason" maxLength={2000} placeholder="Record the reason or recovery findings"/>
      <div className="soc-tools">{actions.map(a=><button key={a} disabled={busy} onClick={()=>request(a)}>{labels[a]}</button>)}</div>
    </>}
    {error && <span role="alert">{error}</span>}
    <dialog ref={dialog} aria-label="Confirm virtual response" onCancel={e=>{if(busy)e.preventDefault();}}>
      {pending && <><h3>{labels[pending.action]}?</h3>
        <strong>Simulation only · {device}</strong>
        <p>Incident {pending.incident_id} · Alert {pending.alert_id}</p>
        <p>{pending.reason}</p>
        <button disabled={busy} onClick={()=>dialog.current.close()}>Cancel</button>{" "}
        <button disabled={busy} onClick={save}>{busy?"Saving…":"Confirm response"}</button></>}
    </dialog>
  </section>;
}

export default function Responses({initial="",alertId,revision,reload}) {
  const [filters,setFilters]=useState({device_id:initial,offset:0,action:""});
  const [message,setMessage]=useState("");
  const {data,error}=useRead(socRead,JSON.stringify({path:"responses",query:{...filters,overview:true,limit:10}}),revision);
  function change(fields) {
    setMessage("");
    setFilters({...filters,offset:0,...fields});
  }
  if (!data) return <LoadState error={error} retry={reload}/>;
  const active=Object.values(data.states).filter(s=>s.resulting!=="normal");
  const device=filters.device_id;
  const devices=[...new Set([...Object.keys(data.eligible),...active.map(r=>r.device_id)])];
  return <>
    <strong>Simulation only · Local operator · No changes to physical devices</strong>
    <dl className="sec-totals">{[["Eligible devices",Object.keys(data.eligible).length],
      ["Isolated",active.filter(r=>r.resulting==="isolated").length],
      ["Restricted",active.filter(r=>r.resulting==="restricted").length],
      ["Reviewed",active.filter(r=>r.reviewed).length]].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    <section className="sec-panel response-controls">
      <h2>Active virtual controls</h2>
      {!active.length && <small>No active restrictions or isolations.</small>}
      <div className="soc-tools">{active.map(r=><button key={r.device_id} onClick={()=>change({device_id:r.device_id})}>
        {r.device_id} · {r.resulting}{r.reviewed?" · reviewed":""}</button>)}</div>
      <select aria-label="Response device" value={device} onChange={e=>change({device_id:e.target.value})}>
        <option value="">Select device · All history</option>
        {devices.map(id=><option key={id} value={id}>{data.eligible[id]} · {id}</option>)}
      </select>
      <small>Isolation disconnects simulated links. Restriction keeps links visible and suspends simulated network access. Resetting the simulation preserves both.</small>
      {message && <strong role="status">{message}</strong>}
    </section>
    {device && devices.includes(device) && <Controls key={device} device={device} data={data} alertId={alertId} reload={reload} onSaved={setMessage}/>}
    <section className="sec-panel">
      <header><h2>Response history · Audit timeline</h2>
        <select aria-label="Response action" value={filters.action} onChange={e=>change({action:e.target.value})}>
          <option value="">All actions</option>{Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}
        </select></header>
      {!data.items.length && <p>No matching response records.</p>}
      {data.items.map(r=><details className="case-finding" key={r.id}>
        <summary>{utc(r.timestamp)} · {r.device_id} · {labels[r.action]} · {r.outcome}</summary>
        <p>{r.actor} · {r.previous} → {r.resulting} · {r.reason}</p>
        <small>Response {r.id} · Audit {r.audit_id} · Alert {r.alert_id}</small>
        <a href={caseUrl(r.incident_id)}>Open related incident →</a>
      </details>)}
      <Pager {...data} setOffset={offset=>change({offset})}/>
    </section>
  </>;
}
