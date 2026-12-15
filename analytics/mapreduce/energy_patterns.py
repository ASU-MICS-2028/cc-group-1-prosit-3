"""MapReduce Job 2: Neighbourhood Energy Load Curves & Variance-Spike Fault Mining.

Combiner-safe: emits (sum_kwh, sum_kwh_sq, sum_voltage, count) so both mean and
population variance Var(X) = E[X^2] - (E[X])^2 are computed in a single pass with
exact combiner associativity.
"""
from __future__ import annotations

import argparse
import math
import sys
from collections.abc import Iterable, Iterator

try:  # Hadoop ships this file next to the job; locally it lives in the package.
    from telemetry_json import as_csv
except ImportError:  # pragma: no cover
    from mapreduce.telemetry_json import as_csv

VARIANCE_ALERT_THRESHOLD = 4.5


def parse_energy_line(line: str) -> tuple[str, str, float, float] | None:
    parts = as_csv(line).strip().split(",")
    if len(parts) != 6 or parts[0] == "meter_id":
        return None
    _meter_id, _feeder_id, neighbourhood_id, ts, kwh_s, volt_s = parts
    try:
        hour = ts[11:13]
        if len(hour) != 2 or not hour.isdigit() or int(hour) > 23:
            return None
        kwh, volt = float(kwh_s), float(volt_s)
    except ValueError:
        return None
    # NaN/inf or impossible readings would poison the sums and the variance.
    if not (math.isfinite(kwh) and math.isfinite(volt)) or kwh < 0 or volt <= 0:
        return None
    return neighbourhood_id, hour, kwh, volt


def map_records(lines: Iterable[str], in_mapper_combining: bool = False) -> Iterator[tuple[str, tuple[float, float, float, int]]]:
    if not in_mapper_combining:
        for line in lines:
            parsed = parse_energy_line(line)
            if parsed is None:
                continue
            nbhd, hour, kwh, volt = parsed
            yield f"{nbhd}|{hour}", (kwh, kwh * kwh, volt, 1)
        return

    acc: dict[str, list[float]] = {}
    for line in lines:
        parsed = parse_energy_line(line)
        if parsed is None:
            continue
        nbhd, hour, kwh, volt = parsed
        key = f"{nbhd}|{hour}"
        if key not in acc:
            acc[key] = [kwh, kwh * kwh, volt, 1.0]
        else:
            e = acc[key]
            e[0] += kwh
            e[1] += kwh * kwh
            e[2] += volt
            e[3] += 1.0
    for key, e in acc.items():
        yield key, (e[0], e[1], e[2], int(e[3]))


def combine_values(values: Iterable[tuple[float, float, float, int]]) -> tuple[float, float, float, int]:
    s_kwh = 0.0
    s_sq = 0.0
    s_volt = 0.0
    cnt = 0
    for k, sq, v, c in values:
        s_kwh += k
        s_sq += sq
        s_volt += v
        cnt += c
    return s_kwh, s_sq, s_volt, cnt


def reduce_key(key: str, values: Iterable[tuple[float, float, float, int]]) -> dict[str, object]:
    s_kwh, s_sq, s_volt, cnt = combine_values(values)
    nbhd, hour = key.split("|", 1)
    mean_kwh = s_kwh / cnt if cnt > 0 else 0.0
    variance = max(0.0, (s_sq / cnt) - (mean_kwh * mean_kwh)) if cnt > 0 else 0.0
    mean_volt = s_volt / cnt if cnt > 0 else 0.0
    anomaly = variance >= VARIANCE_ALERT_THRESHOLD or mean_volt < 218.0
    return {
        "neighbourhood_id": nbhd,
        "hour": int(hour),
        "mean_kwh": round(mean_kwh, 3),
        "variance_kwh": round(variance, 3),
        "mean_voltage_v": round(mean_volt, 2),
        "anomaly_flag": anomaly,
        "readings": cnt,
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--mode", choices=["map", "in_map", "combine", "reduce"], required=True)
    args = parser.parse_args()

    if args.mode in ("map", "in_map"):
        for k, (sk, sq, sv, cnt) in map_records(sys.stdin, in_mapper_combining=(args.mode == "in_map")):
            sys.stdout.write(f"{k}\t{sk!r},{sq!r},{sv!r},{cnt}\n")  # full precision between stages
        return 0

    current_key: str | None = None
    bucket: list[tuple[float, float, float, int]] = []

    def flush(k: str, vals: list[tuple[float, float, float, int]]) -> None:
        if args.mode == "combine":
            sk, sq, sv, cnt = combine_values(vals)
            sys.stdout.write(f"{k}\t{sk!r},{sq!r},{sv!r},{cnt}\n")  # full precision between stages
        else:
            out = reduce_key(k, vals)
            sys.stdout.write(
                f"{out['neighbourhood_id']}\t{out['hour']:02d}\t{out['mean_kwh']}\t"
                f"{out['variance_kwh']}\t{out['mean_voltage_v']}\t{out['anomaly_flag']}\t{out['readings']}\n"
            )

    for line in sys.stdin:
        parts = line.strip().split("\t")
        if len(parts) != 2:
            continue
        k, val_s = parts
        vp = val_s.split(",")
        if len(vp) != 4:
            continue
        tup = (float(vp[0]), float(vp[1]), float(vp[2]), int(vp[3]))
        if current_key is not None and k != current_key:
            flush(current_key, bucket)
            bucket = []
        current_key = k
        bucket.append(tup)
    if current_key is not None and bucket:
        flush(current_key, bucket)
    return 0


if __name__ == "__main__":
    sys.exit(main())
