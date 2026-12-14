"""Kinesis (af-south-1) -> the API's telemetry ingest, for both environments.

Speed layer of the Lambda architecture: each reading updates live state in the API, which runs
the Kalman (traffic, waste) and WLS (energy) estimators on ingest. The same records also go to
S3 through Firehose for the batch layer.

The API currently understands traffic, waste and energy. Other domains (air, water, flood)
are stored in S3 and skipped here until the API has endpoints for them.

A reading with an "env" field (the city simulator's, "production" or "staging") goes back to that
environment's API only, so a staging demo does not move production's numbers. Readings without one
(real gateways) go to every target, as before.
"""
from __future__ import annotations

import base64
import json
import os
import urllib.error
import urllib.request

TARGETS = [t for t in os.environ["TARGETS"].split(",") if t]  # e.g. http://10.40.10.5:80,...
PRIMARY = TARGETS[0]
# Same order as TARGETS, e.g. production,staging. Empty means every reading goes everywhere.
NAMES = [n.strip().lower() for n in os.environ.get("TARGET_NAMES", "").split(",") if n.strip()]
API_DOMAINS = {"traffic", "waste", "energy"}
FIELDS = ("domain", "deviceId", "zoneId", "primaryValue", "secondaryValue", "timestampUtc")


def _readings(event: dict) -> list[tuple[str | None, dict]]:
    """(env or None, reading) for each reading the API understands."""
    out = []
    for rec in event.get("Records", []):
        try:
            r = json.loads(base64.b64decode(rec["kinesis"]["data"]))
        except (KeyError, ValueError):
            continue
        if r.get("domain") in API_DOMAINS:
            env = r.get("env")
            out.append((str(env).lower() if env else None, {k: r.get(k) for k in FIELDS}))
    return out


def _for_target(index: int, tagged: list[tuple[str | None, dict]]) -> list[dict]:
    name = NAMES[index] if index < len(NAMES) else None
    return [r for env, r in tagged if env is None or name is None or env == name]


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
    tagged = _readings(event)
    if not tagged:
        return {"posted": 0}
    # Production must succeed (Lambda retries the batch otherwise); staging is best effort.
    primary = _for_target(0, tagged)
    status = _post(PRIMARY, primary) if primary else None
    for i, extra in enumerate(TARGETS[1:], start=1):
        readings = _for_target(i, tagged)
        if not readings:
            continue
        try:
            _post(extra, readings)
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            print(json.dumps({"target": extra, "error": str(exc)}))
    return {"posted": len(tagged), "status": status}
