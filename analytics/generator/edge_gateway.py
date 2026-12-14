"""Edge gateways for the eight Accra pilot zones, publishing to AWS IoT Core over MQTT/TLS.

Each zone has one gateway (an IoT thing with its own X.509 certificate, created by
deploy/terraform/iot.tf). Every tick, each gateway reads its zone's sensors (simulated with the
same model as live_simulator.py), adds air-quality, water and flood readings, and publishes one
batch to   smartcity/gw/<thing>/telemetry

Edge behaviour the brief asks for:
  * local processing: readings are validated and rounded on the gateway, only one message per
    zone per tick goes over the network (less bandwidth than one message per sensor)
  * offline resilience: if the broker is unreachable, batches go to a per-gateway JSONL buffer
    and are flushed, oldest first, once the connection is back

Usage:
    pip install paho-mqtt numpy
    python -m generator.edge_gateway --certs ../deploy/terraform/.certs \
        --endpoint <iot endpoint from `terraform output iot_endpoint`> --ticks 20 --interval 5

City simulator mode (--from-sim): instead of making up readings, the gateways read the 3D city's
readings from the API (staff page /overview/simulator, route "Through the cloud") and publish them.
They then travel IoT Core -> forwarder Lambda -> Kinesis -> ingest Lambda -> API, like real sensors,
and the simulator page counts them as they arrive. Runs until Ctrl+C.

    python -m generator.edge_gateway --certs ../deploy/terraform/.certs \
        --endpoint <iot endpoint> --from-sim https://<staging or production address>
    python -m generator.edge_gateway --from-sim http://localhost:8080 --dry-run   # no AWS, just print
"""
from __future__ import annotations

import argparse
import json
import ssl
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

import numpy as np

from generator.accra_config import ACCRA_ZONES
from generator.live_simulator import build_tick_batch

try:
    import paho.mqtt.client as mqtt
except ImportError:  # pragma: no cover - only needed when actually publishing
    mqtt = None


def thing_name(zone_id: str) -> str:
    return "smartcity-gw-" + zone_id.lower().replace("_", "-")


def extra_readings(rng: np.random.Generator, zone_id: str, now: str) -> list[dict[str, object]]:
    """Air (PM2.5 ug/m3), water (flow L/min, pressure bar) and drain level (cm) for one zone."""
    pm25 = float(np.clip(rng.lognormal(3.4, 0.35), 5, 250))  # Accra dry-season levels run high
    flow = float(np.clip(rng.normal(120, 25), 0, 300))
    pressure = float(np.clip(rng.normal(2.4, 0.4), 0.2, 5))
    drain = float(np.clip(rng.gamma(2.0, 12.0), 0, 180))
    return [
        {"domain": "air", "deviceId": f"AQ_{zone_id}_01", "zoneId": zone_id,
         "primaryValue": round(pm25, 1), "secondaryValue": None, "timestampUtc": now},
        {"domain": "water", "deviceId": f"WTR_{zone_id}_01", "zoneId": zone_id,
         "primaryValue": round(flow, 1), "secondaryValue": round(pressure, 2), "timestampUtc": now},
        {"domain": "flood", "deviceId": f"DRN_{zone_id}_01", "zoneId": zone_id,
         "primaryValue": round(drain, 1), "secondaryValue": None, "timestampUtc": now},
    ]


def zone_batches(rng: np.random.Generator) -> dict[str, list[dict[str, object]]]:
    base = build_tick_batch(rng)
    out: dict[str, list[dict[str, object]]] = {z.zone_id: [] for z in ACCRA_ZONES}
    for r in base:
        out[str(r["zoneId"])].append(r)
    for zone_id, readings in out.items():
        now = str(readings[0]["timestampUtc"]) if readings else ""
        readings.extend(extra_readings(rng, zone_id, now))
    return out


class Gateway:
    def __init__(self, zone_id: str, endpoint: str, certs: Path, buffer_dir: Path):
        self.zone_id = zone_id
        self.thing = thing_name(zone_id)
        self.buffer = buffer_dir / f"{self.thing}.jsonl"
        self.client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id=self.thing)
        self.client.tls_set(
            ca_certs=str(certs / "AmazonRootCA1.pem"),
            certfile=str(certs / f"{self.thing}.cert.pem"),
            keyfile=str(certs / f"{self.thing}.private.key"),
            tls_version=ssl.PROTOCOL_TLSv1_2,
        )
        self.endpoint = endpoint
        self.topic = f"smartcity/gw/{self.thing}/telemetry"

    def connect(self) -> None:
        try:
            self.client.connect(self.endpoint, 8883, keepalive=60)
            self.client.loop_start()
        except OSError as exc:
            print(f"{self.thing}: offline ({exc}); buffering")

    def _publish(self, payload: str) -> bool:
        if not self.client.is_connected():
            return False
        info = self.client.publish(self.topic, payload, qos=1)
        try:
            info.wait_for_publish(timeout=5)
        except (RuntimeError, ValueError):
            return False
        return info.is_published()

    def send(self, readings: list[dict[str, object]]) -> str:
        # Flush the offline buffer first, oldest first.
        if self.buffer.exists():
            pending = [ln for ln in self.buffer.read_text(encoding="utf-8").splitlines() if ln.strip()]
            left = [ln for ln in pending if not self._publish(ln)]
            if left:
                self.buffer.write_text("\n".join(left) + "\n", encoding="utf-8")
            else:
                self.buffer.unlink()
        payload = json.dumps({"readings": readings}, separators=(",", ":"))
        if self._publish(payload):
            return "sent"
        self.buffer.parent.mkdir(parents=True, exist_ok=True)
        with self.buffer.open("a", encoding="utf-8") as f:
            f.write(payload + "\n")
        return "buffered"

    def close(self) -> None:
        self.client.loop_stop()
        self.client.disconnect()


def fetch_sim_batches(api: str, after: int, timeout: float = 10) -> dict[str, object]:
    """One read of the simulator's gateway outbox: {"environment", "nextSeq", "running", "batches"}."""
    url = f"{api.rstrip('/')}/api/v1/simulator/gateway?after={after}&max=120"
    req = urllib.request.Request(url, headers={"Accept": "application/json", "User-Agent": "smartcity-edge-gateway"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read())


def run_from_sim(args: argparse.Namespace) -> int:
    """Publish the city simulator's readings, zone by zone, through each zone's own gateway."""
    gateways: dict[str, Gateway] = {}
    if not args.dry_run:
        if mqtt is None:
            print("pip install paho-mqtt", file=sys.stderr)
            return 1
        if not args.endpoint or not args.certs:
            print("--endpoint and --certs are needed unless --dry-run", file=sys.stderr)
            return 2
        gateways = {z.zone_id: Gateway(z.zone_id, args.endpoint, args.certs, args.buffer_dir) for z in ACCRA_ZONES}
        for g in gateways.values():
            g.connect()
        time.sleep(2)

    # Start from what the city is sending now, not the readings it kept from before this bridge started.
    after = int(fetch_sim_batches(args.from_sim, 2**31 - 1).get("nextSeq") or 0)
    totals = {"sent": 0, "buffered": 0, "readings": 0}
    was_running = None
    print(f"Reading the city from {args.from_sim}; Ctrl+C to stop.")
    try:
        while True:
            try:
                out = fetch_sim_batches(args.from_sim, after)
            except (urllib.error.URLError, TimeoutError, OSError, ValueError) as exc:
                print(f"API not reachable ({exc}); trying again")
                time.sleep(args.interval)
                continue
            if out.get("running") != was_running:
                was_running = out.get("running")
                print(f"City is {'running' if was_running else 'stopped'} ({out.get('environment')})")
            for batch in out.get("batches") or []:
                zone_id = str(batch["zoneId"])
                readings = list(batch["readings"])
                totals["readings"] += len(readings)
                if args.dry_run:
                    totals["sent"] += 1
                    continue
                gw = gateways.get(zone_id)
                if gw is None:
                    print(f"No gateway for zone {zone_id}; skipped")
                    continue
                totals[gw.send(readings)] += 1
            after = int(out.get("nextSeq") or after)
            if out.get("batches"):
                print(f"{'read (dry run)' if args.dry_run else 'published'} {totals}")
            time.sleep(args.interval)
    except KeyboardInterrupt:
        pass
    finally:
        for g in gateways.values():
            g.close()
    print(json.dumps(totals))
    return 0


def main() -> int:
    p = argparse.ArgumentParser(description="Accra edge gateways -> AWS IoT Core")
    p.add_argument("--endpoint")
    p.add_argument("--certs", type=Path)
    p.add_argument("--ticks", type=int, default=10)
    p.add_argument("--interval", type=float, default=5.0)
    p.add_argument("--buffer-dir", type=Path, default=Path("data/gateway_buffer"))
    p.add_argument("--seed", type=int, default=7)
    p.add_argument("--from-sim", metavar="API_URL", help="publish the city simulator's readings from this API")
    p.add_argument("--dry-run", action="store_true", help="with --from-sim: read and count, publish nothing")
    args = p.parse_args()
    if args.from_sim:
        if args.interval == 5.0:
            args.interval = 2.0  # keep up with the simulator's ticks
        return run_from_sim(args)
    if not args.endpoint or not args.certs:
        p.error("--endpoint and --certs are required")
    if mqtt is None:
        print("pip install paho-mqtt", file=sys.stderr)
        return 1

    gateways = {z.zone_id: Gateway(z.zone_id, args.endpoint, args.certs, args.buffer_dir) for z in ACCRA_ZONES}
    for g in gateways.values():
        g.connect()
    time.sleep(2)

    rng = np.random.default_rng(args.seed)
    totals = {"sent": 0, "buffered": 0}
    try:
        for tick in range(1, args.ticks + 1):
            for zone_id, readings in zone_batches(rng).items():
                totals[gateways[zone_id].send(readings)] += 1
            print(f"tick {tick}: {totals}")
            if tick < args.ticks:
                time.sleep(args.interval)
    finally:
        for g in gateways.values():
            g.close()
    print(json.dumps(totals))
    return 0


if __name__ == "__main__":
    sys.exit(main())
