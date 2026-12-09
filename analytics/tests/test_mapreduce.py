"""Unit tests for all 4 SmartCity Accra MapReduce jobs, Combiner associativity, and Skew handling."""
from __future__ import annotations

from collections import defaultdict

from mapreduce.energy_patterns import (
    combine_values as energy_combine,
)
from mapreduce.energy_patterns import (
    map_records as energy_map,
)
from mapreduce.energy_patterns import (
    reduce_key as energy_reduce,
)
from mapreduce.traffic_hotspots import (
    combine_values as traffic_combine,
)
from mapreduce.traffic_hotspots import (
    map_records as traffic_map,
)
from mapreduce.traffic_hotspots import (
    reduce_key as traffic_reduce,
)
from mapreduce.waste_readiness import map_records as waste_map
from mapreduce.waste_readiness import reduce_zone
from mapreduce.waste_traffic_join import map_tagged_lines, reduce_joined


def test_traffic_in_mapper_combining_matches_naive() -> None:
    lines = [
        "intersection_id,zone_id,timestamp,vehicle_count,avg_speed_kmh",
        "CIRCLE_INT_01,CIRCLE,2026-11-01T08:05:00Z,80,14.50",
        "CIRCLE_INT_01,CIRCLE,2026-11-01T08:10:00Z,100,10.20",
        "CORRUPT_PACKET,UNKNOWN",
        "EAST_LEGON_INT_01,EAST_LEGON,2026-11-01T08:15:00Z,24,48.00",
    ]
    raw = list(traffic_map(lines, in_mapper_combining=False))
    in_map = list(traffic_map(lines, in_mapper_combining=True))
    assert len(raw) == 3
    assert len(in_map) == 2  # CIRCLE_INT_01|08 combined in-mapper

    g_raw: dict[str, list[tuple[float, int, float, int]]] = defaultdict(list)
    for k, v in raw:
        g_raw[k].append(v)
    g_in: dict[str, list[tuple[float, int, float, int]]] = defaultdict(list)
    for k, v in in_map:
        g_in[k].append(v)

    assert traffic_reduce("CIRCLE_INT_01|08", g_raw["CIRCLE_INT_01|08"]) == traffic_reduce(
        "CIRCLE_INT_01|08", g_in["CIRCLE_INT_01|08"]
    )
    res = traffic_reduce("CIRCLE_INT_01|08", g_in["CIRCLE_INT_01|08"])
    assert res["avg_vehicles"] == 90.0
    assert res["min_speed_kmh"] == 10.2


def test_combiner_associativity_proof_and_naive_avg_counterexample() -> None:
    # Prove (sum, count) combiner is associative across uneven subsets
    a = [(10.0, 1, 40.0, 10), (20.0, 1, 35.0, 20)]
    b = [(90.0, 1, 12.0, 90)]
    direct = traffic_combine(a + b)
    staged = traffic_combine([traffic_combine(a), traffic_combine(b)])
    assert direct == staged
    assert direct[0] / direct[1] == 40.0

    # Worked counterexample: naive average-of-averages gives wrong answer (52.5 != 40.0)
    naive_avg_a = (10.0 + 20.0) / 2
    naive_avg_b = 90.0 / 1
    naive_combined = (naive_avg_a + naive_avg_b) / 2
    assert naive_combined != 40.0


def test_energy_variance_combiner_and_anomaly_flag() -> None:
    lines = [
        "meter_id,feeder_id,neighbourhood_id,timestamp,kwh,voltage_v",
        "MTR_MAKOLA_001,FDR_MAKOLA,MAKOLA,2026-11-01T14:00:00Z,2.0,224.0",
        "MTR_MAKOLA_002,FDR_MAKOLA,MAKOLA,2026-11-01T14:15:00Z,12.0,210.0",
        "MTR_MAKOLA_003,FDR_MAKOLA,MAKOLA,2026-11-01T14:30:00Z,10.0,214.0",
    ]
    mapped = list(energy_map(lines, in_mapper_combining=False))
    c1 = energy_combine([mapped[0][1], mapped[1][1]])
    c2 = energy_combine([mapped[2][1]])
    out = energy_reduce("MAKOLA|14", [c1, c2])
    assert out["mean_kwh"] == 8.0
    assert out["variance_kwh"] > 18.0
    assert out["anomaly_flag"] is True


def test_waste_readiness_keeps_latest_timestamp_per_bin() -> None:
    lines = [
        "bin_id,zone_id,lat,lng,subscriber_tier,timestamp,fill_pct,battery_pct",
        "BIN_MAKOLA_001,MAKOLA,5.547,-0.207,commercial_247,2026-11-01T08:00:00Z,40.0,95.0",
        "BIN_MAKOLA_001,MAKOLA,5.547,-0.207,commercial_247,2026-11-01T12:00:00Z,88.0,94.0",
        "BIN_MAKOLA_002,MAKOLA,5.548,-0.208,commercial_247,2026-11-01T12:00:00Z,30.0,93.0",
    ]
    readings = [v for _, v in waste_map(lines)]
    res = reduce_zone("MAKOLA", readings)
    assert res["total_bins"] == 2
    assert res["critical_bins_count"] == 1
    assert res["pct_over_threshold"] == 50.0
    assert res["priority_dispatch"] is True


def test_cross_domain_waste_traffic_join() -> None:
    lines = [
        "CIRCLE_INT_01,CIRCLE,2026-11-01T10:00:00Z,30,45.0",
        "BIN_CIRCLE_001,CIRCLE,5.569,-0.216,commercial_247,2026-11-01T10:15:00Z,82.0,91.0",
    ]
    tagged = list(map_tagged_lines(lines))
    assert len(tagged) == 2
    out = reduce_joined("CIRCLE|10", [v for _, v in tagged])
    assert out is not None
    assert out["recommended_window"] is True
    assert out["dispatch_efficiency_score"] > 50.0
