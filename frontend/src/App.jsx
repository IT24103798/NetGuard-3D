
import "./App.css";
import Network3D from "./Network3D";

function App() {
  const devices = [
    { name: "Router-A", type: "Router", status: "Online", ip: "192.168.10.1" },
    { name: "Switch-A", type: "Switch", status: "Online", ip: "192.168.10.2" },
    { name: "PC-A", type: "Workstation", status: "Online", ip: "192.168.10.10" },
    { name: "PC-B", type: "Workstation", status: "Offline", ip: "192.168.10.11" },
  ];

  return (
    <div className="app">
      <aside className="sidebar">
        <h2 className="logo">NETGUARD <span>3D</span></h2>

        <p className="menu-title">MAIN MENU</p>
        <nav>
          <a className="active" href="#dashboard">▦ Dashboard</a>
          <a href="#topology">◎ Network Topology</a>
          <a href="#devices">▣ Devices</a>
          <a href="#alerts">⚠ Alerts</a>
          <a href="#reports">▤ Reports</a>
        </nav>

        <div className="sidebar-bottom">
          <span className="status-dot"></span> Monitoring Active
        </div>
      </aside>

      <main className="main-content" id="dashboard">
        <header className="topbar">
          <div>
            <h1>Network Dashboard</h1>
            <p>Real-time network monitoring overview</p>
          </div>
          <div className="system-status">
            <span className="status-dot"></span> SYSTEM ONLINE
          </div>
        </header>

        <section className="stats">
          <div className="stat-card">
            <p>Total Devices</p>
            <h2>4</h2>
            <span>Registered devices</span>
          </div>
          <div className="stat-card">
            <p>Online Devices</p>
            <h2 className="green">3</h2>
            <span>Currently available</span>
          </div>
          <div className="stat-card">
            <p>Offline Devices</p>
            <h2 className="red">1</h2>
            <span>Not responding</span>
          </div>
          <div className="stat-card">
            <p>Active Alerts</p>
            <h2 className="yellow">1</h2>
            <span>Needs attention</span>
          </div>
        </section>

        <section className="content-grid">
          <div className="panel topology" id="topology">
            <div className="panel-heading">
              <h2>Network Topology</h2>
              <span>LAB NETWORK</span>
            </div>
           <div className="network-3d">
  <Network3D />
</div>
          </div>

          <div className="panel" id="alerts">
            <div className="panel-heading">
              <h2>Recent Alerts</h2>
              <span>1 EVENT</span>
            </div>
            <div className="alert-item">
              <span className="alert-icon">!</span>
              <div>
                <strong>Device Offline</strong>
                <p>PC-B is currently unavailable</p>
                <small>Demo event</small>
              </div>
            </div>
            <div className="alert-item">
              <span className="alert-icon safe">✓</span>
              <div>
                <strong>System Monitoring</strong>
                <p>Dashboard demo is running</p>
                <small>System status</small>
              </div>
            </div>
          </div>
        </section>

        <section className="panel devices-panel" id="devices">
          <div className="panel-heading">
            <h2>Network Devices</h2>
            <span>4 DEVICES</span>
          </div>
          <div className="device-table">
            <div className="device-row table-header">
              <span>DEVICE</span><span>TYPE</span><span>IP ADDRESS</span><span>STATUS</span>
            </div>
            {devices.map((device) => (
              <div className="device-row" key={device.name}>
                <strong>{device.name}</strong>
                <span>{device.type}</span>
                <span>{device.ip}</span>
                <span className={device.status === "Online" ? "green" : "red"}>
                  ● {device.status}
                </span>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;
