"""Read the live sensor records that Firehose writes to S3, so the batch jobs can run on them.

Firehose stores one JSON reading per line under raw/telemetry/dt=YYYY-MM-DD/hour=HH/ (gzip; Hadoop
unpacks it). Each line looks like
    {"domain":"traffic","deviceId":"CIRCLE_INT_01","zoneId":"CIRCLE","primaryValue":42.0,
     "secondaryValue":31.5,"timestampUtc":"2026-12-14T17:05:00Z", ...}

`as_csv` turns such a line into the same CSV row the generated dataset uses, so every job's parser
keeps one format:
    traffic -> intersection_id,zone_id,timestamp,vehicle_count,avg_speed_kmh
    waste   -> bin_id,zone_id,lat,lng,subscriber_tier,timestamp,fill_pct,battery_pct
    energy  -> meter_id,feeder_id,neighbourhood_id,timestamp,kwh,voltage_v
Other domains (air, water, flood, noise) are not used by the four jobs and come back as "".
A line that is not JSON is returned unchanged, so CSV input still works.
"""
from __future__ import annotations

import datetime as dt
import json


def _clean(v: object) -> str:
    return str(v).replace(",", " ").strip()


def _timestamp(r: dict) -> str | None:
    ts = r.get("timestampUtc")
    if isinstance(ts, str) and len(ts) >= 13 and ts[11:13].isdigit():
        return ts
    ms = r.get("receivedAtMs")
    if isinstance(ms, (int, float)):
        # EMR nodes run Python 3.9, which has no datetime.UTC.
        utc = dt.timezone(dt.timedelta(0))
        return dt.datetime.fromtimestamp(ms / 1000, tz=utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    return None


def _num(v: object) -> float | None:
    if isinstance(v, bool) or v is None:
        return None
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def greenshields_speed(vehicles: float) -> float:
    """Same speed estimate the API uses when a camera sends only a count."""
    return max(5.0, min(60.0, 60.0 * (1.0 - 0.85 * (vehicles / 140.0))))


def as_csv(line: str) -> str:
    text = line.strip()
    if not text.startswith("{"):
        return line
    try:
        r = json.loads(text)
    except ValueError:
        return ""
    if not isinstance(r, dict):
        return ""
    domain = r.get("domain")
    device = _clean(r.get("deviceId") or "")
    zone = _clean(r.get("zoneId") or "").upper()
    ts = _timestamp(r)
    primary = _num(r.get("primaryValue"))
    secondary = _num(r.get("secondaryValue"))
    if not device or not zone or ts is None or primary is None or primary < 0:
        return ""
    if domain == "traffic":
        speed = secondary if secondary is not None and secondary > 0 else greenshields_speed(primary)
        return f"{device},{zone},{ts},{round(primary)},{speed:.2f}"
    if domain == "waste":
        if primary > 100:
            return ""
        return f"{device},{zone},,,,{ts},{primary:.2f},"
    if domain == "energy":
        volt = secondary if secondary is not None and secondary > 0 else 230.0
        return f"{device},,{zone},{ts},{primary:.4f},{volt:.2f}"
    return ""
