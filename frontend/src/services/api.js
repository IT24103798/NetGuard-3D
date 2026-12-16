// Backend API URL
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL?.trim() || "http://127.0.0.1:8000")
    .replace(/\/+$/, "");


// Common API request function
async function fetchData(endpoint) {

    // Cancel requests that take too long
    const controller = new AbortController();

    const timeout = setTimeout(() => {
        controller.abort();
    }, 5000);

    try {

        const response = await fetch(
            `${API_BASE_URL}${endpoint}`,
            {
                signal: controller.signal,
                cache: "no-store"
            }
        );

        // Check HTTP response
        if (!response.ok) {
            throw new Error(
                `API request failed: ${response.status}`
            );
        }

        // Return JSON data
        return await response.json();

    } finally {

        // Remove the timeout
        clearTimeout(timeout);

    }
}


// Backend health
export function getHealth() {
    return fetchData("/api/health");
}


// Device information
export function getDevices() {
    return fetchData("/api/devices");
}


// Network topology
export function getTopology() {
    return fetchData("/api/network/topology");
}


// Network statistics
export function getNetworkStats() {
    return fetchData("/api/network/stats");
}

// Retrieve saved network measurement history
export function getHistory() {
    return fetchData("/api/network/history");
}
export const getInterfaces = () => fetchData("/api/interfaces");

export async function saveInterfaces(selected) {
  const response = await fetch(API_BASE_URL + "/api/interfaces", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ selected }),
  });
  if (!response.ok) throw new Error("Refresh the list and select available adapters.");
  return response.json();
}
