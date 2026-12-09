"""Forward edge-gateway batches from AWS IoT Core (eu-west-1) to Kinesis in af-south-1.

IoT Core is not offered in Cape Town, and the IoT rule's Kinesis action only writes to a
stream in its own region, so this function does the hop (docs/adr/0001-iot-core-in-ireland.md).

Input (from the IoT rule `SELECT *, topic(3) AS gatewayId, timestamp() AS receivedAtMs
FROM 'smartcity/gw/+/telemetry'`):
    {"gatewayId": "smartcity-gw-makola", "receivedAtMs": 1765300000000,
     "readings": [{"domain": "waste", "deviceId": "BIN_MAKOLA_001", "zoneId": "MAKOLA",
                   "primaryValue": 91.5, "secondaryValue": null, "timestampUtc": "..."}]}

Each reading becomes one Kinesis record (newline-terminated JSON), keyed by deviceId so one
sensor's readings stay in order.
"""
from __future__ import annotations

import json
import os

import boto3

STREAM = os.environ["STREAM_NAME"]
kinesis = boto3.client("kinesis", region_name=os.environ["STREAM_REGION"])

MAX_BATCH = 500  # PutRecords limit
DOMAINS = {"traffic", "waste", "energy", "air", "water", "flood", "noise"}


def _records(event: dict) -> list[dict]:
    gateway = str(event.get("gatewayId", "unknown"))
    received = event.get("receivedAtMs")
    out = []
    for r in event.get("readings") or []:
        if not isinstance(r, dict) or r.get("domain") not in DOMAINS or not r.get("deviceId"):
            print(json.dumps({"skipped": r, "gatewayId": gateway}))
            continue
        r = {**r, "gatewayId": gateway, "receivedAtMs": received}
        out.append({"Data": (json.dumps(r, separators=(",", ":")) + "\n").encode(),
                    "PartitionKey": str(r["deviceId"])})
    return out


def handler(event, _context):
    records = _records(event)
    failed = 0
    for i in range(0, len(records), MAX_BATCH):
        chunk = records[i:i + MAX_BATCH]
        resp = kinesis.put_records(StreamName=STREAM, Records=chunk)
        if resp.get("FailedRecordCount"):
            # Retry the failed ones once; the gateway keeps its own offline buffer as well.
            retry = [rec for rec, res in zip(chunk, resp["Records"]) if "ErrorCode" in res]
            resp2 = kinesis.put_records(StreamName=STREAM, Records=retry)
            failed += resp2.get("FailedRecordCount", 0)
    if failed:
        raise RuntimeError(f"{failed} readings could not be written to Kinesis")
    return {"forwarded": len(records)}
