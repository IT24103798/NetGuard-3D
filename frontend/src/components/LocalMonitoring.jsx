import {useEffect,useState} from "react";
import {socRead,localControl} from "../services/securityApi";
import {useRead} from "./useSecurityRead";
import {LoadState,Source,Pager} from "./SocShared";
import {utc} from "./socRoutes";
import {RiskBadge} from "./Risk";
import "./LocalMonitoring.css";

const show=(n,unit="")=>n==null?"Unavailable":n.toLocaleString()+unit;
const flag=value=>value?"Enabled":"Disabled";
const missing=value=>value==="restricted"?"Permission restricted":value==="unsupported"?"Unsupported":"Unavailable";
const time=value=>value?utc(value):"Never";

function Sample({sample:s}) {
  if (!s) return <p>No successful collection this session.</p>;
  const {firewall:f,antivirus:a,authentication:auth,updates}=s;
  return <div className="local-grid">
    <section><h3>Computer</h3>{s.system}<br/>CPU {show(s.cpu,"%")} · RAM {show(s.ram,"%")}
      {(s.cpu>=90 || s.ram>=85) && <p className="local-warning">Resource warning · High utilization alone does not indicate compromise.</p>}
    </section>
    <section><h3>Network counters</h3>Sent {show(s.sent," bytes")}<br/>Received {show(s.received," bytes")}<small>Host totals across interfaces</small></section>
    <section><h3>Windows Firewall</h3>{typeof f==="object" && f?
      Object.entries(f).map(([k,v])=><div key={k}>{k} · {flag(v)}</div>):missing(f)}</section>
    <section><h3>Microsoft Defender</h3>{typeof a==="object" && a?
      <>Antivirus · {flag(a.enabled)}<br/>Real-time protection · {flag(a.realtime)}</>:missing(a)}
      <small>Other providers are outside this check.</small></section>
    <section><h3>Security updates</h3>{typeof updates==="number"?updates+" pending in local catalog":missing(updates)}
      <small>Offline catalog may be incomplete or outdated.</small></section>
    <section><h3>Windows logons · last hour</h3>{typeof auth==="object" && auth?
      <>{auth.success} successful · {auth.failure} failed{auth.capped && " · latest 500 only"}</>:missing(auth)}
      <small>Recorded events only · No account details</small></section>
  </div>;
}

export function LocalEvidence({id}) {
  const {data,error}=useRead(socRead,JSON.stringify({path:"local/observations",query:{event_id:id}}));
  if (!data && !error) return <small>Loading observation…</small>;
  return data?.items[0]?<Sample sample={data.items[0].sample}/>:<small>Local observation unavailable</small>;
}

async function readPage(offset,signal) {
  const get=(path,query={})=>socRead(JSON.stringify({path,query}),signal);
  const [state,history,alerts]=await Promise.all([get("local/status"),get("local/observations",{offset,limit:10}),
    get("alerts",{source:"real_local",device_id:"pc-01",limit:5})]);
  return {state,history,alerts};
}

export default function LocalMonitoring({revision,reload}) {
  const [offset,setOffset]=useState(0);
  const [interval,setIntervalValue]=useState(null);
  const [busy,setBusy]=useState(false);
  const [problem,setProblem]=useState("");
  const {data,error}=useRead(readPage,offset,revision);
  const state=data?.state;
  useEffect(()=>{
    if (!state?.enabled) return;
    const timer=setTimeout(reload,state.collecting || state.health==="starting"?2000:15000);
    return ()=>clearTimeout(timer);
  },[state,reload]);
  async function act(action) {
    setProblem("");
    setBusy(true);
    try {
      await localControl(action,action==="disable" || action==="refresh"?state.interval:Number(interval??state.interval));
      setIntervalValue(null);
      setOffset(0);
    } catch(err) {
      setProblem(err.message);
    } finally {
      setBusy(false);
      reload();
    }
  }
  if (!data) return <LoadState error={error} retry={reload}/>;
  const {history,alerts}=data;
  return <>
    <section className="sec-panel local-panel">
      <header><h2>Local Computer · {state.device_id}</h2><Source value={state.source}/>
        <strong role="status">{state.enabled?"Enabled":"Disabled"} · {state.collecting?"Collecting":state.health}</strong></header>
      <p>Read-only on this backend computer. Enabling records periodic observations, including aggregate logon counts, in local SQLite. Monitoring stops on backend restart. Disabling retains history.</p>
      <div className="soc-tools">
        <label>Interval in seconds <input type="number" min="60" max="3600" value={interval??state.interval} onChange={e=>setIntervalValue(e.target.value)}/></label>
        <button disabled={busy} onClick={()=>act(state.enabled?"disable":"enable")}>{state.enabled?"Disable monitoring":"Enable monitoring"}</button>
        {state.enabled && <><button disabled={busy} onClick={()=>act("interval")}>Apply interval</button>
          <button disabled={busy || state.collecting} onClick={()=>act("refresh")}>Collect now</button></>}
      </div>
      {problem && <p role="alert">{problem}</p>}
      <small>Last attempt {time(state.last_attempt)} · Last successful collection {time(state.last_success)} · Interval {state.interval}s</small>
      {state.health==="unavailable" && <p role="alert">Collection failed. Showing the last successful sample if available.</p>}
      <Sample sample={state.sample}/>
    </section>
    <div className="soc-pair">
      <section className="sec-panel"><header><h2>Saved observations</h2><a href="?mode=security&tab=events&source=real_local&period=all">Real events →</a></header>
        {!history.total && <p>No saved local observations.</p>}
        {history.items.map(r=><details className="case-finding" key={r.id}><summary>{utc(r.timestamp)} · {r.description}</summary><Sample sample={r.sample}/></details>)}
        <Pager {...history} setOffset={setOffset}/>
      </section>
      <section className="sec-panel"><header><h2>Recent local alerts</h2><a href="?mode=security&tab=alerts&source=real_local&period=all">Real alerts →</a></header>
        {!alerts.total && <p>No recorded alerts. Security remains unverified.</p>}
        {alerts.items.map(a=><div key={a.id} className="soc-entry">
          <a href={"?mode=security&tab=alerts&source=real_local&period=all&alert="+encodeURIComponent(a.id)}>{a.rule_name??a.category}</a>
          <RiskBadge item={a}/><small>{utc(a.timestamp)} · {a.status}</small></div>)}
        <small>LOCAL-FW-01 requests review only when all three Windows Firewall profiles explicitly report disabled. Local observations receive no synthetic risk score.</small>
      </section>
    </div>
  </>;
}
