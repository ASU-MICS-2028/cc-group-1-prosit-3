"""Turn the EMR job outputs into the JSON file the API serves at /api/v1/analytics/mapreduce.

Each Hadoop step writes tab-separated part files. This reads them, keeps the same summaries as
run_all_jobs.py (top 10 hotspots, flagged energy hours, zone readiness, best hour per zone) and
writes smartcity_mapreduce_outputs.json with run_source "emr".

    python3 analytics/mapreduce/emr_to_api.py --in-dir /tmp/emr-out --out-file out.json \
        --input "Live sensor readings from S3, 12 to 14 Dec"

--in-dir holds one folder per step (job1-traffic-hotspots, job2-energy-variance,
job3-waste-readiness, job4-waste-traffic-join), as `aws s3 cp --recursive` downloads them.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import sys
from pathlib import Path

JOBS = {
    "job1": "job1-traffic-hotspots",
    "job2": "job2-energy-variance",
    "job3": "job3-waste-readiness",
    "job4": "job4-waste-traffic-join",
}


def _rows(folder: Path, width: int) -> list[list[str]]:
    out: list[list[str]] = []
    for part in sorted(folder.glob("part-*")):
        for line in part.read_text(encoding="utf-8").splitlines():
            cols = line.rstrip("\n").split("\t")
            if len(cols) == width:
                out.append(cols)
    return out


def _bool(s: str) -> bool:
    return s.strip().lower() == "true"


def build(in_dir: Path, run_input: str, run_at: str | None = None) -> dict[str, object]:
    missing = [name for name in JOBS.values() if not any((in_dir / name).glob("part-*"))]
    if missing:
        raise SystemExit(f"No output for: {', '.join(missing)}")

    traffic = [
        {"intersection_id": c[0], "hour": int(c[1]), "avg_vehicles": float(c[2]), "max_vehicles": int(float(c[3])),
         "min_speed_kmh": float(c[4]), "readings": int(c[5])}
        for c in _rows(in_dir / JOBS["job1"], 6)
    ]
    energy = [
        {"neighbourhood_id": c[0], "hour": int(c[1]), "mean_kwh": float(c[2]), "variance_kwh": float(c[3]),
         "mean_voltage_v": float(c[4]), "anomaly_flag": _bool(c[5]), "readings": int(c[6])}
        for c in _rows(in_dir / JOBS["job2"], 7)
    ]
    waste = [
        {"zone_id": c[0], "total_bins": int(c[1]), "critical_bins_count": int(c[2]), "pct_over_threshold": float(c[3]),
         "avg_latest_fill_pct": float(c[4]), "priority_dispatch": _bool(c[5])}
        for c in _rows(in_dir / JOBS["job3"], 6)
    ]
    join = [
        {"zone_id": c[0], "hour": int(c[1]), "avg_fill_pct": float(c[2]), "avg_speed_kmh": float(c[3]),
         "dispatch_efficiency_score": float(c[4]), "recommended_window": _bool(c[5])}
        for c in _rows(in_dir / JOBS["job4"], 6)
    ]

    flagged = sorted([e for e in energy if e["anomaly_flag"]], key=lambda r: float(r["variance_kwh"]), reverse=True)
    best: dict[str, dict[str, object]] = {}
    for row in sorted(join, key=lambda r: float(r["dispatch_efficiency_score"]), reverse=True):
        best.setdefault(str(row["zone_id"]), row)

    return {
        "runtime_sec": 0,
        "job1_traffic_profiles_count": len(traffic),
        "job1_top10_congested_intersections": sorted(traffic, key=lambda r: float(r["avg_vehicles"]), reverse=True)[:10],
        "job2_energy_profiles_count": len(energy),
        "job2_flagged_anomaly_hours": len(flagged),
        "job2_top_anomalies": flagged[:10],
        "job3_waste_zone_readiness": sorted(waste, key=lambda r: float(r["pct_over_threshold"]), reverse=True),
        "job4_best_dispatch_window_per_zone": list(best.values()),
        "run_source": "emr",
        "run_at": run_at or dt.datetime.now(dt.UTC).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "run_input": run_input,
    }


def main() -> int:
    p = argparse.ArgumentParser()
    p.add_argument("--in-dir", type=Path, required=True)
    p.add_argument("--out-file", type=Path, required=True)
    p.add_argument("--input", default="Sensor readings")
    p.add_argument("--run-at", default=None)
    a = p.parse_args()
    payload = build(a.in_dir, a.input, a.run_at)
    a.out_file.parent.mkdir(parents=True, exist_ok=True)
    a.out_file.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    print(f"Wrote {a.out_file}: {payload['job1_traffic_profiles_count']} traffic profiles, "
          f"{payload['job2_flagged_anomaly_hours']} energy hours flagged, {len(payload['job3_waste_zone_readiness'])} zones")
    return 0


if __name__ == "__main__":
    sys.exit(main())
