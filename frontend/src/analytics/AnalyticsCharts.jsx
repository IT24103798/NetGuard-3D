import { memo } from "react";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from "recharts";
import { chartRows, intervalSeconds, maxSamples } from "./history.mjs";

const charts = [
  ["Demand and throughput","Mbps",[
    ["demandMbps","Offered","#65bcff"],["throughputMbps","Delivered","#53e5ce"]]],
  ["Simulated link latency","ms",[["averageLatencyMs","Mean latency","#ffc47a"]]],
  ["Bandwidth utilization","%",[["weightedUtilizationPercent","Weighted utilization","#bba2ff"]]],
  ["Simulated packet loss","%",[["averagePacketLossPercent","Mean loss","#ff94b0"]]]
];
const seconds = value => Number(value.toFixed(2)) + " s";

export default memo(function AnalyticsCharts({history}) {
  const rows = chartRows(history);
  return <section aria-label="Simulation history">
    <div className="an-heading">
      <h2>Simulation history</h2>
      <span>{history.length} / {maxSamples} samples · Every {intervalSeconds} simulated seconds</span>
    </div>
    <div className="an-charts">
      {charts.map(([title,unit,series]) => <article key={title}>
        <h3>{title} <small>{unit}</small></h3>
        {!history.length ? <p>Run the simulation to collect samples.</p> :
          <ResponsiveContainer width="100%" height={205} minWidth={0}>
            <LineChart data={rows} margin={{top:10,right:22,bottom:0,left:0}}>
              <CartesianGrid vertical={false} stroke="#243952" strokeDasharray="4 4"/>
              <XAxis type="number" dataKey="elapsedSeconds" tickFormatter={seconds}
                domain={[history.length === 1 ? 0 : "dataMin","dataMax"]} minTickGap={18}/>
              <YAxis width={48} domain={[0, unit === "%" ? 100 : "auto"]}/>
              <Tooltip isAnimationActive={false} labelFormatter={t => "Elapsed " + seconds(Number(t))}
                contentStyle={{background:"#071120",border:"1px solid #355374",borderRadius:8}}/>
              <Legend iconType="plainline"/>
              {series.map(([key,label,color],index) => <Line key={key} dataKey={key} name={label}
                unit={" " + unit} stroke={color} strokeWidth={index ? 2 : 2.5}
                strokeDasharray={index ? "6 5" : undefined} connectNulls={false}
                isAnimationActive={false} dot={{r:history.length < 15 ? 3 : 1,strokeWidth:0,fill:color}}/>)}
            </LineChart>
          </ResponsiveContainer>}
      </article>)}
    </div>
  </section>;
});
