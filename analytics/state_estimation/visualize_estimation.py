"""Generate presentation-ready PNG charts for Energy WLS & Traffic/Waste Kalman State Estimation."""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import matplotlib
import numpy as np

matplotlib.use("Agg")
import matplotlib.pyplot as plt

from state_estimation.energy_wls import run_wls_grid_estimation
from state_estimation.traffic_kalman import (
    run_traffic_kalman_filter,
    simulate_adaptive_signal_efficiency,
)
from state_estimation.waste_kalman import compare_dispatch_efficiency


def generate_estimation_figures(out_dir: Path) -> dict[str, object]:
    out_dir.mkdir(parents=True, exist_ok=True)

    # 1. Energy WLS Grid State Estimation
    zones = ["CIRCLE", "MAKOLA", "EAST_LEGON", "OSU", "MADINA", "SPINTEX", "AIRPORT", "TEMA"]
    true_kw = np.array([18.0, 24.0, 12.0, 14.5, 21.0, 19.0, 13.5, 22.0])
    # Inject unmetered losses in Makola (45%) and Madina (40%)
    metered_kw = np.array([15.2, 13.2, 11.8, 13.9, 12.6, 17.8, 13.3, 20.5])
    rng = np.random.default_rng(42)
    voltages = 230.0 - 0.85 * true_kw + rng.normal(0.0, 0.8, size=len(zones))
    wls_res = run_wls_grid_estimation(zones, metered_kw, voltages, float(np.sum(true_kw)))

    fig, ax = plt.subplots(figsize=(10.5, 4.6), dpi=160)
    x = np.arange(len(zones))
    w = 0.28
    ax.bar(x - w, true_kw, width=w, label="True Feeder Load (kW)", color="#546e7a")
    ax.bar(x, metered_kw, width=w, label="Smart Meter Reported (kW)", color="#d4a72c")
    ax.bar(x + w, [f.estimated_kw for f in wls_res.feeders], width=w, label="WLS State Estimate (kW)", color="#1f4e79")
    for i, f in enumerate(wls_res.feeders):
        if f.loss_or_fault_detected:
            ax.annotate("FAULT/LOSS", (i + w, f.estimated_kw + 0.6), ha="center", fontsize=8, color="#b03a2e", fontweight="bold")
    ax.set_xticks(x)
    ax.set_xticklabels(zones, rotation=25)
    ax.set_ylabel("Power Load (kW)")
    ax.set_title(f"Accra Grid WLS State Estimation (Detected Grid Loss: {wls_res.estimated_loss_pct}%)", fontweight="bold")
    ax.legend(frameon=False)
    ax.grid(axis="y", alpha=0.25)
    fig.tight_layout()
    fig.savefig(out_dir / "state_estimation_energy_wls.png")
    plt.close(fig)

    # 2. Traffic Kalman Filter under 20% Packet Dropouts + Adaptive Signal Efficiency
    t = np.linspace(0, 4 * np.pi, 100)
    truth = 55.0 + 30.0 * np.sin(t)
    obs: list[float | None] = [
        None if rng.random() < 0.20 else float(val + rng.normal(0.0, 8.0)) for val in truth
    ]
    kf = run_traffic_kalman_filter(obs, ground_truth=truth)
    sig_eff = simulate_adaptive_signal_efficiency(np.full(40, 34.0), np.full(40, 9.0))

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12, 4.6), dpi=160)
    ax1.plot(truth, label="True Vehicle Count", color="#2e7d32", linewidth=2)
    valid_t = [i for i, v in enumerate(obs) if v is not None]
    valid_v = [obs[i] for i in valid_t]
    ax1.scatter(valid_t, valid_v, s=14, alpha=0.55, color="#d4a72c", label="Noisy Sensor (20% Dropouts)")
    ax1.plot(kf.estimated_counts, label=f"Kalman Estimate (-{kf.rmse_improvement_pct}% RMSE)", color="#1f4e79", linewidth=2.2)
    ax1.set_title("Traffic State Estimation Under Sensor Noise & Dropouts", fontweight="bold")
    ax1.set_xlabel("Time Step (30s Intervals)")
    ax1.set_ylabel("Vehicle Count")
    ax1.legend(frameon=False, fontsize=8.5)
    ax1.grid(alpha=0.25)

    ax2.bar(
        ["Fixed 50/50 Signal", "State-Estimated Adaptive"],
        [sig_eff["fixed_avg_delay_sec"], sig_eff["adaptive_avg_delay_sec"]],
        color=["#b03a2e", "#2e7d32"],
    )
    ax2.set_title(f"Adaptive Signal Timing (-{sig_eff['delay_reduction_pct']}% Delay)", fontweight="bold")
    ax2.set_ylabel("Mean Intersection Delay (seconds)")
    ax2.grid(axis="y", alpha=0.25)
    fig.tight_layout()
    fig.savefig(out_dir / "state_estimation_traffic_kalman.png")
    plt.close(fig)

    # 3. Waste Smart Dispatch Efficiency
    sample_bins = [
        {"bin_id": f"B{i}", "lat": 5.55 + 0.015 * (i % 5), "lng": -0.22 + 0.02 * (i // 5), "fill_pct": float(f)}
        for i, f in enumerate([92, 24, 86, 35, 81, 19, 44, 88, 28, 31, 79, 22])
    ]
    waste_eff = compare_dispatch_efficiency(sample_bins, threshold_pct=75.0)

    metrics = {
        "energy_wls_loss_pct": wls_res.estimated_loss_pct,
        "energy_flagged_zones": [f.zone_id for f in wls_res.feeders if f.loss_or_fault_detected],
        "traffic_kalman_rmse_raw": kf.rmse_raw,
        "traffic_kalman_rmse_est": kf.rmse_kalman,
        "traffic_rmse_improvement_pct": kf.rmse_improvement_pct,
        "adaptive_signal_efficiency": sig_eff,
        "waste_dispatch_efficiency": waste_eff,
    }
    (out_dir / "state_estimation_metrics.json").write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    return metrics


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--out-dir", type=Path, default=Path("../docs/figures"))
    args = parser.parse_args()
    print(json.dumps(generate_estimation_figures(args.out_dir), indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
