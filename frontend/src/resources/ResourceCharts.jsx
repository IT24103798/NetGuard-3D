import {memo} from "react";
import {LineChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip} from "recharts";
import {chartRows, maxSamples} from "../analytics/history.mjs";

const plots = [
  ["Average active CPU", "%", [["averageCpuPercent","CPU"]]],
  ["RAM and swap", "GiB", [["ramGiB","RAM"],["swapGiB","Swap"]]],
  ["Unallocated demand", "GiB", [["unallocatedGiB","Unallocated"]]]
];

export default memo(function ResourceCharts({history}) {
  const rows = chartRows(history);
  return <section className="rs-interfaces vr-history">
    <h2>Lab history · {history.length} / {maxSamples} samples</h2>
    <p>Elapsed simulation time (s) · Every two seconds · Gaps indicate missing data.
      CPU is unavailable when no PCs are active.</p>
    {!history.length ? <p>Run the simulation for two seconds to collect a sample.</p> :
      <div className="vr-columns">{plots.map(([title,unit,lines])=>
        <article key={title}>
          <b>{title} ({unit})</b>
          <div>{lines.map(([key,name],i)=>{
            const value = history.at(-1)[key];
            return <span key={key} style={{color:i ? "#ffc47a" : "#53e5ce"}}>
              {name} {value == null ? "N/A" : value.toFixed(2) + " " + unit} </span>;
          })}</div>
          <ResponsiveContainer width="100%" height={170}>
            <LineChart data={rows} margin={{top:12,right:12}}>
              <XAxis dataKey="elapsedSeconds" type="number" domain={["dataMin","dataMax"]}
                tickFormatter={v=>+v.toFixed(1)} stroke="#aac0d4" fontSize={11}/>
              <YAxis width={38} domain={[0,unit === "%" ? 100 : "auto"]} stroke="#aac0d4" fontSize={11}/>
              <Tooltip contentStyle={{background:"#102438"}} labelFormatter={v=>Number(v).toFixed(1)+" s"}
                formatter={v=>Number(v).toFixed(2)+" "+unit}/>
              {lines.map(([key,name],i)=><Line key={key} dataKey={key} name={name}
                stroke={i ? "#ffc47a" : "#53e5ce"} dot={{r:1.5}} isAnimationActive={false}/>)}
            </LineChart>
          </ResponsiveContainer>
        </article>)}</div>}
  </section>;
});
