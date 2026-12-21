export function utc(value) {
  return new Date(value).toISOString().replace("T"," ").slice(0,19) + " UTC";
}

export const pages = {
  overview:"SOC Overview", alerts:"Security Alerts", events:"Security Events",
  simulation:"Security Simulation", rules:"Detection Rules", risk:"Risk Assessment", incidents:"Incident Investigation", responses:"Response Management", analytics:"Security Analytics and Reports", local:"Real Local Security Monitoring"
};

export const periods = {"24h":"Last 24 hours","7d":"Last 7 days","30d":"Last 30 days",all:"All time"};

export function socRoute(url) {
  const query = url.searchParams;
  const tab = query.get("tab");
  const source = query.get("source");
  const period = query.get("period");
  const page = Object.hasOwn(pages,tab) ? tab : "overview";
  const alert=query.get("alert");
  const id=query.get("case");
  const device=query.get("device");
  return {page,...(page==="responses" && device ? {device}:{}),...(page==="incidents" && id && id.length<=128 ? {caseId:id}:{}),...(["alerts","responses"].includes(page) && alert && alert.length<=128 ? {alert}:{}),source:["simulation","real_local"].includes(source) ? source : "",
    period:Object.hasOwn(periods,period) ? period : page==="overview" ? "24h" : "all"};
}

export function socHref(page,{source,period}={}) {
  const params = new URLSearchParams({mode:"security",tab:page});
  if (source) params.set("source",source);
  if (period) params.set("period",period);
  return "?" + params;
}
