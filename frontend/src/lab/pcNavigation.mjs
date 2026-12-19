import campus from "./campus.json" with {type:"json"};

const computers = new Set(campus.computing.computers.map(pc => pc.id));

export function pcLinks(id) {
  if (!computers.has(id)) return null;
  const device = encodeURIComponent(id);
  return {
    id,
    room: "?mode=computers&device=" + device,
    activity: "?mode=analytics&device=" + device,
    resources: "?mode=resources&tab=lab&device=" + device
  };
}
