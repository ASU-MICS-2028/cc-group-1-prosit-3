"""MapReduce Job 4 (Original Cross-Domain): Traffic-Aware Waste Dispatch Join.

Reduce-side join combining:
  - Traffic stream: tagged ("traffic", vehicle_count, speed_kmh)
  - Waste stream:   tagged ("waste", fill_pct)
Shared composite key: (zone_id, hour_of_day)

Outputs a Dispatch Efficiency Score per (zone_id, hour_of_day) so waste trucks
are dispatched when bins are full AND road corridors are uncongested.
"""
from __future__ import annotations

import argparse
import math
import sys
from collections.abc import Iterable, Iterator

try:  # Hadoop ships this file next to the job; locally it lives in the package.
    from telemetry_json import as_csv
except ImportError:  # pragma: no cover
    from mapreduce.telemetry_json import as_csv


def map_tagged_lines(lines: Iterable[str]) -> Iterator[tuple[str, tuple[str, float, float]]]:
    for line in lines:
        parts = as_csv(line).strip().split(",")
        # Traffic CSV: intersection_id,zone_id,timestamp,vehicle_count,avg_speed_kmh
        if len(parts) == 5 and parts[0] != "intersection_id":
            _, zone_id, ts, veh_s, spd_s = parts
            try:
                hour = ts[11:13]
                veh, spd = float(veh_s), float(spd_s)
            except ValueError:
                continue
            if len(hour) == 2 and hour.isdigit() and int(hour) <= 23 and math.isfinite(veh) and math.isfinite(spd) and veh >= 0 and spd >= 0:
                yield f"{zone_id}|{hour}", ("traffic", veh, spd)
        # Waste CSV: bin_id,zone_id,lat,lng,subscriber_tier,timestamp,fill_pct,battery_pct
        elif len(parts) == 8 and parts[0] != "bin_id":
            _, zone_id, _, _, _, ts, fill_s, _ = parts
            try:
                hour = ts[11:13]
                fill = float(fill_s)
            except ValueError:
                continue
            if len(hour) == 2 and hour.isdigit() and int(hour) <= 23 and math.isfinite(fill) and 0 <= fill <= 100:
                yield f"{zone_id}|{hour}", ("waste", fill, 0.0)


def reduce_joined(key: str, tagged_values: Iterable[tuple[str, float, float]]) -> dict[str, object] | None:
    traffic_speeds: list[float] = []
    traffic_vols: list[float] = []
    waste_fills: list[float] = []

    for tag, v1, v2 in tagged_values:
        if tag == "traffic":
            traffic_vols.append(v1)
            traffic_speeds.append(v2)
        elif tag == "waste":
            waste_fills.append(v1)

    if not traffic_speeds or not waste_fills:
        return None

    zone_id, hour = key.split("|", 1)
    avg_speed = sum(traffic_speeds) / len(traffic_speeds)
    avg_vol = sum(traffic_vols) / len(traffic_vols)
    avg_fill = sum(waste_fills) / len(waste_fills)

    # Higher fill pressure + higher road speed = better dispatch window
    congestion_penalty = max(0.2, avg_speed / 60.0)
    dispatch_score = round((avg_fill / 100.0) * congestion_penalty * 100.0, 2)
    recommended = avg_speed >= 32.0 and avg_fill >= 45.0
    return {
        "zone_id": zone_id,
        "hour": int(hour),
        "avg_fill_pct": round(avg_fill, 2),
        "avg_speed_kmh": round(avg_speed, 2),
        "avg_vehicles": round(avg_vol, 2),
        "dispatch_efficiency_score": dispatch_score,
        "recommended_window": recommended,
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--mode", choices=["map", "reduce"], required=True)
    args = parser.parse_args()

    if args.mode == "map":
        for k, (tag, v1, v2) in map_tagged_lines(sys.stdin):
            sys.stdout.write(f"{k}\t{tag},{v1:.2f},{v2:.2f}\n")
        return 0

    current_key: str | None = None
    bucket: list[tuple[str, float, float]] = []

    def flush(k: str, vals: list[tuple[str, float, float]]) -> None:
        out = reduce_joined(k, vals)
        if out is not None:
            sys.stdout.write(
                f"{out['zone_id']}\t{out['hour']:02d}\t{out['avg_fill_pct']}\t"
                f"{out['avg_speed_kmh']}\t{out['dispatch_efficiency_score']}\t{out['recommended_window']}\n"
            )

    for line in sys.stdin:
        parts = line.strip().split("\t")
        if len(parts) != 2:
            continue
        k, val_s = parts
        vp = val_s.split(",")
        if len(vp) != 3:
            continue
        tup = (vp[0], float(vp[1]), float(vp[2]))
        if current_key is not None and k != current_key:
            flush(current_key, bucket)
            bucket = []
        current_key = k
        bucket.append(tup)
    if current_key is not None and bucket:
        flush(current_key, bucket)
    return 0


if __name__ == "__main__":
    sys.exit(main())
