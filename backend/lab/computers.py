from lab.devices import get_lab_devices


# Only the Computing Computer Lab supports expansion
COMPUTER_GROUPS = {
    "com-lab-pcs": "com-lab-switch"
}


# Generate individual virtual computers
def get_group_computers(group_id):

    if group_id not in COMPUTER_GROUPS:
        raise ValueError("Invalid computer group")

    group = next(
        (
            device
            for device in get_lab_devices()
            if device["device_id"] == group_id
        ),
        None
    )

    if group is None:
        raise ValueError("Computer group not found")

    subnet = group["ip"].rsplit(".", 1)[0]

    first_host = int(
        group["ip"].rsplit(".", 1)[1]
    )

    count = group["device_count"]

    columns = 8

    computers = []

    # Generate 40 individual virtual PCs
    for index in range(count):

        number = index + 1

        row = index // columns

        column = index % columns

        computers.append({

            "id": f"{group_id}-{number:02d}",

            "name": f"PC-{number:02d}",

            "ip": f"{subnet}.{first_host + index}",

            "type": "Workstation",

            "zone": group["zone"],

            "vlan": group["vlan"],

            "subnet_mask": "255.255.255.0",

            "group_id": group_id,

            "status": group["status"],

            "source": "simulation",

            "position": [
                (column - 3.5) * 3,
                0,
                row * 3
            ]

        })

    return computers


# Return Computing Lab computers
def get_all_computers():

    return get_group_computers("com-lab-pcs")


# Return Computing Lab topology
def get_computer_lab(group_id):

    computers = get_group_computers(group_id)

    devices = get_lab_devices()

    group = next(
        device
        for device in devices
        if device["device_id"] == group_id
    )

    switch_id = COMPUTER_GROUPS[group_id]

    switch = next(
        device
        for device in devices
        if device["device_id"] == switch_id
    )

    # Access switch inside the computer lab
    switch_node = {

        "id": switch["device_id"],

        "name": "Computing Lab Switch",

        "ip": switch["ip"],

        "type": "Switch",

        "zone": switch["zone"],

        "vlan": switch["vlan"],

        "status": switch["status"],

        "source": "simulation",

        "position": [0, 1, -5]

    }

    # Connect every PC to the lab access switch
    links = [

        {
            "source": switch_id,
            "target": computer["id"]
        }

        for computer in computers

    ]

    return {

        "group_id": group_id,

        "name": group["name"],

        "zone": group["zone"],

        "vlan": group["vlan"],

        "source": "simulation",

        "total_computers": len(computers),

        "online_computers": sum(
            computer["status"] == "online"
            for computer in computers
        ),

        "computers": computers,

        "nodes": [switch_node] + computers,

        "links": links

    }


# Local development test
if __name__ == "__main__":

    computers = get_all_computers()

    print("Computing Lab PCs:", len(computers))

    print("First IP:", computers[0]["ip"])

    print("Last IP:", computers[-1]["ip"])

    topology = get_computer_lab("com-lab-pcs")

    print("Lab Nodes:", len(topology["nodes"]))

    print("Lab Links:", len(topology["links"]))
