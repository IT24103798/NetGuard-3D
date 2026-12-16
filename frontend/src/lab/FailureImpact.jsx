const labels = { Core:"Core Network", Computing:"Faculty of Computing",
  Engineering:"Faculty of Engineering", "Server Room":"University Server Room" };

export default function FailureImpact({data:a, select, selected}) {
  return <>
    <p>Compared with normal operation &middot; {a.affected.length} affected devices in {a.affectedZones.length} zones
      &middot; {a.computers} represented wired PCs without Core access</p>
    <div className="fr-grid">
      <div>Devices &middot; {a.totalNodes}<strong>{a.availability.toFixed(1)}% available</strong>
        {a.availableNodes} available / {a.failedNodes} failed</div>
      <div>Core paths<strong>{a.reachability.toFixed(1)}% reachable</strong>
        {a.reachableNodes} reachable / {a.disconnectedNodes} disconnected</div>
      <div>Links &middot; {a.totalLinks}<strong>{a.availableLinks} available / {a.failedLinks} unavailable</strong>
        {a.reachableLinks} core-reachable / {a.disconnectedLinks} disconnected</div>
      <div>Affected infrastructure<strong>{a.types.Server} servers / {a.types.Router} routers</strong>
        {a.types.Switch} switches / {a.types["Access Point"]} access points</div>
    </div>
    <div className="fr-scroll"><table><caption>Zone impact</caption>
      <thead><tr>{["Zone","Total","Available","Failed","Reachable","Disconnected","PCs affected","Status"].map(h=><th key={h}>{h}</th>)}</tr></thead>
      <tbody>{a.zones.map(z=><tr key={z.zone}>
        <th>{labels[z.zone] ?? z.zone}</th>
        {[z.totalNodes,z.availableNodes,z.failedNodes,z.reachableNodes,z.disconnectedNodes,z.computers].map((v,i)=><td key={i}>{v}</td>)}
        <td className={z.failedNodes ? "fr-red" : z.disconnectedNodes ? "fr-orange" : "fr-green"}>{z.status}</td>
      </tr>)}</tbody></table></div>
    {!!a.affected.length && <div className="fr-scroll"><table><caption>Affected logical devices</caption>
      <thead><tr>{["Device","ID","Virtual IP","Type","Zone","Availability","Core","Reason"].map(h=><th key={h}>{h}</th>)}</tr></thead>
      <tbody>{a.affected.map(n=><tr key={n.id}>
        <td><button aria-pressed={selected===n.id} onClick={()=>select(n.id)}>{n.name}</button></td>
        <td>{n.id}</td><td>{n.ip ?? "N/A"}</td><td>{n.type}</td><td>{n.zone}</td>
        <td className={n.deviceAvailable?"fr-orange":"fr-red"}>{n.deviceAvailable?"Available":"Unavailable"}</td>
        <td>Unreachable</td><td>{!n.deviceAvailable ? "Simulated failure" :
          !a.reachableNodes ? "Core Switch unavailable" : "Path to Core interrupted"}</td>
      </tr>)}</tbody></table></div>}
  </>;
}
