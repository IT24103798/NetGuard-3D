export function searchDevices(devices, query, zone = "All") {
  const term = query.trim().toLowerCase();
  return devices.filter(device => {
    if (zone !== "All" && device.zone !== zone) return false;
    return !term || [device.name, device.id, device.ip].some(value =>
      value?.toLowerCase().includes(term));
  });
}
