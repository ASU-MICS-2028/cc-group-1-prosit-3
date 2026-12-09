"""Synthetic Accra IoT dataset generator for Traffic, Smart Waste Bins, and Smart Energy Meters.

Usage:
    python -m generator.generate_accra_data --scale sample --out data/sample
    python -m generator.generate_accra_data --scale large  --out data/raw
"""
from __future__ import annotations

import argparse
import datetime as dt
import math
import sys
from pathlib import Path

import numpy as np

from generator.accra_config import (
    ACCRA_ZONES,
    FREE_FLOW_SPEED_KMH,
    JAM_VEHICLE_COUNT,
    NOMINAL_VOLTAGE_V,
    SCALE_PRESETS,
    SUBSCRIBER_TIERS,
)

START_EPOCH = dt.datetime(2026, 11, 1, 0, 0, 0, tzinfo=dt.timezone.utc)


def _traffic_hour_multiplier(hour: np.ndarray, is_weekend: np.ndarray) -> np.ndarray:
    """Bimodal Accra rush-hour profile: 07:00-09:00 morning peak & 17:00-20:00 evening peak."""
    morning = 0.85 * np.exp(-0.5 * ((hour - 8.0) / 1.4) ** 2)
    evening = 0.95 * np.exp(-0.5 * ((hour - 18.0) / 1.7) ** 2)
    midday = 0.45 * np.exp(-0.5 * ((hour - 13.0) / 2.8) ** 2)
    base = 0.18 + morning + evening + midday
    # Weekends have softer morning rush but active afternoon/evening commercial traffic
    weekend_adj = np.where(is_weekend, 0.72, 1.0)
    return base * weekend_adj


def _energy_hour_multiplier(hour: np.ndarray, is_commercial: np.ndarray) -> np.ndarray:
    """Residential evening peak (18:00-22:00) vs commercial daytime peak (09:00-16:00)."""
    res_curve = 0.40 + 0.30 * np.exp(-0.5 * ((hour - 7.0) / 1.8) ** 2) + 0.95 * np.exp(-0.5 * ((hour - 20.0) / 2.2) ** 2)
    com_curve = 0.35 + 0.90 * np.exp(-0.5 * ((hour - 13.0) / 3.2) ** 2) + 0.30 * np.exp(-0.5 * ((hour - 19.5) / 1.8) ** 2)
    return np.where(is_commercial, com_curve, res_curve)


def generate_traffic_csv(out_path: Path, n_rows: int, rng: np.random.Generator, days: int = 14) -> int:
    """Generate realistic Accra traffic sensor readings with Greenshields speed-density relation."""
    weights = np.array([z.traffic_weight for z in ACCRA_ZONES], dtype=float)
    probs = weights / weights.sum()

    zone_idx = rng.choice(len(ACCRA_ZONES), size=n_rows, p=probs)
    offsets_sec = rng.integers(0, days * 86_400, size=n_rows)
    hours = (offsets_sec // 3600) % 24
    day_of_week = (offsets_sec // 86_400) % 7
    is_weekend = day_of_week >= 5

    zone_weights = weights[zone_idx]
    mult = _traffic_hour_multiplier(hours.astype(float), is_weekend)
    # Expected vehicle count per 30-second window scaled by zone intensity
    mean_vehicles = np.clip(18.0 * (zone_weights / 1.8) * mult, 3.0, JAM_VEHICLE_COUNT)
    vehicle_count = np.clip(rng.poisson(mean_vehicles), 1, int(JAM_VEHICLE_COUNT))

    # Greenshields fundamental diagram: v = v_free * (1 - k / k_jam) + noise
    density_ratio = np.clip(vehicle_count / JAM_VEHICLE_COUNT, 0.02, 0.95)
    speed_kmh = np.clip(
        FREE_FLOW_SPEED_KMH * (1.0 - 0.85 * density_ratio) + rng.normal(0.0, 3.2, size=n_rows),
        5.0,
        FREE_FLOW_SPEED_KMH,
    )

    intersection_sub = rng.integers(1, 6, size=n_rows)
    malformed_mask = rng.random(n_rows) < 0.005  # 0.5% realistic corrupt sensor packets

    out_path.parent.mkdir(parents=True, exist_ok=True)
    with out_path.open("w", encoding="utf-8") as f:
        f.write("intersection_id,zone_id,timestamp,vehicle_count,avg_speed_kmh\n")
        for i in range(n_rows):
            if malformed_mask[i]:
                f.write("CORRUPT_PACKET,UNKNOWN\n")
                continue
            z = ACCRA_ZONES[zone_idx[i]]
            ts = (START_EPOCH + dt.timedelta(seconds=int(offsets_sec[i]))).strftime("%Y-%m-%dT%H:%M:%SZ")
            inter_id = f"{z.zone_id}_INT_{intersection_sub[i]:02d}"
            f.write(f"{inter_id},{z.zone_id},{ts},{int(vehicle_count[i])},{speed_kmh[i]:.2f}\n")
    return n_rows


def generate_waste_csv(out_path: Path, n_rows: int, rng: np.random.Generator, days: int = 14) -> int:
    """Generate realistic Accra smart-bin ultrasonic fill-level telemetry across 80 smart bins."""
    bins_per_zone = 10
    total_bins = len(ACCRA_ZONES) * bins_per_zone
    readings_per_bin = max(10, n_rows // total_bins)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    written = 0
    with out_path.open("w", encoding="utf-8") as f:
        f.write("bin_id,zone_id,lat,lng,subscriber_tier,timestamp,fill_pct,battery_pct\n")
        for z in ACCRA_ZONES:
            for b in range(1, bins_per_zone + 1):
                bin_id = f"BIN_{z.zone_id}_{b:03d}"
                lat = z.lat + float(rng.normal(0.0, 0.0045))
                lng = z.lng + float(rng.normal(0.0, 0.0045))
                tier_probs = (0.15, 0.35, 0.50) if z.zone_type in ("commercial", "interchange") else (0.20, 0.65, 0.15)
                tier = str(rng.choice(SUBSCRIBER_TIERS, p=tier_probs))

                fill = float(rng.uniform(10.0, 45.0))
                battery = float(rng.uniform(72.0, 99.0))
                step_hours = (days * 24.0) / readings_per_bin

                for step in range(readings_per_bin):
                    t_hours = step * step_hours
                    ts = (START_EPOCH + dt.timedelta(hours=t_hours)).strftime("%Y-%m-%dT%H:%M:%SZ")
                    day_of_week = int(t_hours // 24) % 7
                    # Makola & Circle surge on market days (Tue=1, Thu=3, Sat=5)
                    market_boost = 1.45 if (z.zone_id in ("MAKOLA", "CIRCLE") and day_of_week in (1, 3, 5)) else 1.0
                    # Daytime fill is higher than overnight
                    hour = t_hours % 24.0
                    diurnal = 0.4 + 0.9 * max(0.0, math.sin((hour - 6.0) * math.pi / 16.0))
                    fill += z.base_waste_fill_rate * market_boost * diurnal * step_hours * float(rng.uniform(0.75, 1.25))

                    # Auto-collection reset when subscriber bin hits threshold (85-95%)
                    if fill >= rng.uniform(86.0, 96.0) and step < readings_per_bin - 2:
                        fill = float(rng.uniform(4.0, 12.0))

                    measured_fill = min(100.0, max(0.0, fill + float(rng.normal(0.0, 1.8))))
                    battery = max(15.0, battery - 0.015 * step_hours)
                    f.write(
                        f"{bin_id},{z.zone_id},{lat:.5f},{lng:.5f},{tier},{ts},"
                        f"{measured_fill:.2f},{battery:.1f}\n"
                    )
                    written += 1
    return written


def generate_energy_csv(out_path: Path, n_rows: int, rng: np.random.Generator, days: int = 14) -> int:
    """Generate realistic Accra smart-meter kWh and voltage telemetry with injected feeder losses."""
    zone_idx = rng.integers(0, len(ACCRA_ZONES), size=n_rows)
    offsets_sec = rng.integers(0, days * 86_400, size=n_rows)
    hours = (offsets_sec // 3600) % 24
    meter_sub = rng.integers(1, 26, size=n_rows)

    is_com = np.array([ACCRA_ZONES[i].zone_type in ("commercial", "industrial") for i in zone_idx])
    base_kwh = np.array([ACCRA_ZONES[i].base_kwh_per_meter for i in zone_idx])
    loss_ratio = np.array([ACCRA_ZONES[i].injected_loss_ratio for i in zone_idx])

    mult = _energy_hour_multiplier(hours.astype(float), is_com)
    # High-loss zones (Makola, Madina) exhibit irregular unmetered-load spikes
    anomaly_spike = np.where(
        (loss_ratio > 0.35) & (rng.random(n_rows) < 0.14),
        rng.uniform(1.8, 3.2, size=n_rows),
        1.0,
    )
    kwh = np.clip(base_kwh * mult * anomaly_spike + rng.normal(0.0, 0.35, size=n_rows), 0.2, 45.0)

    # Voltage sags proportionally to load and feeder loss
    voltage_v = np.clip(
        NOMINAL_VOLTAGE_V - (kwh * 0.85) - (loss_ratio * 18.0) + rng.normal(0.0, 1.6, size=n_rows),
        190.0,
        242.0,
    )

    out_path.parent.mkdir(parents=True, exist_ok=True)
    with out_path.open("w", encoding="utf-8") as f:
        f.write("meter_id,feeder_id,neighbourhood_id,timestamp,kwh,voltage_v\n")
        for i in range(n_rows):
            z = ACCRA_ZONES[zone_idx[i]]
            ts = (START_EPOCH + dt.timedelta(seconds=int(offsets_sec[i]))).strftime("%Y-%m-%dT%H:%M:%SZ")
            meter_id = f"MTR_{z.zone_id}_{meter_sub[i]:03d}"
            feeder_id = f"FDR_{z.zone_id}"
            f.write(f"{meter_id},{feeder_id},{z.zone_id},{ts},{kwh[i]:.3f},{voltage_v[i]:.2f}\n")
    return n_rows


def generate_all(out_dir: Path, scale: str = "sample", seed: int = 42) -> dict[str, int]:
    if scale not in SCALE_PRESETS:
        raise ValueError(f"Unknown scale '{scale}'. Choose from: {', '.join(SCALE_PRESETS)}")
    n_traffic, n_waste, n_energy = SCALE_PRESETS[scale]
    rng = np.random.default_rng(seed)

    counts = {
        "traffic": generate_traffic_csv(out_dir / "traffic_readings.csv", n_traffic, rng),
        "waste": generate_waste_csv(out_dir / "waste_bin_readings.csv", n_waste, rng),
        "energy": generate_energy_csv(out_dir / "energy_readings.csv", n_energy, rng),
    }
    return counts


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate realistic synthetic SmartCity Accra IoT datasets.")
    parser.add_argument("--scale", choices=list(SCALE_PRESETS.keys()), default="sample")
    parser.add_argument("--out", type=Path, default=Path("data/sample"))
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    counts = generate_all(args.out, scale=args.scale, seed=args.seed)
    total = sum(counts.values())
    print(f"Generated {total:,} records in '{args.out}': {counts}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
