"""Kinesis (af-south-1) -> the API's telemetry ingest, for both environments.

Speed layer of the Lambda architecture: each reading updates live state in the API, which runs
the Kalman (traffic, waste) and WLS (energy) estimators on ingest. The same records also go to
S3 through Firehose for the batch layer.

The API currently understands traffic, waste and energy. Other domains (air, water, flood)
are stored in S3 and skipped here until the API has endpoints for them.
"""
from __future__ import annotations

import base64
import json
import os
import urllib.error
import urllib.request

TARGETS = [t for t in os.environ["TARGETS"].split(",") if t]  # e.g. http://10.40.10.5:80,...
PRIMARY = TARGETS[0]
API_DOMAINS = {"traffic", "waste", "energy"}
FIELDS = ("domain", "deviceId", "zoneId", "primaryValue", "secondaryValue", "timestampUtc")


def _readings(event: dict) -> list[dict]:
    out = []
    for rec in event.get("Records", []):
        try:
            r = json.loads(base64.b64decode(rec["kinesis"]["data"]))
        except (KeyError, ValueError):
            continue
        if r.get("domain") in API_DOMAINS:
            out.append({k: r.get(k) for k in FIELDS})
    return out


def _post(base: str, readings: list[dict]) -> int:
    req = urllib.request.Request(
        f"{base}/api/v1/telemetry/ingest",
        data=json.dumps(readings).encode(),
        headers={"Content-Type": "application/json", "X-User-Id": "iot-ingest", "X-User-Role": "system"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=10) as resp:
        return resp.status


def handler(event, _context):
    readings = _readings(event)
    if not readings:
        return {"posted": 0}
    # Production must succeed (Lambda retries the batch otherwise); staging is best effort.
    status = _post(PRIMARY, readings)
    for extra in TARGETS[1:]:
        try:
            _post(extra, readings)
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            print(json.dumps({"target": extra, "error": str(exc)}))
    return {"posted": len(readings), "status": status}
