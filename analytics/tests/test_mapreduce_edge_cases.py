"""QA edge cases for the four MapReduce jobs (issue #16).

Covers corrupt and malformed rows, empty inputs, the Hadoop Streaming CLI (`--mode`) as a real
pipe, skewed partitions, and exact combiner equivalence (the combiner must give the same answer
however the mapper output is split across partitions).
"""
from __future__ import annotations

import random
import subprocess
import sys
from pathlib import Path

import pytest

from mapreduce import (
    energy_patterns,
    traffic_hotspots,
    waste_readiness,
    waste_traffic_join,
)

ANALYTICS = Path(__file__).resolve().parents[1]

TRAFFIC_OK = "CIRCLE_INT_01,CIRCLE,2026-12-01T08:15:00Z,40,22.5"
ENERGY_OK = "M1,F1,MAKOLA,2026-12-01T19:00:00Z,3.2,224.0"
WASTE_OK = "BIN_1,MAKOLA,5.54,-0.21,commercial_247,2026-12-01T08:00:00Z,81.0,90.0"

# --- Corrupt and malformed rows -------------------------------------------------------------

TRAFFIC_BAD = [
    "",  # blank line
    "intersection_id,zone_id,timestamp,vehicle_count,avg_speed_kmh",  # header
    "CIRCLE_INT_01,CIRCLE,2026-12-01T08:15:00Z,40",  # missing column
    "CIRCLE_INT_01,CIRCLE,2026-12-01T08:15:00Z,40,22.5,extra",  # extra column
    "CIRCLE_INT_01,CIRCLE,2026-12-01T08:15:00Z,forty,22.5",  # non-numeric count
    "CIRCLE_INT_01,CIRCLE,2026-12-01T08:15:00Z,40,fast",  # non-numeric speed
    "CIRCLE_INT_01,CIRCLE,not-a-timestamp,40,22.5",  # bad timestamp
    "CIRCLE_INT_01,CIRCLE,2026-12-01T99:15:00Z,40,22.5",  # hour out of range
    "CIRCLE_INT_01,CIRCLE,2026-12-01T08:15:00Z,40,nan",  # NaN speed
    "CIRCLE_INT_01,CIRCLE,2026-12-01T08:15:00Z,40,inf",  # infinite speed
    "CIRCLE_INT_01,CIRCLE,2026-12-01T08:15:00Z,-3,22.5",  # negative count
    "CIRCLE_INT_01,CIRCLE,2026-12-01T08:15:00Z,40,-1",  # negative speed
]

ENERGY_BAD = [
    "",
    "meter_id,feeder_id,neighbourhood_id,timestamp,kwh,voltage_v",
    "M1,F1,MAKOLA,2026-12-01T19:00:00Z,3.2",
    "M1,F1,MAKOLA,2026-12-01T19:00:00Z,lots,224.0",
    "M1,F1,MAKOLA,2026-12-01T25:00:00Z,3.2,224.0",
    "M1,F1,MAKOLA,2026-12-01T19:00:00Z,nan,224.0",
    "M1,F1,MAKOLA,2026-12-01T19:00:00Z,inf,224.0",
    "M1,F1,MAKOLA,2026-12-01T19:00:00Z,-0.5,224.0",
    "M1,F1,MAKOLA,2026-12-01T19:00:00Z,3.2,0",
    "M1,F1,MAKOLA,2026-12-01T19:00:00Z,3.2,nan",
]

WASTE_BAD = [
    "",
    "bin_id,zone_id,lat,lng,subscriber_tier,timestamp,fill_pct,battery_pct",
    "BIN_1,MAKOLA,5.54,-0.21,commercial_247,2026-12-01T08:00:00Z,81.0",
    "BIN_1,MAKOLA,5.54,-0.21,commercial_247,2026-12-01T08:00:00Z,full,90.0",
    "BIN_1,MAKOLA,5.54,-0.21,commercial_247,2026-12-01T08:00:00Z,nan,90.0",
    "BIN_1,MAKOLA,5.54,-0.21,commercial_247,2026-12-01T08:00:00Z,150.0,90.0",
    "BIN_1,MAKOLA,5.54,-0.21,commercial_247,2026-12-01T08:00:00Z,-2.0,90.0",
]


@pytest.mark.parametrize("line", TRAFFIC_BAD)
def test_traffic_parser_drops_corrupt_rows(line: str) -> None:
    assert traffic_hotspots.parse_traffic_line(line) is None


@pytest.mark.parametrize("line", ENERGY_BAD)
def test_energy_parser_drops_corrupt_rows(line: str) -> None:
    assert energy_patterns.parse_energy_line(line) is None


@pytest.mark.parametrize("line", WASTE_BAD)
def test_waste_parser_drops_corrupt_rows(line: str) -> None:
    assert waste_readiness.parse_waste_line(line) is None


def test_valid_rows_still_parse() -> None:
    assert traffic_hotspots.parse_traffic_line(TRAFFIC_OK) == ("CIRCLE_INT_01", "08", 40, 22.5)
    assert energy_patterns.parse_energy_line(ENERGY_OK) == ("MAKOLA", "19", 3.2, 224.0)
    assert waste_readiness.parse_waste_line(WASTE_OK) == ("MAKOLA", "BIN_1", "2026-12-01T08:00:00Z", 81.0)


def test_corrupt_rows_never_reach_the_reducer() -> None:
    """A NaN speed used to turn the junction's minimum speed into inf."""
    lines = [TRAFFIC_OK, "CIRCLE_INT_01,CIRCLE,2026-12-01T08:40:00Z,40,nan", *TRAFFIC_BAD]
    mapped = list(traffic_hotspots.map_records(lines))
    assert len(mapped) == 1
    out = traffic_hotspots.reduce_key(mapped[0][0], [v for _, v in mapped])
    assert out["min_speed_kmh"] == 22.5 and out["readings"] == 1


def test_join_mapper_drops_corrupt_rows_from_both_sides() -> None:
    bad = [
        "CIRCLE_INT_01,CIRCLE,2026-12-01T08:15:00Z,40,nan",
        "CIRCLE_INT_01,CIRCLE,2026-12-01T30:15:00Z,40,22.5",
        "BIN_1,CIRCLE,5.5,-0.2,basic,2026-12-01T08:00:00Z,140,90",
        "BIN_1,CIRCLE,5.5,-0.2,basic,2026-12-01T08:00:00Z,nan,90",
    ]
    assert list(waste_traffic_join.map_tagged_lines(bad)) == []


# --- Empty inputs ---------------------------------------------------------------------------


def test_empty_inputs_give_no_records() -> None:
    assert list(traffic_hotspots.map_records([])) == []
    assert list(traffic_hotspots.map_records([], in_mapper_combining=True)) == []
    assert list(energy_patterns.map_records([])) == []
    assert list(waste_readiness.map_records([])) == []
    assert list(waste_traffic_join.map_tagged_lines([])) == []


def test_reducers_handle_empty_groups() -> None:
    assert traffic_hotspots.combine_values([]) == (0.0, 0, float("inf"), 0)
    assert energy_patterns.reduce_key("MAKOLA|19", [])["readings"] == 0
    empty_zone = waste_readiness.reduce_zone("MAKOLA", [])
    assert empty_zone["total_bins"] == 0 and empty_zone["priority_dispatch"] is False


def test_join_needs_both_sides() -> None:
    assert waste_traffic_join.reduce_joined("CIRCLE|08", [("traffic", 40.0, 30.0)]) is None
    assert waste_traffic_join.reduce_joined("CIRCLE|08", [("waste", 80.0, 0.0)]) is None


# --- Waste readiness boundaries ---------------------------------------------------------------


def test_waste_uses_latest_reading_whatever_the_order() -> None:
    readings = [("B1", "2026-12-01T10:00:00Z", 90.0), ("B1", "2026-12-01T08:00:00Z", 10.0)]
    for order in (readings, list(reversed(readings))):
        out = waste_readiness.reduce_zone("MAKOLA", order)
        assert out["total_bins"] == 1 and out["critical_bins_count"] == 1


def test_waste_threshold_is_inclusive_at_80_percent() -> None:
    at = waste_readiness.reduce_zone("Z", [("B1", "t", 80.0)])
    below = waste_readiness.reduce_zone("Z", [("B1", "t", 79.99)])
    assert at["critical_bins_count"] == 1 and below["critical_bins_count"] == 0


# --- Combiner equivalence under skewed partitions --------------------------------------------


def _traffic_lines(n: int, seed: int) -> list[str]:
    rng = random.Random(seed)
    rows = []
    for _ in range(n):
        # Skew: about 70% of rows land on one hot key, the rest spread thin.
        junction = "CIRCLE_INT_01" if rng.random() < 0.7 else f"INT_{rng.randint(2, 40):02d}"
        hour = 18 if junction == "CIRCLE_INT_01" else rng.randint(0, 23)
        rows.append(f"{junction},Z,2026-12-01T{hour:02d}:{rng.randint(0, 59):02d}:00Z,{rng.randint(0, 90)},{rng.uniform(3, 70):.2f}")
    return rows


def _energy_lines(n: int, seed: int) -> list[str]:
    rng = random.Random(seed)
    rows = []
    for _ in range(n):
        nbhd = "MAKOLA" if rng.random() < 0.7 else rng.choice(["OSU", "MADINA", "TEMA", "EAST_LEGON"])
        hour = 19 if nbhd == "MAKOLA" else rng.randint(0, 23)
        rows.append(f"M,F,{nbhd},2026-12-01T{hour:02d}:00:00Z,{rng.uniform(0, 9):.3f},{rng.uniform(205, 240):.1f}")
    return rows


def _partitioned_reduce(module, lines: list[str], partitions: int, seed: int, in_mapper: bool) -> dict[str, dict]:
    """Split the input across mappers, combine per partition, then reduce per key."""
    rng = random.Random(seed)
    shards: list[list[str]] = [[] for _ in range(partitions)]
    for line in lines:
        shards[rng.randrange(partitions)].append(line)
    grouped: dict[str, list] = {}
    for shard in shards:
        per_key: dict[str, list] = {}
        for key, value in module.map_records(shard, in_mapper_combining=in_mapper):
            per_key.setdefault(key, []).append(value)
        for key, values in per_key.items():
            grouped.setdefault(key, []).append(module.combine_values(values))
    return {key: module.reduce_key(key, values) for key, values in grouped.items()}


def _no_combiner(module, lines: list[str]) -> dict[str, dict]:
    grouped: dict[str, list] = {}
    for key, value in module.map_records(lines):
        grouped.setdefault(key, []).append(value)
    return {key: module.reduce_key(key, values) for key, values in grouped.items()}


@pytest.mark.parametrize("partitions", [1, 3, 17])
@pytest.mark.parametrize("in_mapper", [False, True])
def test_traffic_combiner_is_exact_under_skew(partitions: int, in_mapper: bool) -> None:
    lines = _traffic_lines(4000, seed=partitions)
    assert _partitioned_reduce(traffic_hotspots, lines, partitions, 7, in_mapper) == _no_combiner(traffic_hotspots, lines)


def _same_energy_output(a: dict[str, dict], b: dict[str, dict]) -> None:
    """Equal to the job's output precision.

    Floating-point addition is not associative, so summing the same readings in a different
    order (which is what a combiner does) can move a value that sits exactly on a rounding tie
    (e.g. a mean of 221.075 V) by one unit in the last reported digit. Counts and anomaly flags
    must match exactly; means and variance must agree to the reported precision.
    """
    assert a.keys() == b.keys()
    for key, x in a.items():
        y = b[key]
        assert (x["readings"], x["anomaly_flag"], x["hour"]) == (y["readings"], y["anomaly_flag"], y["hour"]), key
        assert abs(x["mean_kwh"] - y["mean_kwh"]) <= 0.001 + 1e-9, key
        assert abs(x["variance_kwh"] - y["variance_kwh"]) <= 0.001 + 1e-9, key
        assert abs(x["mean_voltage_v"] - y["mean_voltage_v"]) <= 0.01 + 1e-9, key


@pytest.mark.parametrize("partitions", [1, 3, 17])
@pytest.mark.parametrize("in_mapper", [False, True])
def test_energy_combiner_is_exact_under_skew(partitions: int, in_mapper: bool) -> None:
    lines = _energy_lines(4000, seed=partitions)
    _same_energy_output(_partitioned_reduce(energy_patterns, lines, partitions, 11, in_mapper), _no_combiner(energy_patterns, lines))


# --- Hadoop Streaming CLI, run as a real pipe -------------------------------------------------


def _pipe(module: str, mode: str, text: str) -> str:
    return subprocess.run(
        [sys.executable, "-m", f"mapreduce.{module}", "--mode", mode],
        input=text, capture_output=True, text=True, check=True, cwd=ANALYTICS,
    ).stdout


def _streaming(module: str, text: str, map_mode: str = "map", combine: bool = False) -> list[str]:
    mapped = "".join(sorted(_pipe(module, map_mode, text).splitlines(keepends=True)))
    if combine:
        mapped = "".join(sorted(_pipe(module, "combine", mapped).splitlines(keepends=True)))
    return sorted(_pipe(module, "reduce", mapped).splitlines())


@pytest.mark.parametrize("module,lines", [("traffic_hotspots", _traffic_lines(600, 3)), ("energy_patterns", _energy_lines(600, 3))])
def test_streaming_cli_combiner_and_in_mapper_match_plain_map_reduce(module: str, lines: list[str]) -> None:
    text = "\n".join(lines + TRAFFIC_BAD + ENERGY_BAD) + "\n"
    plain = _streaming(module, text)
    assert plain, "the pipe produced no output"
    for variant in (_streaming(module, text, combine=True), _streaming(module, text, map_mode="in_map")):
        if module == "traffic_hotspots":
            assert variant == plain  # integer counts and 2-dp speeds: exact
        else:
            _same_energy_output(_parse_energy_stream(variant), _parse_energy_stream(plain))


def _parse_energy_stream(rows: list[str]) -> dict[str, dict]:
    out = {}
    for row in rows:
        nbhd, hour, mean_kwh, variance, volt, flag, readings = row.split("\t")
        out[f"{nbhd}|{hour}"] = {
            "hour": int(hour), "mean_kwh": float(mean_kwh), "variance_kwh": float(variance),
            "mean_voltage_v": float(volt), "anomaly_flag": flag == "True", "readings": int(readings),
        }
    return out


@pytest.mark.parametrize("module", ["traffic_hotspots", "energy_patterns", "waste_readiness", "waste_traffic_join"])
def test_streaming_cli_handles_empty_input(module: str) -> None:
    assert _pipe(module, "map", "") == ""
    assert _pipe(module, "reduce", "") == ""


def test_streaming_reducer_skips_malformed_intermediate_lines() -> None:
    good = _pipe("traffic_hotspots", "map", TRAFFIC_OK + "\n")
    noisy = good + "no-tab-here\n" + "CIRCLE_INT_01|08\t1,2\n"
    assert _pipe("traffic_hotspots", "reduce", noisy) == _pipe("traffic_hotspots", "reduce", good)


def test_streaming_cli_rejects_unknown_mode() -> None:
    result = subprocess.run(
        [sys.executable, "-m", "mapreduce.traffic_hotspots", "--mode", "shuffle"],
        input="", capture_output=True, text=True, cwd=ANALYTICS, check=False,
    )
    assert result.returncode != 0 and "invalid choice" in result.stderr
