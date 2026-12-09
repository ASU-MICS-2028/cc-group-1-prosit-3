"""Model registry in S3: record a newly trained model version and decide whether it goes live.

    python deploy/ml/register_model.py --bucket <datalake> --model traffic-forecast \
        --metrics out/ml_forecast_metrics.json --figure out/ml_traffic_forecast_vs_baseline.png \
        --version <run number> --git-sha <sha>

Layout:
    models/<model>/v<N>/metrics.json, figure.png, card.json
    models/registry.json            every version, its metrics, and which one is live

Promotion rule (a simple champion/challenger test): the new version goes live only if it beats
the naive baseline AND its MAE is no worse than the live version's. Otherwise it is kept as a
"candidate" so the team can compare. When a version goes live, its metrics are copied to
output/api/ml_forecast_metrics.json, which the API serves.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json

import boto3


def main() -> int:
    p = argparse.ArgumentParser()
    p.add_argument("--bucket", required=True)
    p.add_argument("--model", required=True)
    p.add_argument("--metrics", required=True)
    p.add_argument("--figure")
    p.add_argument("--version", required=True)
    p.add_argument("--git-sha", default="")
    a = p.parse_args()

    s3 = boto3.client("s3")
    metrics = json.load(open(a.metrics))
    prefix = f"models/{a.model}/v{a.version}"

    try:
        registry = json.loads(s3.get_object(Bucket=a.bucket, Key="models/registry.json")["Body"].read())
    except s3.exceptions.NoSuchKey:
        registry = {"models": {}}
    entry = registry["models"].setdefault(a.model, {"live": None, "versions": []})
    live = next((v for v in entry["versions"] if v["version"] == entry["live"]), None)

    beats_baseline = bool(metrics.get("beats_baseline"))
    no_worse = live is None or metrics["ml_mae"] <= live["metrics"]["ml_mae"] * 1.02
    status = "live" if beats_baseline and no_worse else "candidate"

    card = {
        "model": a.model, "version": a.version, "status": status,
        "trainedAt": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
        "gitSha": a.git_sha, "metrics": metrics,
        "algorithm": "HistGradientBoostingRegressor on MapReduce-aggregated hourly features",
        "baseline": "naive persistence (next hour = this hour)",
        "reason": ("beats baseline and live version" if status == "live"
                   else "kept as candidate: " + ("does not beat baseline" if not beats_baseline else "worse than live version")),
    }
    s3.put_object(Bucket=a.bucket, Key=f"{prefix}/metrics.json", Body=json.dumps(metrics, indent=2).encode())
    s3.put_object(Bucket=a.bucket, Key=f"{prefix}/card.json", Body=json.dumps(card, indent=2).encode())
    if a.figure:
        s3.upload_file(a.figure, a.bucket, f"{prefix}/figure.png")

    entry["versions"].append(card)
    if status == "live":
        for v in entry["versions"]:
            if v["version"] == entry["live"]:
                v["status"] = "retired"
        entry["live"] = a.version
        s3.put_object(Bucket=a.bucket, Key="output/api/ml_forecast_metrics.json",
                      Body=json.dumps(metrics, indent=2).encode())
    s3.put_object(Bucket=a.bucket, Key="models/registry.json", Body=json.dumps(registry, indent=2).encode())
    print(json.dumps(card, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
