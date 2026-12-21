import campus from "../lab/campus.json" with {type:"json"};
import {socRead} from "./securityApi.js";

export const levels = {
  clear:["#52edaa","○ No active alerts"],
  low:["#65b6ff","L Low"],
  medium:["#ffe167","M Medium"],
  high:["#ff9747","H High"],
  critical:["#ff596b","! Critical"],
  unknown:["#bcc7d6","? Unknown / unclassified"]
};
const group="com-lab-pcs";
const computers=campus.computing.computers;
export const inventory=[...campus.topology.nodes,...computers];
const catalog=new Map(inventory.map(d=>[d.id,d]));
export function sceneHref(item) {
  const d=catalog.get(item.device_id);
  if (!d || item.source!=="simulation") return null;
  const params=new URLSearchParams(d.group_id===group ? {mode:"computers"} :
    {mode:"lab",view:"logical",zone:d.zone});
  params.set("security","1");
  params.set("device",d.id);
  return "?"+params;
}

const empty={level:"unknown",count:null,score:null,unclassified:null};
function aggregate(rows) {
  const known=rows.filter(r=>r.count!=null);
  if (!known.length) return {...empty,affected:null};
  const best=known.reduce((a,b)=>(b.score??-1)>(a.score??-1)?b:a);
  const count=known.reduce((n,r)=>n+r.count,0);
  return {count,affected:known.filter(r=>r.count>0).length,
    unclassified:known.reduce((n,r)=>n+r.unclassified,0),
    score:best.score,level:count?(best.score==null?"unknown":best.level):"clear"};
}

export function mapSecurity(summary) {
  const rows=new Map();
  if (summary) {
    for (const row of summary.priority_devices) {
      if (row.source!=="simulation" || rows.has(row.device_id) || !Number.isInteger(row.active_alerts) ||
          row.active_alerts<1 || !Number.isInteger(row.unclassified_alerts)) throw Error("Invalid device totals");
      rows.set(row.device_id,row);
    }
    if (summary.priority_total!==rows.size ||
        [...rows.values()].reduce((n,r)=>n+r.active_alerts,0)!==summary.active_alerts) throw Error("Incomplete summary");
  }
  const devices=new Map(), members=new Map();
  for (const d of catalog.values()) {
    if (d.id===group) continue;
    const row=rows.get(d.id);
    const supported=d.type!=="Cloud" && !(d.device_count>1) && !d.id.endsWith("-students");
    const state=row ? {count:row.active_alerts,score:row.risk_score,unclassified:row.unclassified_alerts,
      level:["low","medium","high","critical"].includes(row.severity)?row.severity:"unknown"} :
      summary && supported ? {level:"clear",score:null,count:0,unclassified:0} : empty;
    devices.set(d.id,state);
    if (!members.has(d.zone)) members.set(d.zone,[]);
    members.get(d.zone).push(state);
  }
  devices.set(group,aggregate(computers.map(d=>devices.get(d.id))));
  const zones=new Map([...members].map(([name,list])=>[name,aggregate(list)]));
  return {devices,zones};
}

export async function fetchSecurity(_,signal) {
  const summary=await socRead(JSON.stringify({path:"summary",query:{
    source:"simulation",period:"all",priority_limit:100
  }}),signal);
  return {...mapSecurity(summary),updated:new Date().toISOString()};
}
