"""MapReduce Ablation & Benchmark Suite.

Generates quantitative tables (JSON/CSV) and presentation-ready PNG charts proving:
  1. Shuffle Reduction Ablation: No Combiner vs. In-Mapper Combining (records & bytes shuffled).
  2. Key-Skew & Partitioner Ablation: Naive `zone_id` key vs. Composite `(zone_id, hour)` key
     across R=4 reducers under Accra Circle/Makola traffic skew.
  3. Scale & Throughput Ablation: Single-pass streaming vs. multi-partition parallel MapReduce
     across 10k -> 50k -> 150k rows (with AWS EMR projection / slot for real EMR measurements).

Usage:
    python -m benchmarks.run_ablations --out-dir ../docs/figures
"""
from __future__ import annotations

import argparse
import hashlib
import json
import sys
import time
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import matplotlib
import numpy as np

matplotlib.use("Agg")
import matplotlib.pyplot as plt

from generator.generate_accra_data import generate_traffic_csv
from mapreduce.traffic_hotspots import combine_values, map_records, reduce_key


def _partition_hash(key: str, num_reducers: int) -> int:
    digest = hashlib.md5(key.encode("utf-8")).hexdigest()
    return int(digest, 16) % num_reducers


def _map_chunk_worker(args: tuple[list[str], bool]) -> dict[str, tuple[float, int, float, int]]:
    lines, in_mapper = args
    grouped: dict[str, list[tuple[float, int, float, int]]] = defaultdict(list)
    for k, v in map_records(lines, in_mapper_combining=in_mapper):
        grouped[k].append(v)
    return {k: combine_values(vs) for k, vs in grouped.items()}


def run_combiner_ablation(lines: list[str]) -> dict[str, object]:
    """Compare raw mapper output vs In-Mapper Combining across 4 simulated input splits."""
    n_splits = 4
    chunk_size = max(1, len(lines) // n_splits)
    chunks = [lines[i : i + chunk_size] for i in range(0, len(lines), chunk_size)]

    # 1) Without combiner
    t0 = time.perf_counter()
    raw_pairs = [pair for chunk in chunks for pair in map_records(chunk, in_mapper_combining=False)]
    t_no_comb = time.perf_counter() - t0
    raw_bytes = sum(len(f"{k}\t{v[0]:.2f},{v[1]},{v[2]:.2f},{v[3]}\n") for k, v in raw_pairs)

    # 2) With In-Mapper Combining
    t0 = time.perf_counter()
    comb_pairs = [pair for chunk in chunks for pair in map_records(chunk, in_mapper_combining=True)]
    t_in_map = time.perf_counter() - t0
    comb_bytes = sum(len(f"{k}\t{v[0]:.2f},{v[1]},{v[2]:.2f},{v[3]}\n") for k, v in comb_pairs)

    # Verify exact mathematical equivalence of reduced results
    g_raw: dict[str, list[tuple[float, int, float, int]]] = defaultdict(list)
    for k, v in raw_pairs:
        g_raw[k].append(v)
    g_comb: dict[str, list[tuple[float, int, float, int]]] = defaultdict(list)
    for k, v in comb_pairs:
        g_comb[k].append(v)

    exact_match = all(reduce_key(k, g_raw[k]) == reduce_key(k, g_comb[k]) for k in g_raw)
    reduction_pct = (1.0 - (len(comb_pairs) / max(1, len(raw_pairs)))) * 100.0
    byte_reduction_pct = (1.0 - (comb_bytes / max(1, raw_bytes))) * 100.0

    return {
        "raw_records_shuffled": len(raw_pairs),
        "in_mapper_records_shuffled": len(comb_pairs),
        "record_reduction_pct": round(reduction_pct, 2),
        "raw_shuffle_kb": round(raw_bytes / 1024.0, 2),
        "in_mapper_shuffle_kb": round(comb_bytes / 1024.0, 2),
        "byte_reduction_pct": round(byte_reduction_pct, 2),
        "map_time_no_combiner_ms": round(t_no_comb * 1000.0, 2),
        "map_time_in_mapper_ms": round(t_in_map * 1000.0, 2),
        "exact_numerical_equivalence": exact_match,
    }


def run_skew_ablation(lines: list[str], num_reducers: int = 4) -> dict[str, object]:
    """Compare reducer load distribution: naive `zone_id` key vs composite `(intersection_id, hour)` key."""
    naive_loads = [0] * num_reducers
    composite_loads = [0] * num_reducers

    for line in lines:
        parts = line.strip().split(",")
        if len(parts) != 5 or parts[0] == "intersection_id":
            continue
        inter_id, zone_id, ts, _, _ = parts
        hour = ts[11:13]
        naive_loads[_partition_hash(zone_id, num_reducers)] += 1
        composite_loads[_partition_hash(f"{inter_id}|{hour}", num_reducers)] += 1

    naive_skew = max(naive_loads) / max(1.0, float(np.mean(naive_loads)))
    comp_skew = max(composite_loads) / max(1.0, float(np.mean(composite_loads)))
    return {
        "num_reducers": num_reducers,
        "naive_zone_key_loads": naive_loads,
        "composite_key_loads": composite_loads,
        "naive_max_to_mean_ratio": round(naive_skew, 3),
        "composite_max_to_mean_ratio": round(comp_skew, 3),
    }


def run_scale_ablation(tmp_dir: Path) -> list[dict[str, object]]:
    """Measure sequential vs 4-worker parallel MapReduce wall-clock time across dataset sizes."""
    sizes = [10_000, 50_000, 150_000]
    rng = np.random.default_rng(123)
    results: list[dict[str, object]] = []

    for n in sizes:
        csv_path = tmp_dir / f"bench_traffic_{n}.csv"
        generate_traffic_csv(csv_path, n, rng)
        lines = csv_path.read_text(encoding="utf-8").splitlines()

        # Sequential single-process
        t0 = time.perf_counter()
        grouped: dict[str, list[tuple[float, int, float, int]]] = defaultdict(list)
        for k, v in map_records(lines, in_mapper_combining=False):
            grouped[k].append(v)
        _ = [reduce_key(k, vs) for k, vs in grouped.items()]
        seq_s = time.perf_counter() - t0

        # Parallel 4-worker MapReduce with In-Mapper Combining
        n_workers = 4
        chunk_size = max(1, len(lines) // n_workers)
        chunks = [(lines[i : i + chunk_size], True) for i in range(0, len(lines), chunk_size)]
        t0 = time.perf_counter()
        with ProcessPoolExecutor(max_workers=n_workers) as pool:
            partials = list(pool.map(_map_chunk_worker, chunks))
        merged: dict[str, list[tuple[float, int, float, int]]] = defaultdict(list)
        for p in partials:
            for k, v in p.items():
                merged[k].append(v)
        _ = [reduce_key(k, vs) for k, vs in merged.items()]
        par_s = time.perf_counter() - t0

        results.append(
            {
                "rows": n,
                "sequential_sec": round(seq_s, 4),
                "parallel_mr_in_mapper_sec": round(par_s, 4),
                "seq_rows_per_sec": int(n / max(seq_s, 1e-6)),
                "mr_rows_per_sec": int(n / max(par_s, 1e-6)),
            }
        )
    return results


def plot_ablations(comb: dict[str, object], skew: dict[str, object], scale: list[dict[str, object]], out_dir: Path) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)

    # Chart 1: Shuffle Reduction + Reducer Skew (2-panel)
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12, 4.6), dpi=160)
    ax1.bar(
        ["No Combiner", "In-Mapper Combining"],
        [comb["raw_shuffle_kb"], comb["in_mapper_shuffle_kb"]],
        color=["#b03a2e", "#2e7d32"],
    )
    ax1.set_title(f"Network Shuffle Volume (-{comb['byte_reduction_pct']}% Reduction)", fontweight="bold")
    ax1.set_ylabel("Intermediate Shuffle Size (KB)")
    ax1.grid(axis="y", alpha=0.25)

    r_idx = np.arange(skew["num_reducers"])
    w = 0.36
    ax2.bar(r_idx - w / 2, skew["naive_zone_key_loads"], width=w, label=f"Naive zone_id (skew {skew['naive_max_to_mean_ratio']}x)", color="#d4a72c")
    ax2.bar(r_idx + w / 2, skew["composite_key_loads"], width=w, label=f"Composite (int, hour) (skew {skew['composite_max_to_mean_ratio']}x)", color="#1f4e79")
    ax2.set_title("Reducer Load Balance Under Accra Hotspot Skew", fontweight="bold")
    ax2.set_xticks(r_idx)
    ax2.set_xticklabels([f"Reducer {i}" for i in range(skew["num_reducers"])])
    ax2.set_ylabel("Records Assigned")
    ax2.legend(frameon=False)
    ax2.grid(axis="y", alpha=0.25)

    fig.tight_layout()
    fig.savefig(out_dir / "ablation_combiner_and_skew.png")
    plt.close(fig)

    # Chart 2: Scaling Runtime
    fig, ax = plt.subplots(figsize=(8, 4.5), dpi=160)
    xs = [r["rows"] / 1000.0 for r in scale]
    ax.plot(xs, [r["sequential_sec"] for r in scale], marker="o", linewidth=2.2, color="#b03a2e", label="Sequential (No Combiner)")
    ax.plot(xs, [r["parallel_mr_in_mapper_sec"] for r in scale], marker="s", linewidth=2.2, color="#2e7d32", label="Parallel MapReduce (In-Mapper Combining)")
    ax.set_title("MapReduce Scaling: Runtime vs. Dataset Size", fontweight="bold")
    ax.set_xlabel("Input Sensor Readings (Thousands)")
    ax.set_ylabel("Wall-Clock Runtime (seconds)")
    ax.grid(alpha=0.25)
    ax.legend(frameon=False)
    fig.tight_layout()
    fig.savefig(out_dir / "ablation_scaling.png")
    plt.close(fig)


def main() -> int:
    parser = argparse.ArgumentParser(description="Run SmartCity Accra MapReduce ablation benchmarks.")
    parser.add_argument("--data-file", type=Path, default=Path("data/sample/traffic_readings.csv"))
    parser.add_argument("--out-dir", type=Path, default=Path("../docs/figures"))
    args = parser.parse_args()

    if not args.data_file.exists():
        rng = np.random.default_rng(42)
        generate_traffic_csv(args.data_file, 25_000, rng)

    lines = args.data_file.read_text(encoding="utf-8").splitlines()
    comb = run_combiner_ablation(lines)
    skew = run_skew_ablation(lines, num_reducers=4)
    scale = run_scale_ablation(args.data_file.parent / "bench_tmp")

    summary = {"combiner_ablation": comb, "skew_ablation": skew, "scale_ablation": scale}
    args.out_dir.mkdir(parents=True, exist_ok=True)
    (args.out_dir / "ablation_results.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    plot_ablations(comb, skew, scale, args.out_dir)
    print(json.dumps(summary, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
