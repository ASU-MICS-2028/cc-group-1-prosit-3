#!/usr/bin/env python3
"""Turn saved load test runs into a Markdown report.

    python3 loadtest/report.py before           # one run, minute by minute
    python3 loadtest/report.py before after     # the two runs side by side, then each minute by minute

Reads loadtest/results/<label>/requests.csv.gz (k6 --out csv) and, when present, cloudwatch.json
(loadtest/cloudwatch.sh). Standard library only.
"""

from __future__ import annotations

import csv
import gzip
import json
import math
import sys
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

RESULTS = Path(__file__).resolve().parent / "results"


def p(values: list[float], q: float) -> float:
    if not values:
        return float("nan")
    s = sorted(values)
    k = (len(s) - 1) * q
    lo, hi = math.floor(k), math.ceil(k)
    return s[lo] + (s[hi] - s[lo]) * (k - lo)


def tags(row: dict) -> dict:
    out = {}
    for part in (row.get("extra_tags") or "").split("&"):
        if "=" in part:
            k, v = part.split("=", 1)
            out[k] = v
    return out


def load(label: str) -> dict:
    path = RESULTS / label / "requests.csv.gz"
    minutes: dict[int, dict] = defaultdict(lambda: {"vus": 0, "reqs": 0, "failed": 0, "api_ms": [], "all_ms": []})
    by_name: dict[str, list[float]] = defaultdict(list)
    total = {"reqs": 0, "failed": 0, "api_ms": [], "page_ms": [], "all_ms": []}
    first = None
    with gzip.open(path, "rt", newline="") as f:
        for row in csv.DictReader(f):
            metric, ts, value = row["metric_name"], int(row["timestamp"]), float(row["metric_value"])
            first = ts if first is None else min(first, ts)
            m = minutes[ts // 60]
            if metric == "vus":
                m["vus"] = max(m["vus"], int(value))
            elif metric == "http_reqs":
                m["reqs"] += 1
                total["reqs"] += 1
            elif metric == "http_req_failed":
                m["failed"] += int(value)
                total["failed"] += int(value)
            elif metric == "http_req_duration":
                kind = tags(row).get("kind", "")
                m["all_ms"].append(value)
                total["all_ms"].append(value)
                if kind == "api":
                    m["api_ms"].append(value)
                    total["api_ms"].append(value)
                    by_name[row.get("name") or ""].append(value)
                elif kind == "page":
                    total["page_ms"].append(value)
    start = min(minutes) if minutes else 0
    duration = (max(minutes) - start + 1) * 60 if minutes else 0
    cw = RESULTS / label / "cloudwatch.json"
    return {
        "label": label,
        "minutes": {k - start: v for k, v in sorted(minutes.items())},
        "start_minute": start,
        "by_name": by_name,
        "total": total,
        "duration": duration,
        "peak_vus": max((v["vus"] for v in minutes.values()), default=0),
        "cloudwatch": json.loads(cw.read_text()) if cw.exists() and cw.stat().st_size else None,
    }


def fmt_ms(v: float) -> str:
    return "n/a" if math.isnan(v) else f"{v:,.0f} ms"


def cw_series(run: dict) -> dict[str, dict[int, float]]:
    out: dict[str, dict[int, float]] = {}
    if not run["cloudwatch"]:
        return out
    for r in run["cloudwatch"].get("MetricDataResults", []):
        series = {}
        for t, v in zip(r.get("Timestamps", []), r.get("Values", [])):
            minute = int(datetime.fromisoformat(t.replace("Z", "+00:00")).astimezone(timezone.utc).timestamp()) // 60
            series[minute - run["start_minute"]] = v
        out[r["Id"]] = series
    return out


def summary_rows(run: dict) -> list[tuple[str, str]]:
    t = run["total"]
    cw = cw_series(run)
    rows = [
        ("Peak users (k6 virtual users)", f"{run['peak_vus']}"),
        ("Requests", f"{t['reqs']:,} over {run['duration'] // 60} min"),
        ("Busiest minute", f"{max((m['reqs'] for m in run['minutes'].values()), default=0) / 60:,.1f} requests/s"),
        ("Failed requests", f"{t['failed']:,} ({100 * t['failed'] / max(t['reqs'], 1):.2f}%)"),
        ("API p95 / p99", f"{fmt_ms(p(t['api_ms'], .95))} / {fmt_ms(p(t['api_ms'], .99))}"),
        ("Page p95", fmt_ms(p(t["page_ms"], .95))),
    ]
    if "asg_in_service" in cw and cw["asg_in_service"]:
        rows.append(("Servers (most in service)", f"{max(cw['asg_in_service'].values()):.0f}"))
    for key, title in (("asg_cpu_max", "Production servers CPU (highest)"), ("server_cpu_max", "Original server CPU (highest)"),
                       ("db_cpu", "Database CPU (highest)"), ("db_connections", "Database connections (most)")):
        if cw.get(key):
            unit = "" if key == "db_connections" else "%"
            rows.append((title, f"{max(cw[key].values()):.0f}{unit}"))
    return rows


def minute_table(run: dict) -> str:
    cw = cw_series(run)
    cols = ["Minute", "Users", "Requests/s", "Failed", "API p95"]
    extra = [(k, n) for k, n in (("asg_in_service", "Servers"), ("asg_cpu_avg", "Servers CPU avg"),
                                  ("server_cpu_avg", "Server CPU"), ("db_cpu", "DB CPU"), ("db_connections", "DB conns"))
             if cw.get(k)]
    lines = ["| " + " | ".join(cols + [n for _, n in extra]) + " |", "|" + "---|" * (len(cols) + len(extra))]
    for minute, m in run["minutes"].items():
        cells = [str(minute + 1), str(m["vus"]), f"{m['reqs'] / 60:.1f}",
                 f"{100 * m['failed'] / max(m['reqs'], 1):.1f}%", fmt_ms(p(m["api_ms"], .95))]
        for key, _ in extra:
            v = cw[key].get(minute)
            cells.append("" if v is None else (f"{v:.0f}" if key in ("asg_in_service", "db_connections") else f"{v:.0f}%"))
        lines.append("| " + " | ".join(cells) + " |")
    note = ""
    if cw.get("server_cpu_avg") and len(cw["server_cpu_avg"]) < len(run["minutes"]) / 2:
        note = "\nThe original server sends CloudWatch one CPU figure every 5 minutes, so most minutes have none.\n"
    return "\n".join(lines) + "\n" + note


def endpoint_table(run: dict) -> str:
    lines = ["| Endpoint | Requests | p95 |", "|---|---|---|"]
    for name, values in sorted(run["by_name"].items(), key=lambda kv: -p(kv[1], .95)):
        lines.append(f"| `{name}` | {len(values):,} | {fmt_ms(p(values, .95))} |")
    return "\n".join(lines)


def main(labels: list[str]) -> None:
    runs = [load(label) for label in labels]
    print(f"# Load test: {' vs '.join(labels)}\n")
    if len(runs) > 1:
        print("| | " + " | ".join(r["label"] for r in runs) + " |")
        print("|---|" + "---|" * len(runs))
        table = [dict(summary_rows(r)) for r in runs]
        keys = list(dict.fromkeys(k for t in table for k in t))
        for k in keys:
            print(f"| {k} | " + " | ".join(t.get(k, "") for t in table) + " |")
        print()
    for r in runs:
        if len(runs) == 1:
            for k, v in summary_rows(r):
                print(f"- **{k}:** {v}")
            print()
        print(f"## {r['label']}: minute by minute\n")
        print(minute_table(r))
        print(f"## {r['label']}: slowest endpoints\n")
        print(endpoint_table(r))
        print()


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(sys.argv[1:])
