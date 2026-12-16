
from copy import deepcopy
from lab.devices import get_lab_devices


# University core network connections
CORE_LINKS = [

    {"source": "internet-01", "target": "edge-router"},

    {"source": "edge-router", "target": "firewall-01"},

    {"source": "firewall-01", "target": "core-switch"},

    {"source": "core-switch", "target": "server-switch"},

    {"source": "core-switch", "target": "com-router"},

    {"source": "core-switch", "target": "eng-router"}
]


# University server room connections
SERVER_LINKS = [

    {"source": "server-switch", "target": "dns-server"},

    {"source": "server-switch", "target": "web-server"},

    {"source": "server-switch", "target": "mail-server"},

    {"source": "server-switch", "target": "file-server"},

    {"source": "server-switch", "target": "identity-server"}
]


# Computing faculty connections
COMPUTING_LINKS = [

    {"source": "com-router", "target": "com-switch"},

    {"source": "com-switch", "target": "com-lab-switch"},

    {"source": "com-switch", "target": "com-wifi-switch"},

    {"source": "com-switch", "target": "com-staff-switch"},

    {"source": "com-lab-switch", "target": "com-lab-pcs"},

    {"source": "com-wifi-switch", "target": "com-access-point"},

    {"source": "com-access-point", "target": "com-students"},

    {"source": "com-staff-switch", "target": "com-lecturer-pcs"}
]


# Engineering faculty connections
ENGINEERING_LINKS = [

    {"source": "eng-router", "target": "eng-switch"},

    {"source": "eng-switch", "target": "eng-lab-switch"},

    {"source": "eng-switch", "target": "eng-wifi-switch"},

    {"source": "eng-switch", "target": "eng-staff-switch"},

    {"source": "eng-lab-switch", "target": "eng-lab-pcs"},

    {"source": "eng-wifi-switch", "target": "eng-access-point"},

    {"source": "eng-access-point", "target": "eng-students"},

    {"source": "eng-staff-switch", "target": "eng-lecturer-pcs"}
]


# Combine all connections
LAB_LINKS = (
    CORE_LINKS
    + SERVER_LINKS
    + COMPUTING_LINKS
    + ENGINEERING_LINKS
)


# Return the university network topology
def get_lab_topology():

    nodes = [
        {
            "id": device["device_id"],
            "name": device["name"],
            "ip": device["ip"],
            "type": device["type"],
            "position": device["position"],
            "zone": device["zone"],
            "vlan": device["vlan"],
            "device_count": device["device_count"],
            "status": device["status"],
            "source": device["source"]
        }

        for device in get_lab_devices()
    ]

    return {
        "name": "University Campus Network",
        "source": "simulation",
        "nodes": nodes,
        "links": deepcopy(LAB_LINKS)
    }
