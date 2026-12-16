
import "./TrafficStatistics.css";


// Format bandwidth values
function formatBandwidth(value) {

  if (value == null) return "N/A";

  if (value >= 1000) {

    return `${(value / 1000).toFixed(2)} Gbps`;

  }

  return `${value.toFixed(2)} Mbps`;

}


// Format numerical measurements
function formatMetric(value, unit) {

  if (value == null) return "N/A";

  return `${value.toFixed(2)}${unit}`;

}


// Reusable statistics card
function MetricCard({ label, value, color }) {

  return (

    <div className="traffic-metric-card">

      <p>{label}</p>

      <h2 style={{ color }}>

        {value}

      </h2>

    </div>

  );

}


// Main virtual network statistics dashboard
export default function TrafficStatistics({

  stats,

  simulation

}) {

  if (!stats) return null;


  const utilizationColor =

    stats.averageUtilizationPercent == null

      ? "#94a3b8"

      : stats.averageUtilizationPercent >= 85

        ? "#ff647c"

        : stats.averageUtilizationPercent >= 60

          ? "#fbbf24"

          : "#20d99a";


  // Define dashboard metrics
  const metrics = [

    {

      label: "Total Network Links",

      value: stats.totalLinks,

      color: "#38bdf8"

    },

    {

      label: "Core-reachable Links",

      value: stats.activeLinks,

      color: "#20d99a"

    },

    {

      label: "Average Utilization",

      value: formatMetric(
        stats.averageUtilizationPercent,
        "%"
      ),

      color: utilizationColor

    },

    {

      label: "Weighted Utilization",

      value: formatMetric(
        stats.weightedUtilizationPercent,
        "%"
      ),

      color: "#38bdf8"

    },

    {

      label: "Aggregate Link Throughput",

      value: formatBandwidth(
        stats.totalThroughputMbps
      ),

      color: "#38bdf8"

    },

    {

      label: "Active Link Capacity",

      value: formatBandwidth(
        stats.totalCapacityMbps
      ),

      color: "#38bdf8"

    },

    {

      label: "Average Link Latency",

      value: formatMetric(
        stats.averageLatencyMs,
        " ms"
      ),

      color: "#38bdf8"

    },

    {

      label: "Average Link Packet Loss",

      value: formatMetric(
        stats.averagePacketLossPercent,
        "%"
      ),

      color:
        stats.averagePacketLossPercent == null
          ? "#94a3b8"
          : stats.averagePacketLossPercent > 0
            ? "#ff647c"
            : "#20d99a"

    }

  ];


  // Define network link distribution
  const distribution = [

    {

      label: "Normal",

      count: stats.normalLinks,

      color: "#20d99a"

    },

    {

      label: "Moderate",

      count: stats.moderateLinks,

      color: "#fbbf24"

    },

    {

      label: "Congested",

      count: stats.congestedLinks,

      color: "#fb7185"

    },

    {

      label: "Disconnected",

      count: stats.disconnectedLinks,

      color: "#d97706"

    },

    {

      label: "Failed",

      count: stats.failedLinks,

      color: "#b91c1c"

    }

  ];


  return (

    <section className="traffic-statistics">

      {/* Dashboard heading */}

      <div className="traffic-statistics-header">

        <div>

          <h2>Virtual Network Performance</h2>

          <p>
            Campus-wide simulated network statistics
          </p>

        </div>


        <span className="traffic-mode-badge">

          SIMULATION

        </span>

      </div>


      {/* Simulation status */}

      <div className="traffic-status-row">

        <span
          style={{
            color: simulation.running
              ? "#20d99a"
              : "#fbbf24"
          }}
        >

          ● {simulation.running
            ? "Running"
            : "Paused"}

        </span>


        <span>

          {simulation.workload === "high"
            ? "High Workload"
            : "Normal Workload"}

        </span>


        <span>

          {simulation.speed}x Speed

        </span>

      </div>


      {/* Network performance cards */}

      <div className="traffic-metrics-grid">

        {metrics.map(metric => (

          <MetricCard

            key={metric.label}

            label={metric.label}

            value={metric.value}

            color={metric.color}

          />

        ))}

      </div>


      {/* Network distribution */}

      <div className="traffic-distribution">

        <h3>Network Link Distribution</h3>


        <div className="traffic-distribution-bar">

          {distribution.map(item => (

            <div

              key={item.label}

              title={`${item.label}: ${item.count}`}

              style={{

                width: `${
                  stats.totalLinks > 0
                    ? item.count /
                      stats.totalLinks * 100
                    : 0
                }%`,

                backgroundColor: item.color

              }}

            />

          ))}

        </div>


        <div className="traffic-distribution-grid">

          {distribution.map(item => (

            <div

              key={item.label}

              className="traffic-distribution-item"

            >

              <span

                className="traffic-distribution-dot"

                style={{
                  backgroundColor: item.color
                }}

              />


              <span>{item.label}</span>


              <strong>{item.count}</strong>

            </div>

          ))}

        </div>

      </div>


      <p className="traffic-statistics-notice">

        Educational virtual network simulation.
        All measurements are synthetic.
        Aggregate throughput represents the sum
        of active link throughput, not end-to-end
        network throughput.

      </p>

    </section>

  );

}
