"""Execute all 4 SmartCity Accra MapReduce jobs end-to-end and export reduced JSON artifacts.

This runner executes the exact same map/combine/reduce logic used by Hadoop Streaming on AWS EMR
and exports compact reduced tables for the C# .NET 10 Serving Layer and AMA Dashboard.

Usage:
    python -m mapreduce.run_all_jobs --data-dir data/raw --out-file ../docs/figures/smartcity_mapreduce_outputs.json
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import sys
import time
from collections import defaultdict
from pathlib import Path

from mapreduce.energy_patterns import map_records as energy_map
from mapreduce.energy_patterns import reduce_key as energy_reduce
from mapreduce.traffic_hotspots import map_records as traffic_map
from mapreduce.traffic_hotspots import reduce_key as traffic_reduce
from mapreduce.waste_readiness import map_records as waste_map
from mapreduce.waste_readiness import reduce_zone
from mapreduce.waste_traffic_join import map_tagged_lines, reduce_joined


def run_all_mapreduce_jobs(data_dir: Path, out_file: Path) -> dict[str, object]:
    if not (data_dir / "traffic_readings.csv").exists():
        from generator.generate_accra_data import generate_all

        print(f"[info] Dataset not found in '{data_dir}' — generating deterministic Accra sample (seed=42)...")
        generate_all(data_dir, scale="sample", seed=42)
    t0 = time.perf_counter()

    # Job 1: Traffic Hotspots (with In-Mapper Combining) + Top-10 Most Congested Intersections
    traffic_grouped: dict[str, list[tuple[float, int, float, int]]] = defaultdict(list)
    with (data_dir / "traffic_readings.csv").open(encoding="utf-8") as f:
        for k, v in traffic_map(f, in_mapper_combining=True):
            traffic_grouped[k].append(v)
    traffic_results = [traffic_reduce(k, vs) for k, vs in traffic_grouped.items()]
    top10_hotspots = sorted(traffic_results, key=lambda r: float(r["avg_vehicles"]), reverse=True)[:10]

    # Job 2: Neighbourhood Energy Pattern & Variance-Spike Fault Mining
    energy_grouped: dict[str, list[tuple[float, float, float, int]]] = defaultdict(list)
    with (data_dir / "energy_readings.csv").open(encoding="utf-8") as f:
        for k, v in energy_map(f, in_mapper_combining=True):
            energy_grouped[k].append(v)
    energy_results = [energy_reduce(k, vs) for k, vs in energy_grouped.items()]
    flagged_energy = sorted(
        [e for e in energy_results if e["anomaly_flag"]],
        key=lambda r: float(r["variance_kwh"]),
        reverse=True,
    )

    # Job 3: Waste Bin Latest-State & Zone Dispatch Readiness
    waste_grouped: dict[str, list[tuple[str, str, float]]] = defaultdict(list)
    with (data_dir / "waste_bin_readings.csv").open(encoding="utf-8") as f:
        for z, v in waste_map(f):
            waste_grouped[z].append(v)
    waste_results = sorted(
        [reduce_zone(z, vs) for z, vs in waste_grouped.items()],
        key=lambda r: float(r["pct_over_threshold"]),
        reverse=True,
    )

    # Job 4 (Original Cross-Domain): Traffic-Aware Waste Dispatch Join
    join_grouped: dict[str, list[tuple[str, float, float]]] = defaultdict(list)
    for fname in ("traffic_readings.csv", "waste_bin_readings.csv"):
        with (data_dir / fname).open(encoding="utf-8") as f:
            for k, v in map_tagged_lines(f):
                join_grouped[k].append(v)
    join_results = [
        res for k, vs in join_grouped.items() if (res := reduce_joined(k, vs)) is not None
    ]
    best_windows_by_zone: dict[str, dict[str, object]] = {}
    for row in sorted(join_results, key=lambda r: float(r["dispatch_efficiency_score"]), reverse=True):
        z = str(row["zone_id"])
        if z not in best_windows_by_zone:
            best_windows_by_zone[z] = row

    elapsed = round(time.perf_counter() - t0, 3)
    payload: dict[str, object] = {
        "runtime_sec": elapsed,
        "job1_traffic_profiles_count": len(traffic_results),
        "job1_top10_congested_intersections": top10_hotspots,
        "job2_energy_profiles_count": len(energy_results),
        "job2_flagged_anomaly_hours": len(flagged_energy),
        "job2_top_anomalies": flagged_energy[:10],
        "job3_waste_zone_readiness": waste_results,
        "job4_best_dispatch_window_per_zone": list(best_windows_by_zone.values()),
        "run_source": "local",
        "run_at": dt.datetime.now(dt.UTC).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "run_input": f"Generated sample data in {data_dir.name}",
    }

    out_file.parent.mkdir(parents=True, exist_ok=True)
    out_file.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    return payload


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--data-dir", type=Path, default=Path("data/sample"))
    parser.add_argument("--out-file", type=Path, default=Path("../docs/figures/smartcity_mapreduce_outputs.json"))
    args = parser.parse_args()
    res = run_all_mapreduce_jobs(args.data_dir, args.out_file)
    print(
        f"Completed all 4 MapReduce jobs in {res['runtime_sec']}s: "
        f"{res['job1_traffic_profiles_count']} traffic profiles, "
        f"{res['job2_flagged_anomaly_hours']} energy anomalies, "
        f"{len(res['job3_waste_zone_readiness'])} waste zones."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
