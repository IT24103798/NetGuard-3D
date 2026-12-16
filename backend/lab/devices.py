
from copy import deepcopy


# Create a virtual network device
def create_device(
    device_id,
    name,
    ip,
    device_type,
    position,
    zone,
    vlan=None,
    device_count=1
):

    return {
        "device_id": device_id,
        "name": name,
        "ip": ip,
        "type": device_type,
        "position": position,
        "zone": zone,
        "vlan": vlan,
        "device_count": device_count,
        "status": "online",
        "source": "simulation"
    }


# University core network
CORE_DEVICES = [

    create_device(
        "internet-01", "Internet",
        None, "Cloud",
        [0, 3, -16], "Core"
    ),

    create_device(
        "edge-router", "Edge Router",
        "192.168.10.1", "Router",
        [0, 1, -12], "Core", 10
    ),

    create_device(
        "firewall-01", "Firewall",
        "192.168.10.254", "Firewall",
        [0, 1, -8], "Core", 10
    ),

    create_device(
        "core-switch", "Core Switch",
        "192.168.10.2", "Switch",
        [0, 1, -4], "Core", 10
    )
]


# Central university server room
SERVER_DEVICES = [

    create_device(
        "server-switch", "Server Room Switch",
        "192.168.20.2", "Switch",
        [-18, 1, 1], "Server Room", 20
    ),

    create_device(
        "dns-server", "DNS Server",
        "192.168.20.10", "Server",
        [-26, 0, 7], "Server Room", 20
    ),

    create_device(
        "web-server", "Web Server",
        "192.168.20.20", "Server",
        [-22, 0, 7], "Server Room", 20
    ),

    create_device(
        "mail-server", "Mail Server",
        "192.168.20.30", "Server",
        [-18, 0, 7], "Server Room", 20
    ),

    create_device(
        "file-server", "File Server",
        "192.168.20.40", "Server",
        [-14, 0, 7], "Server Room", 20
    ),

    create_device(
        "identity-server", "Identity Server",
        "192.168.20.50", "Server",
        [-10, 0, 7], "Server Room", 20
    )
]


# Faculty of Computing
COMPUTING_DEVICES = [

    create_device(
        "com-router", "Computing Router",
        "192.168.30.1", "Router",
        [0, 1, 1], "Computing", 30
    ),

    create_device(
        "com-switch", "Computing Building Switch",
        "192.168.30.2", "Switch",
        [0, 1, 5], "Computing", 30
    ),

    create_device(
        "com-lab-switch", "Computing Lab Switch",
        "192.168.31.2", "Switch",
        [-5, 0, 10], "Computing", 31
    ),

    create_device(
        "com-wifi-switch", "Computing Wi-Fi Switch",
        "192.168.32.2", "Switch",
        [0, 0, 10], "Computing", 32
    ),

    create_device(
        "com-staff-switch", "Computing Staff Switch",
        "192.168.33.2", "Switch",
        [5, 0, 10], "Computing", 33
    ),

    create_device(
        "com-lab-pcs", "Computing Lab PCs (40)",
        "192.168.31.10", "Workstation",
        [-5, 0, 16], "Computing", 31, 40
    ),

    create_device(
        "com-access-point", "Computing Access Point",
        "192.168.32.3", "Access Point",
        [0, 0, 15], "Computing", 32
    ),

    create_device(
        "com-students", "Computing Wi-Fi Students",
        "192.168.32.10", "Laptop",
        [0, 0, 20], "Computing", 32
    ),

    create_device(
        "com-lecturer-pcs", "Computing Lecturer PCs (20)",
        "192.168.33.10", "Workstation",
        [5, 0, 16], "Computing", 33, 20
    )
]


# Faculty of Engineering
ENGINEERING_DEVICES = [

    create_device(
        "eng-router", "Engineering Router",
        "192.168.40.1", "Router",
        [18, 1, 1], "Engineering", 40
    ),

    create_device(
        "eng-switch", "Engineering Building Switch",
        "192.168.40.2", "Switch",
        [18, 1, 5], "Engineering", 40
    ),

    create_device(
        "eng-lab-switch", "Engineering Lab Switch",
        "192.168.41.2", "Switch",
        [13, 0, 10], "Engineering", 41
    ),

    create_device(
        "eng-wifi-switch", "Engineering Wi-Fi Switch",
        "192.168.42.2", "Switch",
        [18, 0, 10], "Engineering", 42
    ),

    create_device(
        "eng-staff-switch", "Engineering Staff Switch",
        "192.168.43.2", "Switch",
        [23, 0, 10], "Engineering", 43
    ),

    create_device(
        "eng-lab-pcs", "Engineering Lab PCs (30)",
        "192.168.41.10", "Workstation",
        [13, 0, 16], "Engineering", 41, 30
    ),

    create_device(
        "eng-access-point", "Engineering Access Point",
        "192.168.42.3", "Access Point",
        [18, 0, 15], "Engineering", 42
    ),

    create_device(
        "eng-students", "Engineering Wi-Fi Students",
        "192.168.42.10", "Laptop",
        [18, 0, 20], "Engineering", 42
    ),

    create_device(
        "eng-lecturer-pcs", "Engineering Lecturer PCs (15)",
        "192.168.43.10", "Workstation",
        [23, 0, 16], "Engineering", 43, 15
    )
]


# Combine all university network zones
LAB_DEVICES = (
    CORE_DEVICES
    + SERVER_DEVICES
    + COMPUTING_DEVICES
    + ENGINEERING_DEVICES
)


# Return an independent copy of the inventory
def get_lab_devices():

    return deepcopy(LAB_DEVICES)
