"""Smart Waste Bin Kalman State Estimator & Traffic-Aware Dispatch Efficiency Model.

Tracks [fill_pct, fill_velocity_pct_per_hr] per smart bin to predict hours until 85% full,
and compares Fixed Daily Collection vs. Smart Bin + Traffic-Aware Priority Dispatch.
"""
from __future__ import annotations

import math
from dataclasses import dataclass

import numpy as np


@dataclass(frozen=True)
class BinStateEstimate:
    bin_id: str
    estimated_fill_pct: float
    fill_velocity_pct_per_hr: float
    hours_to_threshold: float
    needs_dispatch: bool


def estimate_bin_state(
    bin_id: str,
    fill_readings: list[float],
    dt_hours: float = 1.0,
    threshold_pct: float = 85.0,
) -> BinStateEstimate:
    """Run 2-state Kalman Filter [fill_pct, velocity] on ultrasonic fill readings."""
    if not fill_readings:
        raise ValueError("fill_readings must not be empty")

    F = np.array([[1.0, dt_hours], [0.0, 1.0]])
    H = np.array([[1.0, 0.0]])
    Q = np.array([[0.8, 0.0], [0.0, 0.15]])
    R = np.array([[6.25]])  # ultrasonic sensor jitter std ~2.5%

    x = np.array([[float(fill_readings[0])], [2.5]])
    P = np.eye(2) * 10.0

    for z in fill_readings[1:]:
        x = F @ x
        P = F @ P @ F.T + Q
        y = np.array([[float(z)]]) - (H @ x)
        S = H @ P @ H.T + R
        K = P @ H.T @ np.linalg.inv(S)
        x = x + (K @ y)
        P = (np.eye(2) - K @ H) @ P

    est_fill = float(np.clip(x[0, 0], 0.0, 100.0))
    vel = max(0.1, float(x[1, 0]))
    remaining = max(0.0, threshold_pct - est_fill)
    hours_left = remaining / vel
    return BinStateEstimate(
        bin_id=bin_id,
        estimated_fill_pct=round(est_fill, 2),
        fill_velocity_pct_per_hr=round(vel, 2),
        hours_to_threshold=round(hours_left, 2),
        needs_dispatch=(est_fill >= 80.0 or hours_left <= 4.0),
    )


def _haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0
    dlat = math.radians(lat2 - lat1)
    dlng = math.radians(lng2 - lng1)
    a = math.sin(dlat / 2) ** 2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlng / 2) ** 2
    return 2.0 * r * math.asin(math.sqrt(a))


def compare_dispatch_efficiency(
    bins: list[dict[str, float | str]],
    depot_lat: float = 5.5698,
    depot_lng: float = -0.2165,
    threshold_pct: float = 75.0,
) -> dict[str, float]:
    """Compare Fixed Route (visits every bin) vs. Smart Priority Dispatch (visits only >= threshold bins)."""

    def greedy_route_km(targets: list[dict[str, float | str]]) -> float:
        remaining = list(targets)
        cur_lat, cur_lng = depot_lat, depot_lng
        total_km = 0.0
        while remaining:
            nxt = min(remaining, key=lambda b: _haversine_km(cur_lat, cur_lng, float(b["lat"]), float(b["lng"])))
            total_km += _haversine_km(cur_lat, cur_lng, float(nxt["lat"]), float(nxt["lng"]))
            cur_lat, cur_lng = float(nxt["lat"]), float(nxt["lng"])
            remaining.remove(nxt)
        total_km += _haversine_km(cur_lat, cur_lng, depot_lat, depot_lng)
        return total_km

    fixed_km = greedy_route_km(bins)
    priority_bins = [b for b in bins if float(b["fill_pct"]) >= threshold_pct]
    smart_km = greedy_route_km(priority_bins) if priority_bins else 0.0
    km_saved_pct = (1.0 - smart_km / max(fixed_km, 1e-6)) * 100.0
    return {
        "total_bins": float(len(bins)),
        "dispatched_bins": float(len(priority_bins)),
        "fixed_route_km": round(fixed_km, 2),
        "smart_dispatch_km": round(smart_km, 2),
        "distance_saved_pct": round(km_saved_pct, 2),
    }
