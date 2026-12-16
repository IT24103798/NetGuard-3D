"""Refresh the offline frontend snapshot after editing the campus model."""
import json
from pathlib import Path
from lab.routes import devices, topology, stats, computer_lab


def snapshot():
    return dict(devices=devices(), topology=topology(), stats=stats(),
                computing=computer_lab("com-lab-pcs"))


if __name__ == "__main__":
    target = Path(__file__).resolve().parents[1] / "frontend/src/lab/campus.json"
    target.write_text(json.dumps(snapshot(), indent=2) + "\n", encoding="utf8")
