"""Energy Grid Weighted Least Squares (WLS) State Estimation & Bad-Data / Loss Detection.

Models an Accra distribution substation feeding N neighbourhood buses.
State vector x = [bus_load_1, ..., bus_load_N] (kW).
Measurements z = [substation_total_power, meter_1, ..., meter_N, voltage_drop_1, ..., voltage_drop_N].
Solves: x_hat = (H^T W H)^(-1) H^T W z
Bad-data / unmetered-load detection uses normalized residuals |z - H x_hat| / sigma > threshold.
"""
from __future__ import annotations

from dataclasses import dataclass

import numpy as np


@dataclass(frozen=True)
class FeederStateEstimate:
    zone_id: str
    measured_kw: float
    estimated_kw: float
    estimated_voltage_v: float
    normalized_residual: float
    loss_or_fault_detected: bool


@dataclass(frozen=True)
class GridEstimationResult:
    feeders: list[FeederStateEstimate]
    chi_square_j: float
    total_substation_kw: float
    total_metered_kw: float
    estimated_loss_pct: float


def run_wls_grid_estimation(
    zone_ids: list[str],
    metered_kw: np.ndarray,
    measured_voltages_v: np.ndarray,
    substation_total_kw: float,
    nominal_v: float = 230.0,
    feeder_resistance_v_per_kw: float = 0.85,
    residual_threshold: float = 2.5,
) -> GridEstimationResult:
    """Estimate true feeder loads and flag unmetered load or technical faults via WLS."""
    n = len(zone_ids)
    if n == 0:
        raise ValueError("At least one feeder zone is required.")

    # Measurement vector z:
    #   [0]       : substation total power = sum(x_i)
    #   [1..n]    : downstream smart-meter readings = x_i
    #   [n+1..2n] : voltage-implied load (V_nom - V_meas) / R = x_i
    v_implied_kw = np.maximum(0.0, (nominal_v - measured_voltages_v) / feeder_resistance_v_per_kw)
    z = np.concatenate(([substation_total_kw], metered_kw, v_implied_kw))

    # Measurement Jacobian H (shape: (2n + 1, n))
    h_sub = np.ones((1, n))
    h_mtr = np.eye(n)
    h_volt = np.eye(n)
    H = np.vstack([h_sub, h_mtr, h_volt])

    # Measurement noise std devs: substation meter is accurate (0.8 kW),
    # downstream meters have moderate noise (1.5 kW), voltage-derived load is noisier (2.5 kW)
    sigmas = np.concatenate(([0.8], np.full(n, 1.5), np.full(n, 2.5)))
    W = np.diag(1.0 / (sigmas**2))

    # WLS normal equations: x_hat = (H^T W H)^(-1) H^T W z
    gain_matrix = H.T @ W @ H
    x_hat = np.linalg.solve(gain_matrix, H.T @ W @ z)
    x_hat = np.maximum(0.0, x_hat)

    residuals = z - (H @ x_hat)
    chi_sq = float(residuals.T @ W @ residuals)

    # Normalized residuals on the downstream meters (indices 1..n)
    meter_norm_res = np.abs(residuals[1 : n + 1]) / sigmas[1 : n + 1]

    feeders: list[FeederStateEstimate] = []
    for i, zid in enumerate(zone_ids):
        est_kw = float(x_hat[i])
        meas_kw = float(metered_kw[i])
        est_v = float(nominal_v - feeder_resistance_v_per_kw * est_kw)
        n_res = float(meter_norm_res[i])
        # Flag if WLS normalized residual spikes OR measured load significantly under-reports estimated load
        flagged = bool(n_res >= residual_threshold or (est_kw - meas_kw) > 0.25 * max(est_kw, 1.0))
        feeders.append(
            FeederStateEstimate(
                zone_id=zid,
                measured_kw=round(meas_kw, 2),
                estimated_kw=round(est_kw, 2),
                estimated_voltage_v=round(est_v, 2),
                normalized_residual=round(n_res, 2),
                loss_or_fault_detected=flagged,
            )
        )

    total_metered = float(np.sum(metered_kw))
    loss_pct = max(0.0, (substation_total_kw - total_metered) / max(substation_total_kw, 1e-6) * 100.0)
    return GridEstimationResult(
        feeders=feeders,
        chi_square_j=round(chi_sq, 3),
        total_substation_kw=round(substation_total_kw, 2),
        total_metered_kw=round(total_metered, 2),
        estimated_loss_pct=round(loss_pct, 2),
    )
