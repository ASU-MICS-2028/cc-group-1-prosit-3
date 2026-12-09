"""Live Accra IoT Sensor Simulator with Local Offline Buffering & Recovery Flush.

Publishes simulated Traffic, Smart Waste Bin, and Smart Energy Meter readings to
the C# .NET 10 backend (`POST /api/v1/telemetry/ingest`). If the backend is unreachable
(simulated Accra connectivity outage), readings buffer locally in a JSONL queue and
automatically flush on reconnect without data loss.

Usage:
    python -m generator.live_simulator --api http://localhost:8000 --ticks 10 --interval 1.0
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

import numpy as np

from generator.accra_config import ACCRA_ZONES


def build_tick_batch(rng: np.random.Generator) -> list[dict[str, object]]:
    now = dt.datetime.now(dt.UTC).strftime("%Y-%m-%dT%H:%M:%SZ")
    batch: list[dict[str, object]] = []
    for z in ACCRA_ZONES:
        veh = float(np.clip(rng.poisson(35.0 * z.traffic_weight / 1.8), 5, 135))
        spd = float(np.clip(60.0 * (1.0 - 0.85 * (veh / 140.0)) + rng.normal(0.0, 2.0), 6.0, 60.0))
        fill = float(np.clip(rng.uniform(25.0, 96.0), 0.0, 100.0))
        kwh = float(np.clip(z.base_kwh_per_meter * rng.uniform(0.8, 2.4), 0.5, 30.0))
        volt = float(np.clip(230.0 - kwh * 0.85 - z.injected_loss_ratio * 15.0, 195.0, 240.0))

        batch.append(
            {
                "domain": "traffic",
                "deviceId": f"{z.zone_id}_INT_01",
                "zoneId": z.zone_id,
                "primaryValue": round(veh, 1),
                "secondaryValue": round(spd, 1),
                "timestampUtc": now,
            }
        )
        batch.append(
            {
                "domain": "waste",
                "deviceId": f"BIN_{z.zone_id}_001",
                "zoneId": z.zone_id,
                "primaryValue": round(fill, 1),
                "secondaryValue": None,
                "timestampUtc": now,
            }
        )
        batch.append(
            {
                "domain": "energy",
                "deviceId": f"MTR_{z.zone_id}_001",
                "zoneId": z.zone_id,
                "primaryValue": round(kwh, 2),
                "secondaryValue": round(volt, 1),
                "timestampUtc": now,
            }
        )
    return batch


def post_batch(api_url: str, readings: list[dict[str, object]], timeout: float = 3.0) -> bool:
    url = f"{api_url.rstrip('/')}/api/v1/telemetry/ingest"
    data = json.dumps(readings).encode("utf-8")
    req = urllib.request.Request(url, data=data, headers={"Content-Type": "application/json"}, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return 200 <= resp.status < 300
    except (urllib.error.URLError, TimeoutError, OSError):
        return False


def run_simulator(api_url: str, ticks: int, interval: float, buffer_file: Path, seed: int = 42) -> dict[str, int]:
    rng = np.random.default_rng(seed)
    sent_batches = 0
    buffered_batches = 0
    flushed_batches = 0

    for tick in range(1, ticks + 1):
        # Attempt to flush any offline-buffered batches first
        if buffer_file.exists():
            lines = [ln for ln in buffer_file.read_text(encoding="utf-8").splitlines() if ln.strip()]
            remaining: list[str] = []
            for ln in lines:
                if post_batch(api_url, json.loads(ln)):
                    flushed_batches += 1
                else:
                    remaining.append(ln)
            if remaining:
                buffer_file.write_text("\n".join(remaining) + "\n", encoding="utf-8")
            else:
                buffer_file.unlink()

        batch = build_tick_batch(rng)
        if post_batch(api_url, batch):
            sent_batches += 1
        else:
            buffer_file.parent.mkdir(parents=True, exist_ok=True)
            with buffer_file.open("a", encoding="utf-8") as f:
                f.write(json.dumps(batch) + "\n")
            buffered_batches += 1

        if tick < ticks and interval > 0:
            time.sleep(interval)

    return {"sent_batches": sent_batches, "buffered_batches": buffered_batches, "flushed_batches": flushed_batches}


def main() -> int:
    parser = argparse.ArgumentParser(description="Live Accra IoT sensor simulator with offline buffer.")
    parser.add_argument("--api", default="http://localhost:8000")
    parser.add_argument("--ticks", type=int, default=5)
    parser.add_argument("--interval", type=float, default=1.0)
    parser.add_argument("--buffer-file", type=Path, default=Path("data/offline_buffer.jsonl"))
    args = parser.parse_args()

    res = run_simulator(args.api, args.ticks, args.interval, args.buffer_file)
    print(json.dumps(res, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
