"""Daily open-data export: yesterday's readings -> hourly averages per zone and sensor type -> CSV.

Runs an Athena UNLOAD over the raw telemetry table and writes
    s3://<datalake>/open-data/hourly_by_zone/dt=YYYY-MM-DD/
Privacy: only zone-level aggregates are published, never device IDs, and any hour with fewer
than 5 readings is dropped so single sensors can't be singled out.
"""
from __future__ import annotations

import datetime as dt
import os
import time

import boto3

athena = boto3.client("athena")
s3 = boto3.client("s3")

BUCKET = os.environ["DATALAKE"]
DATABASE = os.environ["GLUE_DATABASE"]
WORKGROUP = os.environ["WORKGROUP"]


def handler(event, _context):
    day = (event or {}).get("date") or (dt.date.today() - dt.timedelta(days=1)).isoformat()
    prefix = f"open-data/hourly_by_zone/dt={day}/"

    # UNLOAD refuses to write into a non-empty prefix: clear it so reruns work.
    listed = s3.list_objects_v2(Bucket=BUCKET, Prefix=prefix).get("Contents", [])
    if listed:
        s3.delete_objects(Bucket=BUCKET, Delete={"Objects": [{"Key": o["Key"]} for o in listed]})

    sql = f"""
    UNLOAD (
      SELECT '{day}' AS date, hour, zoneid AS zone, domain AS sensor_type,
             count(*) AS readings,
             round(avg(primaryvalue), 2) AS avg_value,
             round(min(primaryvalue), 2) AS min_value,
             round(max(primaryvalue), 2) AS max_value
      FROM raw_telemetry
      WHERE dt = '{day}'
      GROUP BY hour, zoneid, domain
      HAVING count(*) >= 5
      ORDER BY hour, zone, sensor_type
    ) TO 's3://{BUCKET}/{prefix}'
    WITH (format = 'TEXTFILE', field_delimiter = ',', compression = 'NONE')
    """
    qid = athena.start_query_execution(
        QueryString=sql, QueryExecutionContext={"Database": DATABASE}, WorkGroup=WORKGROUP
    )["QueryExecutionId"]

    for _ in range(120):
        state = athena.get_query_execution(QueryExecutionId=qid)["QueryExecution"]["Status"]
        if state["State"] in ("SUCCEEDED", "FAILED", "CANCELLED"):
            break
        time.sleep(2)
    if state["State"] != "SUCCEEDED":
        raise RuntimeError(f"Athena export for {day} ended {state['State']}: {state.get('StateChangeReason')}")
    return {"date": day, "prefix": prefix, "queryId": qid}
