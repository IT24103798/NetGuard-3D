import { useState } from "react";

const stamp=e=>e.timestamp==null ? e.time.toFixed(1)+" s" : new Date(e.timestamp).toLocaleString();

export default function FailureEventHistory({events,dispatch}) {
  const [type,setType]=useState("");
  const [query,setQuery]=useState("");
  const types=[...new Set(events.map(e=>e.type))];
  const filter=types.includes(type)?type:"";
  const visible=events.filter(e=>(!filter || e.type===filter) &&
    e.deviceNames.join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  return <details><summary>Event History &middot; {events.length}/100</summary>
    <div className="fr-row">
      <label>Event type <select value={filter} onChange={e=>setType(e.target.value)}>
        <option value="">All events</option>{types.map(t=><option key={t}>{t}</option>)}</select></label>
      <label>Device name <input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label>
      <button disabled={!events.length} onClick={()=>{setType("");setQuery("");dispatch({type:"clear-history"});}}>Clear History</button>
    </div>
    <p>{visible.length} shown &middot; Latest {events.length?stamp(events.at(-1)):"N/A"}</p>
    <div className="fr-scroll"><table><caption>Simulation events, newest first</caption>
      <thead><tr><th>Timestamp</th><th>Simulated time</th><th>Event</th><th>Core reachable</th></tr></thead>
      <tbody>{visible.slice().reverse().map(e=><tr key={e.id}>
        <td>{stamp(e)}</td><td>{e.time.toFixed(1)} s</td><td>{e.description}</td><td>{e.before} &rarr; {e.after}</td>
      </tr>)}</tbody>
    </table></div>
  </details>;
}
