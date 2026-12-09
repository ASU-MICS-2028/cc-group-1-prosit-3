"""Validate synthetic Accra IoT data realism and generate presentation-ready PNG charts.

Checks:
  1. Traffic: Bimodal rush-hour peaks (07:00-09:00 & 17:00-20:00), negative speed-volume correlation,
     and realistic Circle/Makola key skew.
  2. Energy: Evening residential load peak (18:00-22:00), voltage sag correlation with load,
     and elevated variance in high-loss feeders (Makola, Madina).
  3. Waste: Commercial market-zone fill velocity > residential zone fill velocity, realistic 0-100% bounds.

Usage:
    python -m validation.validate_realism --data-dir data/sample --out-dir ../docs/figures
"""
from __future__ import annotations

import argparse
import csv
import json
import sys
from collections import defaultdict
from pathlib import Path

import matplotlib
import numpy as np

matplotlib.use("Agg")
import matplotlib.pyplot as plt


def validate_and_plot(data_dir: Path, out_dir: Path) -> dict[str, object]:
    if not (data_dir / "traffic_readings.csv").exists():
        from generator.generate_accra_data import generate_all

        print(f"[info] Dataset not found in '{data_dir}' — generating deterministic Accra sample (seed=42)...")
        generate_all(data_dir, scale="sample", seed=42)
    out_dir.mkdir(parents=True, exist_ok=True)
    report: dict[str, object] = {"checks": {}, "passed": True}

    # --- 1. Traffic Realism ---
    hourly_counts: dict[int, list[int]] = defaultdict(list)
    zone_counts: dict[str, int] = defaultdict(int)
    volumes: list[float] = []
    speeds: list[float] = []
    malformed = 0

    with (data_dir / "traffic_readings.csv").open(encoding="utf-8") as f:
        reader = csv.reader(f)
        next(reader, None)
        for row in reader:
            if len(row) != 5:
                malformed += 1
                continue
            _, zone_id, ts, veh_s, spd_s = row
            hour = int(ts[11:13])
            v = int(veh_s)
            s = float(spd_s)
            hourly_counts[hour].append(v)
            zone_counts[zone_id] += 1
            volumes.append(float(v))
            speeds.append(s)

    hours_sorted = list(range(24))
    hourly_avg = [float(np.mean(hourly_counts[h])) if hourly_counts[h] else 0.0 for h in hours_sorted]
    morning_peak = max(hourly_avg[7:10])
    evening_peak = max(hourly_avg[17:21])
    overnight_trough = float(np.mean(hourly_avg[1:5]))
    speed_vol_corr = float(np.corrcoef(volumes, speeds)[0, 1])

    traffic_checks = {
        "morning_peak_gt_2x_overnight": bool(morning_peak > 2.0 * overnight_trough),
        "evening_peak_gt_2x_overnight": bool(evening_peak > 2.0 * overnight_trough),
        "negative_speed_volume_correlation": bool(speed_vol_corr < -0.65),
        "circle_makola_skew_present": bool(zone_counts["CIRCLE"] > 2.5 * zone_counts["EAST_LEGON"]),
        "speed_volume_r": round(speed_vol_corr, 3),
        "malformed_records": malformed,
    }
    report["checks"]["traffic"] = traffic_checks

    # Plot 1: Traffic Realism (2-panel)
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12, 4.5), dpi=160)
    ax1.plot(hours_sorted, hourly_avg, marker="o", color="#1f4e79", linewidth=2.2)
    ax1.axvspan(7, 9, color="#d4a72c", alpha=0.22, label="Morning rush (07–09h)")
    ax1.axvspan(17, 20, color="#b03a2e", alpha=0.18, label="Evening rush (17–20h)")
    ax1.set_title("Accra Hourly Traffic Profile (Bimodal Rush Hours)", fontweight="bold")
    ax1.set_xlabel("Hour of Day (UTC/GMT)")
    ax1.set_ylabel("Mean Vehicle Count / Window")
    ax1.grid(alpha=0.25)
    ax1.legend(frameon=False)

    zones_sorted = sorted(zone_counts.items(), key=lambda x: x[1], reverse=True)
    ax2.bar([z[0] for z in zones_sorted], [z[1] for z in zones_sorted], color="#2e7d32")
    ax2.set_title("Traffic Sensor Volume Skew Across Accra Zones", fontweight="bold")
    ax2.set_ylabel("Total Readings")
    ax2.tick_params(axis="x", rotation=35)
    ax2.grid(axis="y", alpha=0.25)
    fig.tight_layout()
    fig.savefig(out_dir / "realism_traffic.png")
    plt.close(fig)

    # --- 2. Energy Realism ---
    res_hourly: dict[int, list[float]] = defaultdict(list)
    com_hourly: dict[int, list[float]] = defaultdict(list)
    zone_kwh: dict[str, list[float]] = defaultdict(list)
    kwh_all: list[float] = []
    volt_all: list[float] = []

    with (data_dir / "energy_readings.csv").open(encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            z = row["neighbourhood_id"]
            h = int(row["timestamp"][11:13])
            k = float(row["kwh"])
            v = float(row["voltage_v"])
            zone_kwh[z].append(k)
            kwh_all.append(k)
            volt_all.append(v)
            if z == "EAST_LEGON":
                res_hourly[h].append(k)
            elif z == "MAKOLA":
                com_hourly[h].append(k)

    res_curve = [float(np.mean(res_hourly[h])) if res_hourly[h] else 0.0 for h in hours_sorted]
    com_curve = [float(np.mean(com_hourly[h])) if com_hourly[h] else 0.0 for h in hours_sorted]
    volt_load_corr = float(np.corrcoef(kwh_all, volt_all)[0, 1])
    makola_var = float(np.var(zone_kwh["MAKOLA"]))
    east_legon_var = float(np.var(zone_kwh["EAST_LEGON"]))

    energy_checks = {
        "residential_evening_peak": bool(max(res_curve[18:23]) > max(res_curve[10:15])),
        "voltage_sags_with_load": bool(volt_load_corr < -0.50),
        "high_loss_feeder_higher_variance": bool(makola_var > 2.0 * east_legon_var),
        "voltage_load_r": round(volt_load_corr, 3),
        "makola_variance": round(makola_var, 2),
        "east_legon_variance": round(east_legon_var, 2),
    }
    report["checks"]["energy"] = energy_checks

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12, 4.5), dpi=160)
    ax1.plot(hours_sorted, res_curve, marker="o", label="East Legon (Residential)", color="#1565c0", linewidth=2)
    ax1.plot(hours_sorted, com_curve, marker="s", label="Makola (Commercial + Losses)", color="#b03a2e", linewidth=2)
    ax1.set_title("Accra Diurnal Energy Load Curves", fontweight="bold")
    ax1.set_xlabel("Hour of Day (UTC/GMT)")
    ax1.set_ylabel("Mean Smart-Meter Load (kWh)")
    ax1.grid(alpha=0.25)
    ax1.legend(frameon=False)

    z_vars = sorted(((z, float(np.var(vals))) for z, vals in zone_kwh.items()), key=lambda x: x[1], reverse=True)
    colors = ["#b03a2e" if z in ("MAKOLA", "MADINA", "CIRCLE") else "#1f4e79" for z, _ in z_vars]
    ax2.bar([z for z, _ in z_vars], [v for _, v in z_vars], color=colors)
    ax2.set_title("Feeder Load Variance (Red = High-Loss / Unmetered Anomalies)", fontweight="bold")
    ax2.set_ylabel("kWh Variance")
    ax2.tick_params(axis="x", rotation=35)
    ax2.grid(axis="y", alpha=0.25)
    fig.tight_layout()
    fig.savefig(out_dir / "realism_energy.png")
    plt.close(fig)

    # --- 3. Waste Realism ---
    zone_fills: dict[str, list[float]] = defaultdict(list)
    with (data_dir / "waste_bin_readings.csv").open(encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            zone_fills[row["zone_id"]].append(float(row["fill_pct"]))

    makola_high = float(np.mean(np.array(zone_fills["MAKOLA"]) >= 75.0))
    east_legon_high = float(np.mean(np.array(zone_fills["EAST_LEGON"]) >= 75.0))
    waste_checks = {
        "bounds_valid_0_100": bool(all(0.0 <= v <= 100.0 for vals in zone_fills.values() for v in vals)),
        "commercial_fills_faster_than_residential": bool(np.mean(zone_fills["MAKOLA"]) > np.mean(zone_fills["EAST_LEGON"])),
        "makola_pct_over_75": round(makola_high * 100.0, 1),
        "east_legon_pct_over_75": round(east_legon_high * 100.0, 1),
    }
    report["checks"]["waste"] = waste_checks

    fig, ax = plt.subplots(figsize=(9, 4.5), dpi=160)
    z_names = sorted(zone_fills.keys())
    ax.boxplot([zone_fills[z] for z in z_names], tick_labels=z_names, patch_artist=True)
    ax.axhline(80.0, color="#b03a2e", linestyle="--", linewidth=1.6, label="Dispatch Threshold (80%)")
    ax.set_title("Smart Waste Bin Fill-Level Distribution by Accra Zone", fontweight="bold")
    ax.set_ylabel("Fill Level (%)")
    ax.tick_params(axis="x", rotation=30)
    ax.grid(axis="y", alpha=0.25)
    ax.legend(frameon=False)
    fig.tight_layout()
    fig.savefig(out_dir / "realism_waste.png")
    plt.close(fig)

    all_bools = [
        v for domain in report["checks"].values() for v in domain.values() if isinstance(v, bool)
    ]
    report["passed"] = all(all_bools)
    (out_dir / "realism_report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    return report


def main() -> int:
    parser = argparse.ArgumentParser(description="Validate realism of synthetic SmartCity Accra data.")
    parser.add_argument("--data-dir", type=Path, default=Path("data/sample"))
    parser.add_argument("--out-dir", type=Path, default=Path("../docs/figures"))
    args = parser.parse_args()

    res = validate_and_plot(args.data_dir, args.out_dir)
    print(json.dumps(res, indent=2))
    return 0 if res["passed"] else 1


if __name__ == "__main__":
    sys.exit(main())
