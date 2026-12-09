"""End-to-end integration tests for live offline-buffering simulator, MapReduce runner, and ML baseline."""
from __future__ import annotations

from pathlib import Path

from generator.generate_accra_data import generate_all
from generator.live_simulator import run_simulator
from mapreduce.run_all_jobs import run_all_mapreduce_jobs
from state_estimation.ml_forecast import train_and_evaluate_traffic_ml


def test_live_simulator_buffers_offline_when_api_unreachable(tmp_path: Path) -> None:
    buf = tmp_path / "offline_buffer.jsonl"
    # Port 9 is unreachable -> simulator must buffer locally without crashing
    res = run_simulator("http://127.0.0.1:9", ticks=2, interval=0.0, buffer_file=buf)
    assert res["sent_batches"] == 0
    assert res["buffered_batches"] == 2
    assert buf.exists()
    assert len(buf.read_text(encoding="utf-8").splitlines()) == 2


def test_run_all_mapreduce_jobs_and_ml_forecast_on_tiny_dataset(tmp_path: Path) -> None:
    data_dir = tmp_path / "tiny"
    out_dir = tmp_path / "out"
    generate_all(data_dir, scale="tiny", seed=99)

    mr = run_all_mapreduce_jobs(data_dir, out_dir / "mr.json")
    assert mr["job1_traffic_profiles_count"] > 0
    assert len(mr["job3_waste_zone_readiness"]) == 8
    assert len(mr["job4_best_dispatch_window_per_zone"]) > 0

    ml = train_and_evaluate_traffic_ml(data_dir, out_dir)
    assert ml["beats_baseline"] is True
    assert ml["mae_improvement_pct"] > 0.0
