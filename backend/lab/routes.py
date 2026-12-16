
from fastapi import APIRouter, HTTPException

from lab.devices import get_lab_devices
from lab.topology import get_lab_topology

from lab.computers import (
    get_all_computers,
    get_computer_lab
)

# Create separate university virtual lab router
router = APIRouter(
    prefix="/api/lab",
    tags=["Virtual Network Lab"]
)


# Return all university virtual devices
@router.get("/devices")
def devices():

    return get_lab_devices()


# Return university network topology
@router.get("/topology")
def topology():

    return get_lab_topology()


# Return university lab statistics
@router.get("/stats")
def stats():

    devices = get_lab_devices()

    topology_data = get_lab_topology()

    return {

        "total_devices": len(devices),

        "online_devices": sum(
            device["status"] == "online"
            for device in devices
        ),

        "unreachable_devices": sum(
            device["status"] == "unreachable"
            for device in devices
        ),

        "total_links": len(
            topology_data["links"]
        ),

        "total_servers": sum(
            device["type"] == "Server"
            for device in devices
        ),

        "total_access_points": sum(
            device["type"] == "Access Point"
            for device in devices
        ),

        "total_pcs": sum(
            device["device_count"]
            for device in devices
            if device["type"] == "Workstation"
        ),

        "total_switches": sum(
            device["type"] == "Switch"
            for device in devices
        ),

        "total_routers": sum(
            device["type"] == "Router"
            for device in devices
        ),

        "total_zones": len({
            device["zone"]
            for device in devices
            if device["zone"] != "Core"
        }),

        "source": "simulation"
    }

# Return all individual Computing Lab PCs
@router.get("/computers")
def all_computers():

    computers = get_all_computers()

    return {
        "total_computers": len(computers),
        "source": "simulation",
        "computers": computers
    }


# Return Computing Lab topology
@router.get("/computers/{group_id}")
def computer_lab(group_id: str):

    try:

        return get_computer_lab(group_id)

    except ValueError as error:

        raise HTTPException(
            status_code=404,
            detail=str(error)
        )
