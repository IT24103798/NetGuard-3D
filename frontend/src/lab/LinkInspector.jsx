
import "./LinkInspector.css";


export default function LinkInspector({

  link,

  nodes = [],

  onClose

}) {

  if (!link) return null;


  // Find connected devices
  const source = nodes.find(
    node => node.id === link.source
  );

  const target = nodes.find(
    node => node.id === link.target
  );


  // Current simulated utilization
  const utilization =
    link.utilizationPercent ?? 0;


  // Current link status color
  const statusColor =
    link.trafficColor ?? "#38bdf8";


  // Format simulated measurement values
  function formatValue(value, unit) {

    return value == null

      ? "N/A"

      : `${value.toLocaleString()} ${unit}`;

  }


  const fields = [

    [
      "Link Availability",
      link.available
        ? "AVAILABLE"
        : "UNAVAILABLE"
    ],

    [
      "Core Network Reachability",
      link.reachable
        ? "REACHABLE"
        : "NOT REACHABLE"
    ],

    [
      "Link Capacity",
      formatValue(link.capacityMbps, "Mbps")
    ],

    [
      "Traffic Demand",
      formatValue(link.demandMbps, "Mbps")
    ],

    [
      "Throughput",
      formatValue(link.throughputMbps, "Mbps")
    ],

    [
      "Remaining Capacity",
      formatValue(
        link.remainingCapacityMbps,
        "Mbps"
      )
    ],

    [
      "Excess Demand",
      formatValue(link.excessDemandMbps, "Mbps")
    ],

    [
      "Latency",
      formatValue(link.latencyMs, "ms")
    ],

    [
      "Packet Loss",
      formatValue(link.packetLossPercent, "%")
    ],

    [
      "Connection Quality",
      link.quality?.toUpperCase() ?? "UNKNOWN"
    ],

    [
      "Data Source",
      "SIMULATION"
    ]

  ];


  return (

    <section className="link-inspector">

      <div className="link-inspector-header">

        <h3>Network Link Details</h3>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close link inspector"
        >

          Close

        </button>

      </div>


      <span className="link-simulation-label">

        VIRTUAL SIMULATION

      </span>


      {/* Connected devices */}

      <div className="link-endpoints">

        <div>

          <small>Source Device</small>

          <strong>
            {source?.name ?? link.source}
          </strong>

          <span>
            {source?.ip || "Virtual WAN"}
          </span>

        </div>


        <div className="link-direction">

          ↔

        </div>


        <div>

          <small>Target Device</small>

          <strong>
            {target?.name ?? link.target}
          </strong>

          <span>
            {target?.ip || "Virtual WAN"}
          </span>

        </div>

      </div>


      {/* Current traffic status */}

      <div

        className="link-current-status"

        style={{ color: statusColor }}

      >

        {link.trafficStatus?.toUpperCase()}

      </div>


      {/* Bandwidth utilization */}

      <div className="link-utilization">

        <small>Bandwidth Utilization</small>

        <h2 style={{ color: statusColor }}>

          {utilization.toFixed(1)}%

        </h2>


        <div

          className="link-utilization-track"

          role="progressbar"

          aria-label="Bandwidth utilization"

          aria-valuemin={0}

          aria-valuemax={100}

          aria-valuenow={utilization}

        >

          <div

            className="link-utilization-fill"

            style={{

              width: `${Math.min(
                100,
                Math.max(0, utilization)
              )}%`,

              backgroundColor: statusColor

            }}

          />

        </div>

      </div>


      {/* Simulated network measurements */}

      <dl className="link-metrics">

        {fields.map(([label, value]) => (

          <div
            className="link-metric"
            key={label}
          >

            <dt>{label}</dt>

            <dd>{value}</dd>

          </div>

        ))}

      </dl>


      <p className="link-simulation-notice">

        Educational simulation data.
        No actual network traffic is measured
        or transmitted.

      </p>

    </section>

  );

}
