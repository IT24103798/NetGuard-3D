
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  Cell
} from "recharts";


// Chart color configuration
const COLORS = [
  "#20d99a",
  "#00d9ff",
  "#fbbf24",
  "#a78bfa"
];


// Main network charts component
export default function NetworkCharts({
  history = [],
  devices = [],
  stats = null,
  connected = false
}) {

  // Current endpoint status counts
  const statusData = [
    {
      name: "Online",
      count: stats?.online_devices ?? 0,
      color: "#20d99a"
    },
    {
      name: "Unreachable",
      count: stats?.unreachable_devices ?? 0,
      color: "#ff647c"
    },
    {
      name: "Unknown",
      count: stats?.unknown_devices ?? 0,
      color: "#fbbf24"
    }
  ];


  // Calculate current reachable endpoint percentage
  const availability =
    stats?.total_devices > 0
      ? (
          (stats.online_devices /
            stats.total_devices) * 100
        ).toFixed(1)
      : null;


  // Shared tooltip style
  const tooltipStyle = {
    backgroundColor: "#111827",
    border: "1px solid #334155",
    borderRadius: "8px",
    color: "#ffffff"
  };


  return (

    <section className="network-charts" id="reports">

      <div className="panel-heading">

        <h2>Network Analytics</h2>

        <span>
          {connected ? "LIVE DATA" : "STALE DATA"}
        </span>

      </div>


      {!connected && (
        <p className="yellow">
          Backend disconnected.
          Measurements may be outdated.
        </p>
      )}


      {/* Network availability summary */}

      <div className="analytics-summary">

        <div className="panel">

          <p>Current Reachability</p>

          <h2 className="green">
            {availability !== null
              ? `${availability}%`
              : "N/A"}
          </h2>

        </div>


        <div className="panel">

          <p>Average Latency</p>

          <h2>
            {stats?.average_latency_ms != null
              ? `${stats.average_latency_ms} ms`
              : "N/A"}
          </h2>

        </div>


        <div className="panel">

    <p>Loaded History Samples</p>

    <h2>{history.length}</h2>

    <small>Latest 30 database samples</small>

  </div>

      </div>


      {/* Average latency chart */}

      <div className="panel chart-panel">

        <h3>Average Network Latency</h3>

        <p className="chart-description">
          Measured ICMP round-trip latency
        </p>

        <ResponsiveContainer
          width="100%"
          height={260}
        >

          <LineChart data={history}>

            <CartesianGrid
              stroke="#263548"
              strokeDasharray="3 3"
            />

            <XAxis
              dataKey="time"
              stroke="#94a3b8"
              fontSize={11}
            />

            <YAxis
              stroke="#94a3b8"
              fontSize={11}
              domain={[
                0,
                (max) => Math.max(1, max)
              ]}
              unit=" ms"
            />

            <Tooltip
              contentStyle={tooltipStyle}
            />

            <Legend />

            <Line
              type="linear"
              dataKey="average"
              name="Average Latency"
              stroke="#00d9ff"
              strokeWidth={2}
              dot={{ r: 3 }}
              connectNulls={false}
              isAnimationActive={false}
            />

          </LineChart>

        </ResponsiveContainer>

      </div>


      <div className="analytics-grid">

        {/* Individual endpoint latency chart */}

        <div className="panel chart-panel">

          <h3>Endpoint Latency</h3>

          <p className="chart-description">
            Individual endpoint measurements
          </p>

          <ResponsiveContainer
            width="100%"
            height={260}
          >

            <LineChart data={history}>

              <CartesianGrid
                stroke="#263548"
                strokeDasharray="3 3"
              />

              <XAxis
                dataKey="time"
                stroke="#94a3b8"
                fontSize={11}
              />

              <YAxis
                stroke="#94a3b8"
                fontSize={11}
                domain={[
                  0,
                  (max) => Math.max(1, max)
                ]}
                unit=" ms"
              />

              <Tooltip
                contentStyle={tooltipStyle}
              />

              <Legend />

              {devices.map((device, index) => (

                <Line

                  key={device.device_id}

                  type="linear"

                  dataKey={device.device_id}

                  name={device.name}

                  stroke={
                    COLORS[index % COLORS.length]
                  }

                  strokeWidth={2}

                  dot={{ r: 2 }}

                  connectNulls={false}

                  isAnimationActive={false}

                />

              ))}

            </LineChart>

          </ResponsiveContainer>

        </div>


        {/* Endpoint status chart */}

        <div className="panel chart-panel">

          <h3>Endpoint Status Distribution</h3>

          <p className="chart-description">
            Current monitoring status
          </p>

          {stats ? (

            <ResponsiveContainer
              width="100%"
              height={260}
            >

              <BarChart data={statusData}>

                <CartesianGrid
                  stroke="#263548"
                  strokeDasharray="3 3"
                />

                <XAxis
                  dataKey="name"
                  stroke="#94a3b8"
                  fontSize={11}
                />

                <YAxis
                  allowDecimals={false}
                  stroke="#94a3b8"
                  fontSize={11}
                />

                <Tooltip
                  contentStyle={tooltipStyle}
                />

                <Bar
                  dataKey="count"
                  name="Endpoints"
                  radius={[5, 5, 0, 0]}
                  isAnimationActive={false}
                >

                  {statusData.map((item) => (

                    <Cell
                      key={item.name}
                      fill={item.color}
                    />

                  ))}

                </Bar>

              </BarChart>

            </ResponsiveContainer>

          ) : (

            <p>Waiting for monitoring data...</p>

          )}

        </div>

      </div>

    </section>

  );
}
