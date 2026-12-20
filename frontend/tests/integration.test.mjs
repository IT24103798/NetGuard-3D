import test from "node:test";
import assert from "node:assert/strict";
import { sessionTelemetry } from "../src/services/integration.mjs";
import { initialSimulation } from "../src/lab/simulation.mjs";

test("browser overlay preserves local rows and isolates individual PC memory and group traffic", () => {
  const real = {device:{device_id:"pc-01", data_source:"real_local"}};
  const input = ["com-lab-pcs-01","com-lab-pcs-02","com-lab-pcs","dns-server"].map(device_id =>
    ({schema_version:"1.0",device:{device_id,data_source:"simulation"},
      resources:{uptime_seconds:null},network:{throughput_mbps:null}}));
  const [host,first,second,group,server] = sessionTelemetry([real,...input], {
    simulation:initialSimulation(), records:{}, resources:{workload:"normal",overrides:{"com-lab-pcs-01":12}}
  });
  assert.equal(host, real);
  assert.equal(first.resources.swap_used_bytes,4*2**30);
  assert.equal(second.resources.swap_used_bytes,0);
  assert.equal(first.network.throughput_mbps,null);
  assert.equal(typeof group.network.throughput_mbps,"number");
  assert.equal(server.resources.cpu_percent,undefined);
  assert.equal(first.device.availability_status,"online");
  assert.match(first.resource_sample.measured_at_utc,/Z$/);
  assert.ok(first.missing_metrics.includes("resources.uptime_seconds"));
  assert.equal(input[0].resources.cpu_percent,undefined);
});
