"""ML Layer on MapReduce-Reduced Features: Traffic Congestion Forecast vs. Naive Baseline.

Trains a free, local scikit-learn HistGradientBoostingRegressor on MapReduce-aggregated
hourly features (zone, hour sin/cos, previous-hour lag) and compares honestly against a
naive persistence baseline (predicting next hour equals previous hour).

Usage:
    python -m state_estimation.ml_forecast --data-dir data/sample --out-dir ../docs/figures
"""
from __future__ import annotations

import argparse
import csv
import json
import math
import sys
from collections import defaultdict
from pathlib import Path

import matplotlib
import numpy as np
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.metrics import mean_absolute_error, root_mean_squared_error

matplotlib.use("Agg")
import matplotlib.pyplot as plt


def train_and_evaluate_traffic_ml(data_dir: Path, out_dir: Path) -> dict[str, object]:
    """Build hourly zone series from traffic CSV, train GBDT vs naive persistence baseline."""
    if not (data_dir / "traffic_readings.csv").exists():
        from generator.generate_accra_data import generate_all

        print(f"[info] Dataset not found in '{data_dir}' — generating deterministic Accra sample (seed=42)...")
        generate_all(data_dir, scale="sample", seed=42)
    # Aggregate to (zone_id, day_hour_index) -> mean vehicle count
    buckets: dict[tuple[str, str], list[int]] = defaultdict(list)
    with (data_dir / "traffic_readings.csv").open(encoding="utf-8") as f:
        reader = csv.reader(f)
        next(reader, None)
        for row in reader:
            if len(row) != 5:
                continue
            _, zone_id, ts, veh_s, _ = row
            buckets[(zone_id, ts[:13])].append(int(veh_s))

    zones = sorted({z for z, _ in buckets})
    zone_to_id = {z: i for i, z in enumerate(zones)}

    X_rows: list[list[float]] = []
    y_rows: list[float] = []
    naive_preds: list[float] = []
    time_keys: list[str] = []

    for z in zones:
        hours_for_z = sorted(h for zz, h in buckets if zz == z)
        series = [float(np.mean(buckets[(z, h)])) for h in hours_for_z]
        for idx in range(2, len(series)):
            h_of_day = int(hours_for_z[idx][11:13])
            X_rows.append(
                [
                    float(zone_to_id[z]),
                    math.sin(2.0 * math.pi * h_of_day / 24.0),
                    math.cos(2.0 * math.pi * h_of_day / 24.0),
                    series[idx - 1],
                    series[idx - 2],
                ]
            )
            y_rows.append(series[idx])
            naive_preds.append(series[idx - 1])
            time_keys.append(hours_for_z[idx])

    # Chronological 80/20 split (time-safe: no future leakage)
    order = np.argsort(time_keys)
    X = np.array(X_rows, dtype=float)[order]
    y = np.array(y_rows, dtype=float)[order]
    naive = np.array(naive_preds, dtype=float)[order]

    split = int(0.8 * len(y))
    X_train, X_test = X[:split], X[split:]
    y_train, y_test = y[:split], y[split:]
    naive_test = naive[split:]

    model = HistGradientBoostingRegressor(max_depth=5, learning_rate=0.08, max_iter=120, random_state=42)
    model.fit(X_train, y_train)
    ml_pred = model.predict(X_test)

    naive_mae = float(mean_absolute_error(y_test, naive_test))
    ml_mae = float(mean_absolute_error(y_test, ml_pred))
    naive_rmse = float(root_mean_squared_error(y_test, naive_test))
    ml_rmse = float(root_mean_squared_error(y_test, ml_pred))
    mae_improvement = (1.0 - ml_mae / max(naive_mae, 1e-6)) * 100.0

    out_dir.mkdir(parents=True, exist_ok=True)
    fig, ax = plt.subplots(figsize=(8.5, 4.4), dpi=160)
    x = np.arange(2)
    w = 0.34
    ax.bar(x - w / 2, [naive_mae, naive_rmse], width=w, color="#b03a2e", label="Naive Persistence Baseline")
    ax.bar(x + w / 2, [ml_mae, ml_rmse], width=w, color="#2e7d32", label="HistGradientBoosting (MapReduce Features)")
    ax.set_xticks(x)
    ax.set_xticklabels(["MAE (vehicles)", "RMSE (vehicles)"])
    ax.set_ylabel("Forecast Error (Lower is Better)")
    ax.set_title(f"Hourly Traffic Forecast: ML vs. Naive Baseline (-{mae_improvement:.1f}% MAE)", fontweight="bold")
    ax.legend(frameon=False)
    ax.grid(axis="y", alpha=0.25)
    fig.tight_layout()
    fig.savefig(out_dir / "ml_traffic_forecast_vs_baseline.png")
    plt.close(fig)

    metrics = {
        "train_samples": len(y_train),
        "test_samples": len(y_test),
        "naive_mae": round(naive_mae, 3),
        "ml_mae": round(ml_mae, 3),
        "naive_rmse": round(naive_rmse, 3),
        "ml_rmse": round(ml_rmse, 3),
        "mae_improvement_pct": round(mae_improvement, 2),
        "beats_baseline": bool(ml_mae < naive_mae and ml_rmse < naive_rmse),
    }
    (out_dir / "ml_forecast_metrics.json").write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    return metrics


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--data-dir", type=Path, default=Path("data/sample"))
    parser.add_argument("--out-dir", type=Path, default=Path("../docs/figures"))
    args = parser.parse_args()
    print(json.dumps(train_and_evaluate_traffic_ml(args.data_dir, args.out_dir), indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
