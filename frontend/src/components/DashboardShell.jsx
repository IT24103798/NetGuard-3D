import { useEffect, useState } from "react";
import { getNetworkStats } from "../services/api";
import campus from "../lab/campus.json";
import Cybersecurity from "./Cybersecurity";
import {pages,socHref,socRoute} from "./socRoutes";
import "./DashboardShell.css";

const sections = [
  ["overview", "Overview", "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z"],
  ["real", "Real Network Monitoring", "M2 12h5l3-9 4 18 3-9h5"],
  ["lab", "Virtual University", "M2 9l10-6 10 6H2zm3 3v6m5-6v6m4-6v6m5-6v6M2 21h20"],
  ["analytics", "Network Analytics", "M3 3v18h18M7 16l4-6 4 3 6-9"],
  ["resources", "Resource Monitor", "M5 5h14v14H5z M9 9h6v6H9z M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3"],
  ["security", "Cybersecurity Center", "M12 2l9 4v5q0 7-9 11-9-4-9-11V6z M9 12l2 2 4-5"],
];

function Icon({ path }) {
  return <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24"
    fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"
    strokeLinejoin="round"><path d={path} /></svg>;
}

function NetworkArt() {
  const nodes = [[75,138], [190,69], [316,148], [436,78], [548,143], [429,214], [201,216]];
  return (
    <svg className="network-art" viewBox="0 0 620 275" aria-hidden="true">
      <defs>
        <pattern id="mesh-grid" width="66" height="38" patternUnits="userSpaceOnUse">
          <path d="M0 19L33 0 66 19 33 38Z" fill="none" stroke="#41bdec" opacity=".16"/>
        </pattern>
        <linearGradient id="glass" x2="1" y2="1">
          <stop stopColor="#1869a4"/><stop offset="1" stopColor="#092342"/>
        </linearGradient>
      </defs>
      <rect width="620" height="275" fill="url(#mesh-grid)"/>
      <path d="M75 138L190 69 316 148 436 78 548 143 429 214 316 148 201 216 75 138H316L548 143"
        stroke="#42dfff" strokeWidth="2" fill="none"/>
      {nodes.map(([x,y], i) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${i === 2 ? 1.7 : 0.85})`}>
          <path d="M-39 0L0 22 39 0 0-22Z" fill="#083958" stroke="#38daff"/>
          {(i === 2 ? [0,-15,-30] : [0]).map(offset => (
            <g key={offset} transform={`translate(0 ${offset})`} stroke="#66eaff">
              <path d="M-27-12L0 3 27-12V0L0 15-27 0Z" fill="url(#glass)"/>
              <path d="M-27-12L0-27 27-12 0 3Z" fill="#147ba6"/>
              <path d="M0 3V15M6 6l13-7M-20-2l3 2M-14 1l3 2" strokeWidth="1.6"/>
            </g>
          ))}
          <circle cy={i === 2 ? -42 : -12} r="4" fill="#d5ffff"/>
        </g>
      ))}
    </svg>
  );
}

function Overview() {
  const [stats, setStats] = useState();
  useEffect(() => {
    let active = true;
    getNetworkStats().then(data => { if (active) setStats(data); })
      .catch(() => { if (active) setStats(null); });
    return () => { active = false; };
  }, []);
  const metrics = [
    stats ? [[stats.online_devices, "Online"], [stats.total_devices, "Endpoints"]]
      : [[stats === null ? "Offline" : "…", "Monitoring API"]],
    [[campus.stats.total_devices, "Nodes"], [campus.stats.total_links, "Links"], [campus.stats.total_pcs, "PCs"]],
  ];
  return (
    <main className="ng-overview">
      <h1>Overview</h1>
      <section className="ng-hero">
        <NetworkArt />
        <div>
          <span className="ng-caption">NETGUARD 3D</span>
          <h2>Network workspace</h2>
          <p>Check your local connections or explore the virtual university network in 3D.</p>
          <a href="?mode=real">Open monitoring <span aria-hidden="true">→</span></a>
        </div>
      </section>
      <h2 className="ng-subtitle">Dashboards</h2>
      <div className="ng-cards">
        {sections.slice(1,3).map(([id, label, path], index) => (
          <a className="ng-card" key={id} href={`?mode=${id}`}>
            <div className="ng-card-head"><Icon path={path} />
              <span>{index ? "Simulation" : "Real measurements"}</span>
            </div>
            <h3>{label}</h3>
            <p>{["Local endpoint status, latency and history.", "Computing and Engineering faculties across campus."][index]}</p>
            <dl>{metrics[index].map(([value, name]) => (
              <div key={name}><dt>{name}</dt><dd>{value}</dd></div>
            ))}</dl>
            <strong>Open dashboard <span aria-hidden="true">↗</span></strong>
          </a>
        ))}
      </div>
    </main>
  );
}

export default function DashboardShell({ mode, navigate, children, url }) {
  const [expanded, setExpanded] = useState(false);
  const active = mode === "computers" ? "lab" : mode;
  const [current, label] = sections.find(([key]) => key === active) ?? sections[0];
  const security = current === "security";
  const threats = active==="lab" && url.searchParams.get("security")==="1";
  const route = security ? socRoute(url) : null;
  const title = security ? pages[route.page] : mode === "computers" ? "Computing Computer Lab" : label;
  useEffect(() => { document.title = title + " | NetGuard 3D"; }, [title]);
  function follow(event) {
    const anchor = event.target.closest("a");
    if (!anchor || event.defaultPrevented || event.button !== 0 || event.metaKey ||
        event.ctrlKey || event.altKey || event.shiftKey || anchor.target ||
        anchor.origin !== location.origin || anchor.pathname !== location.pathname ||
        anchor.hash || anchor.hasAttribute("download")) return;
    event.preventDefault();
    setExpanded(false);
    navigate(anchor.href);
  }
  return (
    <div onClick={follow} className={"ng-shell" + ((security || threats) ? " ng-soc" : "")} onKeyDown={e => { if (e.key === "Escape") setExpanded(false); }}>
      <aside className="ng-sidebar">
        <div className="ng-brand">
          <a href="./"><Icon path={sections.find(([id]) => id === "security")[2]} />NetGuard <b>3D</b></a>
          <button aria-expanded={expanded} aria-controls="ng-nav" onClick={() => setExpanded(!expanded)}>
            <Icon path={expanded ? "M5 5l14 14M5 19L19 5" : "M3 5h18M3 12h18M3 19h18"} /> Menu
          </button>
        </div>
        <nav id="ng-nav" className={expanded ? "ng-expanded" : ""} aria-label="Main navigation">
          <span className="ng-caption">Workspace</span>
          {sections.map(([key,label,path]) => (
            <a key={key} href={key === "overview" ? "./" : `?mode=${key}`}
               aria-current={!security && !threats && current === key ? "page" : undefined}>
              <Icon path={path} /><span>{label}</span>
            </a>
          ))}
          {(security || threats) && <div className="soc-nav">
            <div className="ng-caption">Security operations</div>
            {Object.entries(pages).map(([id,name]) => <a key={id} href={socHref(id,route??{source:"simulation",period:"all"})}
              aria-current={route?.page===id ? "page" : undefined}>{name}</a>)}
            <a href="?mode=lab&security=1" aria-current={threats?"page":undefined}>3D Threat Visualization</a>
            <details open><summary>Upcoming · Unavailable</summary>
              {["Incident Investigation","Response Management",
                "Security Analytics and Reports"].map((name,index) =>
                <span aria-disabled="true" key={name}>{name}<small>Phase {28+index} · Unavailable</small></span>)}
            </details>
          </div>}
        </nav>
      </aside>
      <div className="ng-content">
        {current === "overview" ? <Overview /> : current === "security" ?
          <Cybersecurity route={route} navigate={navigate}/> : children}
      </div>
    </div>
  );
}
