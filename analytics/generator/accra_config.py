"""Shared immutable configuration for SmartCity Accra zones, corridors, feeders, and scales."""
from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class AccraZone:
    zone_id: str
    name: str
    lat: float
    lng: float
    zone_type: str  # "commercial", "residential", "interchange", "industrial"
    traffic_weight: float  # relative volume weight (Circle/Makola create realistic skew)
    base_waste_fill_rate: float  # % per hour
    base_kwh_per_meter: float
    injected_loss_ratio: float  # distribution technical + non-technical loss fraction


ACCRA_ZONES: tuple[AccraZone, ...] = (
    AccraZone("CIRCLE", "Kwame Nkrumah Circle", 5.5698, -0.2165, "interchange", 4.5, 4.8, 3.8, 0.36),
    AccraZone("MAKOLA", "Makola Market", 5.5476, -0.2072, "commercial", 3.5, 6.2, 4.4, 0.44),
    AccraZone("EAST_LEGON", "East Legon", 5.6358, -0.1614, "residential", 1.1, 2.3, 2.9, 0.18),
    AccraZone("OSU", "Osu Oxford Street", 5.5560, -0.1816, "commercial", 1.8, 4.1, 3.5, 0.24),
    AccraZone("MADINA", "Madina Zongo Junction", 5.6798, -0.1669, "interchange", 2.4, 4.5, 3.2, 0.42),
    AccraZone("SPINTEX", "Spintex Road", 5.6327, -0.1012, "industrial", 1.9, 3.4, 5.1, 0.29),
    AccraZone("AIRPORT", "Tetteh Quarshie / Airport", 5.6052, -0.1718, "interchange", 2.8, 2.6, 3.6, 0.15),
    AccraZone("TEMA", "Tema Motorway / Harbour", 5.6698, -0.0166, "industrial", 1.6, 3.8, 5.8, 0.26),
)

ZONE_MAP: dict[str, AccraZone] = {z.zone_id: z for z in ACCRA_ZONES}

# Scale presets: (traffic_rows, waste_rows, energy_rows)
SCALE_PRESETS: dict[str, tuple[int, int, int]] = {
    "tiny": (2_000, 1_500, 1_500),
    "sample": (25_000, 15_000, 15_000),       # 55k rows — fast local & realism validation
    "medium": (150_000, 75_000, 75_000),      # 300k rows — local benchmark
    "large": (2_000_000, 750_000, 750_000),   # 3.5M rows (~450 MB) — AWS EMR cluster scale
}

SUBSCRIBER_TIERS: tuple[str, ...] = ("basic", "household_247", "commercial_247")
FREE_FLOW_SPEED_KMH: float = 60.0
JAM_VEHICLE_COUNT: float = 140.0
NOMINAL_VOLTAGE_V: float = 230.0
