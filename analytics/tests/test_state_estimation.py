"""Unit tests for Energy WLS, Traffic Kalman, and Waste Kalman State Estimators."""
from __future__ import annotations

import numpy as np

from state_estimation.energy_wls import run_wls_grid_estimation
from state_estimation.traffic_kalman import (
    run_traffic_kalman_filter,
    simulate_adaptive_signal_efficiency,
)
from state_estimation.waste_kalman import (
    compare_dispatch_efficiency,
    estimate_bin_state,
)


def test_energy_wls_detects_unmetered_load_on_makola_feeder() -> None:
    zones = ["EAST_LEGON", "MAKOLA", "OSU", "AIRPORT"]
    true_loads = np.array([12.0, 22.0, 14.0, 11.0])
    # Makola meter only reports 11 kW while true load (and voltage drop + substation) reflects 22 kW
    metered = np.array([11.8, 11.0, 13.9, 11.1])
    voltages = 230.0 - 0.85 * true_loads
    substation_total = float(np.sum(true_loads))

    res = run_wls_grid_estimation(zones, metered, voltages, substation_total)
    by_zone = {f.zone_id: f for f in res.feeders}
    assert by_zone["MAKOLA"].loss_or_fault_detected is True
    assert by_zone["EAST_LEGON"].loss_or_fault_detected is False
    assert res.estimated_loss_pct > 15.0


def test_traffic_kalman_beats_noisy_sensor_under_packet_dropouts() -> None:
    rng = np.random.default_rng(7)
    t = np.linspace(0, 4 * np.pi, 120)
    truth = 55.0 + 30.0 * np.sin(t)
    observations: list[float | None] = []
    for val in truth:
        if rng.random() < 0.20:  # 20% realistic packet dropout
            observations.append(None)
        else:
            observations.append(float(val + rng.normal(0.0, 8.0)))

    res = run_traffic_kalman_filter(observations, ground_truth=truth)
    assert res.rmse_kalman < res.rmse_raw
    assert res.rmse_improvement_pct > 25.0


def test_adaptive_signal_timing_reduces_delay() -> None:
    # Asymmetric rush hour: heavy North-South corridor vs light East-West
    ns = np.full(30, 32.0)
    ew = np.full(30, 8.0)
    eff = simulate_adaptive_signal_efficiency(ns, ew)
    assert eff["adaptive_avg_delay_sec"] < eff["fixed_avg_delay_sec"]
    assert eff["delay_reduction_pct"] > 20.0


def test_waste_kalman_eta_and_dispatch_distance_savings() -> None:
    readings = [40.0, 45.2, 49.1, 55.5, 59.8, 65.0, 70.4, 75.1]
    est = estimate_bin_state("BIN_MAKOLA_001", readings, dt_hours=1.0, threshold_pct=85.0)
    assert 72.0 <= est.estimated_fill_pct <= 78.0
    assert est.fill_velocity_pct_per_hr > 3.5
    assert est.hours_to_threshold < 4.0
    assert est.needs_dispatch is True

    bins = [
        {"bin_id": "B1", "lat": 5.5476, "lng": -0.2072, "fill_pct": 92.0},
        {"bin_id": "B2", "lat": 5.6358, "lng": -0.1614, "fill_pct": 25.0},
        {"bin_id": "B3", "lat": 5.6798, "lng": -0.1669, "fill_pct": 85.0},
        {"bin_id": "B4", "lat": 5.6698, "lng": -0.0166, "fill_pct": 18.0},
    ]
    comp = compare_dispatch_efficiency(bins, threshold_pct=75.0)
    assert comp["smart_dispatch_km"] < comp["fixed_route_km"]
    assert comp["distance_saved_pct"] > 30.0
