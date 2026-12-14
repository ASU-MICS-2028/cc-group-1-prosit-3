"""The batch jobs read the live JSON readings Firehose stores in S3, and emr_to_api turns their
outputs into the file the API serves."""
from __future__ import annotations

import json
from pathlib import Path

from mapreduce.emr_to_api import build
from mapreduce.energy_patterns import parse_energy_line
from mapreduce.telemetry_json import as_csv, greenshields_speed
from mapreduce.traffic_hotspots import parse_traffic_line
from mapreduce.waste_readiness import parse_waste_line
from mapreduce.waste_traffic_join import map_tagged_lines


def _line(**kw: object) -> str:
    base = {"deviceId": "CIRCLE_INT_01", "zoneId": "CIRCLE", "secondaryValue": None,
            "timestampUtc": "2026-12-14T17:05:00Z", "gatewayId": "gw-1", "receivedAtMs": 1797267900000}
    base.update(kw)
    return json.dumps(base) + "\n"


def test_csv_lines_pass_through_unchanged() -> None:
    row = "CIRCLE_INT_01,CIRCLE,2026-12-14T17:00:00,40,31.5\n"
    assert as_csv(row) == row


def test_traffic_reading_becomes_a_traffic_row() -> None:
    parsed = parse_traffic_line(_line(domain="traffic", primaryValue=42.4, secondaryValue=31.5))
    assert parsed == ("CIRCLE_INT_01", "17", 42, 31.5)


def test_traffic_without_speed_uses_the_api_speed_estimate() -> None:
    parsed = parse_traffic_line(_line(domain="traffic", primaryValue=70))
    assert parsed is not None
    assert parsed[3] == round(greenshields_speed(70), 2)


def test_waste_and_energy_readings_become_rows() -> None:
    assert parse_waste_line(_line(domain="waste", deviceId="BIN_CIRCLE_001", primaryValue=88.0)) == (
        "CIRCLE", "BIN_CIRCLE_001", "2026-12-14T17:05:00Z", 88.0)
    assert parse_energy_line(_line(domain="energy", deviceId="MTR_CIRCLE_001", primaryValue=12.5, secondaryValue=221.0)) == (
        "CIRCLE", "17", 12.5, 221.0)


def test_join_tags_both_domains_from_one_input() -> None:
    lines = [_line(domain="traffic", primaryValue=30, secondaryValue=40.0), _line(domain="waste", primaryValue=70.0)]
    tags = [v[0] for _, v in map_tagged_lines(lines)]
    assert tags == ["traffic", "waste"]


def test_other_domains_and_bad_lines_are_skipped() -> None:
    for line in [_line(domain="air", primaryValue=30), _line(domain="waste", primaryValue=140),
                 _line(domain="traffic", primaryValue=-1), "{not json", _line(domain="traffic", primaryValue=5, deviceId="")]:
        assert as_csv(line) == ""


def test_missing_timestamp_falls_back_to_arrival_time() -> None:
    row = as_csv(_line(domain="waste", primaryValue=50.0, timestampUtc=None))
    assert row.split(",")[5].startswith("2026-12-14T")


def test_emr_outputs_become_the_api_file(tmp_path: Path) -> None:
    files = {
        "job1-traffic-hotspots": "CIRCLE_INT_01\t17\t60.5\t90\t12.3\t40\nOSU_INT_01\t08\t20.0\t30\t40.0\t40\n",
        "job2-energy-variance": "MAKOLA\t12\t6.7\t10.6\t216.5\tTrue\t400\nOSU\t12\t3.0\t0.5\t229.0\tFalse\t400\n",
        "job3-waste-readiness": "CIRCLE\t10\t4\t40.0\t70.2\tTrue\n",
        "job4-waste-traffic-join": "CIRCLE\t21\t80.0\t50.0\t70.0\tTrue\nCIRCLE\t17\t85.0\t12.0\t20.0\tFalse\n",
    }
    for name, body in files.items():
        (tmp_path / name).mkdir()
        (tmp_path / name / "part-00000").write_text(body)
    out = build(tmp_path, "Live sensor readings", "2026-12-14T03:00:00Z")
    assert out["run_source"] == "emr"
    assert out["job1_top10_congested_intersections"][0]["intersection_id"] == "CIRCLE_INT_01"
    assert out["job2_flagged_anomaly_hours"] == 1
    assert out["job3_waste_zone_readiness"][0]["priority_dispatch"] is True
    assert out["job4_best_dispatch_window_per_zone"] == [
        {"zone_id": "CIRCLE", "hour": 21, "avg_fill_pct": 80.0, "avg_speed_kmh": 50.0,
         "dispatch_efficiency_score": 70.0, "recommended_window": True}]
