"""MapReduce Job 1: Traffic Hotspot Aggregation & Top-K Congested Intersections.

Supports Hadoop Streaming (`--mode map|in_map|combine|reduce`) and direct Python testing.
Key: (intersection_id, hour_of_day) -> (sum_vehicles, count, min_speed, max_vehicles)
Combiner-safe: aggregates (sum, count, min, max) tuples rather than raw averages.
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


def parse_traffic_line(line: str) -> tuple[str, str, int, float] | None:
    parts = as_csv(line).strip().split(",")
    if len(parts) != 5 or parts[0] == "intersection_id":
        return None
    intersection_id, _zone_id, ts, veh_s, spd_s = parts
    try:
        hour = ts[11:13]
        if len(hour) != 2 or not hour.isdigit() or int(hour) > 23:
            return None
        vehicles, speed = int(veh_s), float(spd_s)
    except ValueError:
        return None
    # Corrupt sensor rows (NaN/inf, negative counts or speeds) are dropped, not averaged in.
    if vehicles < 0 or not math.isfinite(speed) or speed < 0:
        return None
    return intersection_id, hour, vehicles, speed


def map_records(lines: Iterable[str], in_mapper_combining: bool = False) -> Iterator[tuple[str, tuple[float, int, float, int]]]:
    """Emit (key='intersection|hour', (sum_veh, count, min_speed, max_veh))."""
    if not in_mapper_combining:
        for line in lines:
            parsed = parse_traffic_line(line)
            if parsed is None:
                continue
            inter_id, hour, veh, spd = parsed
            yield f"{inter_id}|{hour}", (float(veh), 1, spd, veh)
        return

    # Pattern: In-Mapper Combining (reduces intermediate records before shuffle)
    acc: dict[str, list[float]] = {}
    for line in lines:
        parsed = parse_traffic_line(line)
        if parsed is None:
            continue
        inter_id, hour, veh, spd = parsed
        key = f"{inter_id}|{hour}"
        if key not in acc:
            acc[key] = [float(veh), 1, spd, float(veh)]
        else:
            entry = acc[key]
            entry[0] += float(veh)
            entry[1] += 1
            entry[2] = min(entry[2], spd)
            if veh > entry[3]:
                entry[3] = float(veh)
    for key, entry in acc.items():
        yield key, (entry[0], int(entry[1]), entry[2], int(entry[3]))


def combine_values(values: Iterable[tuple[float, int, float, int]]) -> tuple[float, int, float, int]:
    """Associative & commutative combiner over (sum, count, min_speed, max_veh)."""
    total_veh = 0.0
    total_cnt = 0
    min_spd = float("inf")
    max_veh = 0
    for s_veh, cnt, spd, m_veh in values:
        total_veh += s_veh
        total_cnt += cnt
        min_spd = min(min_spd, spd)
        max_veh = max(max_veh, m_veh)
    return total_veh, total_cnt, min_spd, max_veh


def reduce_key(key: str, values: Iterable[tuple[float, int, float, int]]) -> dict[str, object]:
    total_veh, total_cnt, min_spd, max_veh = combine_values(values)
    inter_id, hour = key.split("|", 1)
    avg_veh = total_veh / total_cnt if total_cnt > 0 else 0.0
    return {
        "intersection_id": inter_id,
        "hour": int(hour),
        "avg_vehicles": round(avg_veh, 2),
        "max_vehicles": max_veh,
        "min_speed_kmh": round(min_spd, 2),
        "readings": total_cnt,
    }


def _stream_map(in_mapper: bool) -> None:
    for key, (s_veh, cnt, min_spd, max_veh) in map_records(sys.stdin, in_mapper_combining=in_mapper):
        sys.stdout.write(f"{key}\t{s_veh:.2f},{cnt},{min_spd:.2f},{max_veh}\n")


def _stream_reduce(as_combiner: bool) -> None:
    current_key: str | None = None
    bucket: list[tuple[float, int, float, int]] = []

    def flush(k: str, vals: list[tuple[float, int, float, int]]) -> None:
        if as_combiner:
            s_veh, cnt, min_spd, max_veh = combine_values(vals)
            sys.stdout.write(f"{k}\t{s_veh:.2f},{cnt},{min_spd:.2f},{max_veh}\n")
        else:
            out = reduce_key(k, vals)
            sys.stdout.write(
                f"{out['intersection_id']}\t{out['hour']:02d}\t{out['avg_vehicles']}\t"
                f"{out['max_vehicles']}\t{out['min_speed_kmh']}\t{out['readings']}\n"
            )

    for line in sys.stdin:
        parts = line.strip().split("\t")
        if len(parts) != 2:
            continue
        k, val_s = parts
        v_parts = val_s.split(",")
        if len(v_parts) != 4:
            continue
        tup = (float(v_parts[0]), int(v_parts[1]), float(v_parts[2]), int(v_parts[3]))
        if current_key is not None and k != current_key:
            flush(current_key, bucket)
            bucket = []
        current_key = k
        bucket.append(tup)
    if current_key is not None and bucket:
        flush(current_key, bucket)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--mode", choices=["map", "in_map", "combine", "reduce"], required=True)
    args = parser.parse_args()
    if args.mode in ("map", "in_map"):
        _stream_map(in_mapper=(args.mode == "in_map"))
    else:
        _stream_reduce(as_combiner=(args.mode == "combine"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
