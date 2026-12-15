"""MapReduce Job 3: Smart Waste Bin Latest-State & Zone Dispatch Readiness.

Key: zone_id -> (bin_id, timestamp, fill_pct)
Reducer keeps only the latest reading per bin_id inside each zone, then computes
zone-level "% of bins over threshold (>=80%)" to feed driver route dispatch.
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

DISPATCH_THRESHOLD_PCT = 80.0


def parse_waste_line(line: str) -> tuple[str, str, str, float] | None:
    parts = as_csv(line).strip().split(",")
    if len(parts) != 8 or parts[0] == "bin_id":
        return None
    bin_id, zone_id, _lat, _lng, _tier, ts, fill_s, _bat = parts
    try:
        fill = float(fill_s)
    except ValueError:
        return None
    # A fill level outside 0-100% (or NaN) is a sensor fault, not a reading.
    if not math.isfinite(fill) or fill < 0 or fill > 100:
        return None
    return zone_id, bin_id, ts, fill


def map_records(lines: Iterable[str]) -> Iterator[tuple[str, tuple[str, str, float]]]:
    for line in lines:
        parsed = parse_waste_line(line)
        if parsed is None:
            continue
        zone_id, bin_id, ts, fill_pct = parsed
        yield zone_id, (bin_id, ts, fill_pct)


def reduce_zone(zone_id: str, readings: Iterable[tuple[str, str, float]]) -> dict[str, object]:
    latest_per_bin: dict[str, tuple[str, float]] = {}
    for bin_id, ts, fill_pct in readings:
        prev = latest_per_bin.get(bin_id)
        if prev is None or ts > prev[0]:
            latest_per_bin[bin_id] = (ts, fill_pct)

    total_bins = len(latest_per_bin)
    critical_bins = [b for b, (_, f) in latest_per_bin.items() if f >= DISPATCH_THRESHOLD_PCT]
    avg_fill = sum(f for _, f in latest_per_bin.values()) / total_bins if total_bins > 0 else 0.0
    pct_over = (len(critical_bins) / total_bins * 100.0) if total_bins > 0 else 0.0
    return {
        "zone_id": zone_id,
        "total_bins": total_bins,
        "critical_bins_count": len(critical_bins),
        "pct_over_threshold": round(pct_over, 1),
        "avg_latest_fill_pct": round(avg_fill, 2),
        "priority_dispatch": pct_over >= 30.0 or len(critical_bins) >= 3,
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--mode", choices=["map", "reduce"], required=True)
    args = parser.parse_args()

    if args.mode == "map":
        for zone_id, (bin_id, ts, fill) in map_records(sys.stdin):
            sys.stdout.write(f"{zone_id}\t{bin_id},{ts},{fill:.2f}\n")
        return 0

    current_zone: str | None = None
    bucket: list[tuple[str, str, float]] = []

    def flush(z: str, vals: list[tuple[str, str, float]]) -> None:
        out = reduce_zone(z, vals)
        sys.stdout.write(
            f"{out['zone_id']}\t{out['total_bins']}\t{out['critical_bins_count']}\t"
            f"{out['pct_over_threshold']}\t{out['avg_latest_fill_pct']}\t{out['priority_dispatch']}\n"
        )

    for line in sys.stdin:
        parts = line.strip().split("\t")
        if len(parts) != 2:
            continue
        z, val_s = parts
        vp = val_s.split(",")
        if len(vp) != 3:
            continue
        tup = (vp[0], vp[1], float(vp[2]))
        if current_zone is not None and z != current_zone:
            flush(current_zone, bucket)
            bucket = []
        current_zone = z
        bucket.append(tup)
    if current_zone is not None and bucket:
        flush(current_zone, bucket)
    return 0


if __name__ == "__main__":
    sys.exit(main())
