import campus from "./campus.json" with { type: "json" };

export const { nodes, links } = campus.topology;
export const inventory = new Map([...nodes, ...campus.computing.nodes].map(n => [n.id, n]));
const logical = new Set(nodes.map(n => n.id));
export const durations = [5, 10, 15, 30, 60];

export const scenarios = [
  ["normal", "Normal Operation", "Baseline", [], "Compare with a healthy campus.", "Existing failures stay in place.", "Use Restore All Devices for a clean baseline."],
  ["lab", "Computing Lab Switch Failure", "Access", ["com-lab-switch"], "Remove the lab uplink.", "Access switches connect endpoint groups.", "The lab group loses its path to Core."],
  ["computing", "Computing Faculty Router Failure", "Distribution", ["com-router"], "Isolate Computing.", "Local switches can remain available.", "Computing loses backbone access."],
  ["engineering", "Engineering Faculty Router Failure", "Distribution", ["eng-router"], "Isolate Engineering.", "Faculty branches have separate paths.", "Engineering loses backbone access."],
  ["servers", "Server Room Switch Failure", "Distribution", ["server-switch"], "Disconnect the server room.", "Servers can stay powered while isolated.", "Server paths to Core are lost."],
  ["dns", "DNS Server Failure", "Service", ["dns-server"], "Remove the DNS endpoint.", "The graph does not emulate name resolution.", "Other server paths remain intact."],
  ["web", "Web Server Failure", "Service", ["web-server"], "Remove the web endpoint.", "A leaf has no downstream devices.", "Only the web endpoint path is lost."],
  ["firewall", "Firewall Failure", "Perimeter", ["firewall-01"], "Interrupt the perimeter path.", "Core reachability is separate from Internet access.", "The edge and Internet lose Core access."],
  ["edge", "Edge Router Failure", "Perimeter", ["edge-router"], "Remove the WAN router.", "The firewall still has a campus path.", "Internet loses Core access."],
  ["core", "Core Switch Failure", "Backbone", ["core-switch"], "Remove the reference switch.", "Available local links can remain isolated.", "All Core paths disappear."],
  ["multiple", "Multiple Device Failures", "Combined", ["core-switch","com-lab-switch"], "Combine backbone and access outages.", "Restoring the backbone may leave a local outage.", "Core and lab paths are interrupted."],
  ["custom", "Custom Failure Scenario", "Custom", [], "Choose logical devices below.", "Overlapping failures share one graph.", "Preview the combined effect before applying."]
].map(([id,name,category,targets,description,lesson,impact]) =>
  ({ id,name,category,targets,description,lesson,impact }));

export function targetsFor(id, custom = []) {
  const preset = scenarios.find(s => s.id === id);
  const ids = id === "custom" ? custom : preset?.targets;
  if (!Array.isArray(ids) || (!ids.length && id !== "normal") ||
      !ids.every(key => logical.has(key))) return null;
  return [...new Set(ids)];
}
