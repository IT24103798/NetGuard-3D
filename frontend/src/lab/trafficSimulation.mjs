
// Virtual Network Traffic Simulation
// All capacities and measurements are simulated.


// Default virtual link capacities in Mbps
export const LINK_CAPACITY = Object.freeze({

  BACKBONE: 10000,

  DISTRIBUTION: 1000,

  SERVER: 1000,

  ACCESS: 1000,

  WIRELESS: 300,

  INTERNET: 1000,

  DEFAULT: 1000

});


// Determine the virtual capacity of a network link
export function getLinkCapacity(source, target) {

  if (!source || !target) {

    return LINK_CAPACITY.DEFAULT;

  }


  // Internet connection
  if (

    source.type === "Cloud" ||

    target.type === "Cloud"

  ) {

    return LINK_CAPACITY.INTERNET;

  }


  // Core network backbone
  if (

    source.id === "core-switch" ||

    target.id === "core-switch"

  ) {

    return LINK_CAPACITY.BACKBONE;

  }


  // Wireless connections
  if (

    source.type === "Access Point" ||

    target.type === "Access Point"

  ) {

    return LINK_CAPACITY.WIRELESS;

  }


  // Server connections
  if (

    source.type === "Server" ||

    target.type === "Server"

  ) {

    return LINK_CAPACITY.SERVER;

  }


  // Router distribution connections
  if (

    source.type === "Router" ||

    target.type === "Router"

  ) {

    return LINK_CAPACITY.DISTRIBUTION;

  }


  // End-user device connections
  if (

    ["Workstation", "Laptop", "Mobile"]
      .includes(source.type) ||

    ["Workstation", "Laptop", "Mobile"]
      .includes(target.type)

  ) {

    return LINK_CAPACITY.ACCESS;

  }


  return LINK_CAPACITY.DEFAULT;

}


// Simulated traffic workload configuration
export const TRAFFIC_PROFILES = Object.freeze({

  normal: Object.freeze({

    minLoad: 0.15,
    maxLoad: 0.45

  }),

  high: Object.freeze({

    minLoad: 0.65,
    maxLoad: 0.98

  })

});


// Generate simulated traffic demand in Mbps
export function generateTrafficDemand({

  capacity,

  workload = "normal",

  time = 0,

  linkIndex = 0,

  available = true,

  reachable = true

}) {

  // Do not generate core-related traffic
  // for unavailable or disconnected links.

  if (!available || !reachable) {

    return 0;

  }


  const profile =
    TRAFFIC_PROFILES[workload] ??
    TRAFFIC_PROFILES.normal;


  // Generate smooth traffic variations.
  // Different links have different traffic patterns.

  const variation = (

    Math.sin(
      time * 0.8 + linkIndex * 1.7
    ) + 1

  ) / 2;


  const load =

    profile.minLoad +

    (profile.maxLoad - profile.minLoad) *
    variation;


  const demand = capacity * load;


  return Number(demand.toFixed(2));

}


// Calculate simulated bandwidth utilization
export function calculateBandwidth(capacity, demand) {

  // Validate input values
  if (
    !Number.isFinite(capacity) ||
    !Number.isFinite(demand) ||
    capacity <= 0 ||
    demand < 0
  ) {
    throw new RangeError(
      "Invalid capacity or traffic demand"
    );
  }

  // Throughput cannot exceed link capacity
  const throughput = Math.min(
    demand,
    capacity
  );

  // Calculate bandwidth utilization percentage
  const utilization =
    (throughput / capacity) * 100;

  // Calculate unused link capacity
  const remainingCapacity =
    capacity - throughput;

  // Calculate demand exceeding link capacity
  const excessDemand =
    Math.max(0, demand - capacity);

  // Determine congestion level
  let congestion = "normal";

  if (utilization >= 85) {

    congestion = "congested";

  } else if (utilization >= 60) {

    congestion = "moderate";

  }

  return {

    capacityMbps: capacity,

    demandMbps: demand,

    throughputMbps:
      Number(throughput.toFixed(2)),

    utilizationPercent:
      Number(utilization.toFixed(2)),

    remainingCapacityMbps:
      Number(remainingCapacity.toFixed(2)),

    excessDemandMbps:
      Number(excessDemand.toFixed(2)),

    congestion

  };

}


// Simulate network latency and packet loss
export function calculateLinkQuality({

  utilizationPercent = 0,

  available = true,

  reachable = true,

  baseLatencyMs = 2,

  excessDemandMbps = 0,

  demandMbps = 0

} = {}) {

  // No measurable latency when the link
  // is unavailable or disconnected.

  if (!available || !reachable) {

    return {

      latencyMs: null,

      packetLossPercent:
        demandMbps > 0 ? 100 : null,

      quality: "unreachable"

    };

  }


  // Keep utilization within valid limits
  const utilization = Math.min(

    100,

    Math.max(0, utilizationPercent)

  );


  // Calculate simulated congestion delay
  const congestionDelay =

    50 * Math.pow(utilization / 100, 4);


  // Calculate total simulated latency
  const latency =

    baseLatencyMs + congestionDelay;


  // Calculate congestion-related packet loss
  let congestionLoss = 0;

  if (utilization > 85) {

    congestionLoss =

      ((utilization - 85) / 15) * 5;

  }


  // Calculate loss from excess traffic demand
  const overloadLoss = demandMbps > 0

    ? (excessDemandMbps / demandMbps) * 100

    : 0;


  // Combine the simulated loss estimates
  const packetLoss = Math.min(

    100,

    overloadLoss +

    (100 - overloadLoss) *
    congestionLoss / 100

  );


  // Determine overall connection quality
  let quality = "good";

  if (utilization >= 85) {

    quality = "poor";

  } else if (utilization >= 60) {

    quality = "moderate";

  }


  return {

    latencyMs:
      Number(latency.toFixed(2)),

    packetLossPercent:
      Number(packetLoss.toFixed(2)),

    quality

  };

}


// Calculate complete simulated traffic metrics
// for every virtual network connection.

export function buildTrafficSnapshot(

  nodes = [],

  links = [],

  workload = "normal",

  time = 0

) {

  const nodeMap = new Map(

    nodes.map(node => [node.id, node])

  );


  return links.map((link, index) => {

    const source = nodeMap.get(link.source);

    const target = nodeMap.get(link.target);


    // Check virtual device and link availability

    const available = Boolean(

      source &&

      target &&

      link.available !== false &&

      source.deviceAvailable &&

      target.deviceAvailable

    );


    // Check Core Switch reachability

    const reachable = Boolean(

      available &&

      source.networkReachable &&

      target.networkReachable

    );


    // Determine simulated link capacity

    const capacity = getLinkCapacity(

      source,

      target

    );


    // Generate virtual traffic demand

    const baseDemand = generateTrafficDemand({

      capacity,

      workload,

      time,

      linkIndex: index,

      available,

      reachable

    });
    const demand = Number((baseDemand * (link.demandScale ?? 1)).toFixed(2));


    // Calculate bandwidth metrics

    const bandwidth = calculateBandwidth(

      capacity,

      demand

    );


    // Calculate network quality

    const quality = calculateLinkQuality({

      utilizationPercent:
        bandwidth.utilizationPercent,

      available,

      reachable,

      excessDemandMbps:
        bandwidth.excessDemandMbps,

      demandMbps:
        bandwidth.demandMbps

    });


    // Determine link state and visualization color

    let trafficStatus = bandwidth.congestion;

    let trafficColor = "#20d99a";


    if (!available) {

      trafficStatus = "failed";

      trafficColor = "#ff647c";

    } else if (!reachable) {

      trafficStatus = "disconnected";

      trafficColor = "#d97706";

    } else if (

      bandwidth.congestion === "congested"

    ) {

      trafficColor = "#ff647c";

    } else if (

      bandwidth.congestion === "moderate"

    ) {

      trafficColor = "#fbbf24";

    }


    return {

      ...link,

      available,

      reachable,

      ...bandwidth,

      ...quality,

      trafficStatus,

      trafficColor,

      source: link.source,

      target: link.target,

      dataSource: "simulation"

    };

  });

}


// Calculate campus-wide virtual network statistics
export function getTrafficStatistics(links = []) {

  // Identify available and core-reachable links
  const activeLinks = links.filter(

    link => link.available && link.reachable

  );


  // Count network link states
  const normalLinks = links.filter(

    link => link.trafficStatus === "normal"

  ).length;


  const moderateLinks = links.filter(

    link => link.trafficStatus === "moderate"

  ).length;


  const congestedLinks = links.filter(

    link => link.trafficStatus === "congested"

  ).length;


  const disconnectedLinks = links.filter(

    link => link.trafficStatus === "disconnected"

  ).length;


  const failedLinks = links.filter(

    link => link.trafficStatus === "failed"

  ).length;


  // Calculate aggregate active link capacity
  const totalCapacityMbps = activeLinks.reduce(

    (total, link) =>
      total + (link.capacityMbps ?? 0),

    0

  );


  // Calculate aggregate link throughput
  const totalThroughputMbps = activeLinks.reduce(

    (total, link) =>
      total + (link.throughputMbps ?? 0),

    0

  );


  // Calculate average link utilization
  const averageUtilization = activeLinks.length > 0

    ? activeLinks.reduce(

        (total, link) =>
          total + (link.utilizationPercent ?? 0),

        0

      ) / activeLinks.length

    : null;


  // Calculate capacity-weighted utilization
  const weightedUtilization = totalCapacityMbps > 0

    ? (
        totalThroughputMbps /
        totalCapacityMbps
      ) * 100

    : null;


  // Include only valid latency measurements
  const latencyLinks = activeLinks.filter(

    link => Number.isFinite(link.latencyMs)

  );


  const averageLatency = latencyLinks.length > 0

    ? latencyLinks.reduce(

        (total, link) =>
          total + link.latencyMs,

        0

      ) / latencyLinks.length

    : null;


  // Include only valid packet loss measurements
  const packetLossLinks = activeLinks.filter(

    link => Number.isFinite(
      link.packetLossPercent
    )

  );


  const averagePacketLoss = packetLossLinks.length > 0

    ? packetLossLinks.reduce(

        (total, link) =>
          total + link.packetLossPercent,

        0

      ) / packetLossLinks.length

    : null;


  // Round calculated values
  const round = value => value == null

    ? null

    : Number(value.toFixed(2));


  return {

    totalLinks: links.length,

    activeLinks: activeLinks.length,

    normalLinks,

    moderateLinks,

    congestedLinks,

    disconnectedLinks,

    failedLinks,

    totalCapacityMbps:
      round(totalCapacityMbps),

    totalThroughputMbps:
      round(totalThroughputMbps),

    averageUtilizationPercent:
      round(averageUtilization),

    weightedUtilizationPercent:
      round(weightedUtilization),

    averageLatencyMs:
      round(averageLatency),

    averagePacketLossPercent:
      round(averagePacketLoss),

    source: "simulation"

  };

}
