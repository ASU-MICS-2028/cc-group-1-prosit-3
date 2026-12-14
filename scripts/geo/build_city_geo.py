#!/usr/bin/env python3
"""Real Accra roads and buildings for the city simulator, built once and kept in the repo.

The simulator's places (eight areas and four drains) come from SimCatalog in
backend/SmartCityAccra.Api/Simulation/CityModel.cs, so there is one list of coordinates.
For each road link the 3D city draws, this script asks OSRM for the driving route between
the two places, and asks OpenStreetMap (Overpass) for the building footprints, streets and
coastline around them. It writes:

  data/geo/accra-routes.geojson    routes and places, for any GIS tool
  data/geo/accra-routes.kml        the same, for Google Earth and friends
  data/geo/osrm/<from>-<to>.json   each raw OSRM answer, reused on the next run
  frontend/overview-mf/src/geo/accra-city.json   compact, in metres, for the 3D view

Answers already saved are reused, so a normal run sends nothing. --refresh asks again.
The public OSRM and Overpass servers are shared and free: the script sends one request
at a time, waits between them, and only asks for what is missing.

Data (c) OpenStreetMap contributors, ODbL 1.0. Routes computed with OSRM (project-osrm.org).

    python scripts/geo/build_city_geo.py            # build from saved answers, fetch what is missing
    python scripts/geo/build_city_geo.py --refresh  # ask OSRM and OpenStreetMap again
    python scripts/geo/build_city_geo.py --offline  # places only, no network (the 3D view then uses stand-ins)
"""

from __future__ import annotations

import argparse
import json
import math
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CATALOG = ROOT / "backend/SmartCityAccra.Api/Simulation/CityModel.cs"
OUT_DIR = ROOT / "data/geo"
OSRM_DIR = OUT_DIR / "osrm"
OSM_DIR = OUT_DIR / "osm"
WEB_OUT = ROOT / "frontend/overview-mf/src/geo/accra-city.json"

OSRM = "https://router.project-osrm.org"
# The main Overpass server first, then two public mirrors when it is busy (502/504).
OVERPASS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
]
AGENT = "smartcity-accra-geo-build/1.0 (university course project; runs rarely)"
ATTRIBUTION = "Map data (c) OpenStreetMap contributors (ODbL). Routes by OSRM."

# The road links the 3D city draws (same as City3D.tsx and the flat map).
ROADS = [
    ("CIRCLE", "MAKOLA"), ("MAKOLA", "OSU"), ("CIRCLE", "AIRPORT"), ("OSU", "AIRPORT"), ("AIRPORT", "EAST_LEGON"),
    ("EAST_LEGON", "MADINA"), ("AIRPORT", "MADINA"), ("AIRPORT", "SPINTEX"), ("SPINTEX", "TEMA"), ("EAST_LEGON", "SPINTEX"),
]
AREA_RADIUS_M = 380   # buildings and streets kept around each area
MAX_BUILDINGS = 900   # per area, nearest first, to keep the page light
DRAIN_RADIUS_M = 160
STREET_TYPES = "motorway|motorway_link|trunk|trunk_link|primary|primary_link|secondary|secondary_link|tertiary|tertiary_link|residential|unclassified|service"


def read_places() -> list[dict]:
    """Areas and drains, straight from the simulator's own catalogue."""
    src = CATALOG.read_text(encoding="utf-8")
    zones = re.findall(r'new\("([A-Z_]+)", "([^"]+)", "([^"]+)", (-?\d+\.\d+), (-?\d+\.\d+), (?:true|false)', src)
    drains = re.findall(r'new\("([A-Z_]+)", "([^"]+)", "([A-Z_]+)", (-?\d+\.\d+), (-?\d+\.\d+), \d', src)
    places = [{"id": i, "name": n, "label": label, "kind": "area", "lat": float(la), "lng": float(lo)} for i, n, label, la, lo in zones]
    places += [{"id": i, "name": n, "area": a, "kind": "drain", "lat": float(la), "lng": float(lo)} for i, n, a, la, lo in drains]
    if len([p for p in places if p["kind"] == "area"]) != 8 or len([p for p in places if p["kind"] == "drain"]) != 4:
        sys.exit(f"Expected 8 areas and 4 drains in {CATALOG}, found {len(zones)} and {len(drains)}")
    return places


def get_json(url: str, data: bytes | None = None, tries: int = 4) -> dict:
    req = urllib.request.Request(url, data=data, headers={"User-Agent": AGENT, "Accept": "application/json"})
    for attempt in range(tries):
        try:
            with urllib.request.urlopen(req, timeout=120) as resp:
                return json.loads(resp.read())
        except Exception as exc:  # shared public servers: back off and retry
            if attempt == tries - 1:
                raise
            wait = 15 * (attempt + 1)
            print(f"  {exc}; trying again in {wait}s")
            time.sleep(wait)
    raise RuntimeError("unreachable")


def overpass_any(body: bytes) -> dict:
    """Ask each Overpass server in turn, a couple of times each, until one answers."""
    last: Exception | None = None
    for server in OVERPASS:
        try:
            return get_json(server, body, tries=2)
        except (OSError, ValueError) as exc:  # HTTP errors, timeouts, broken answers
            last = exc
            print(f"  {urllib.parse.urlparse(server).netloc} gave up ({exc}); trying the next server")
    raise RuntimeError(f"every Overpass server failed: {last}")


def cached(path: Path, refresh: bool, fetch) -> dict:
    if path.exists() and not refresh:
        return json.loads(path.read_text(encoding="utf-8"))
    path.parent.mkdir(parents=True, exist_ok=True)
    out = fetch()
    path.write_text(json.dumps(out, separators=(",", ":")), encoding="utf-8")
    time.sleep(2)  # be gentle with shared servers
    return out


def osrm_route(a: dict, b: dict, refresh: bool) -> dict:
    path = OSRM_DIR / f"{a['id'].lower()}-{b['id'].lower()}.json"
    url = (f"{OSRM}/route/v1/driving/{a['lng']},{a['lat']};{b['lng']},{b['lat']}"
           "?overview=full&geometries=geojson&steps=false&alternatives=false")
    print(f"route {a['id']} -> {b['id']}")
    data = cached(path, refresh, lambda: get_json(url))
    if data.get("code") != "Ok" or not data.get("routes"):
        sys.exit(f"OSRM had no route for {a['id']} -> {b['id']}: {data.get('code')}")
    return data


def overpass(name: str, query: str, refresh: bool) -> dict | None:
    """OpenStreetMap data around one place, or None (with a warning) if no server answered."""
    print(f"osm {name}")
    body = urllib.parse.urlencode({"data": query}).encode()
    try:
        return cached(OSM_DIR / f"{name}.json", refresh, lambda: overpass_any(body))
    except RuntimeError as exc:
        print(f"  WARNING: skipped {name} ({exc}). Run the script again later to fill it in.")
        return None


class Projection:
    """Local metres east (x) and south (z) of the city's middle. Under 0.1% off across 25 km."""

    def __init__(self, places: list[dict]):
        self.lat0 = sum(p["lat"] for p in places) / len(places)
        self.lng0 = sum(p["lng"] for p in places) / len(places)
        self.kx = 111_320 * math.cos(math.radians(self.lat0))
        self.ky = 110_574

    def xy(self, lng: float, lat: float) -> list[float]:
        return [round((lng - self.lng0) * self.kx, 1), round(-(lat - self.lat0) * self.ky, 1)]


def dist_m(a: tuple[float, float], b: tuple[float, float]) -> float:
    return math.hypot(a[0] - b[0], a[1] - b[1])


def height_m(tags: dict) -> float:
    for key in ("height", "building:height"):
        m = re.match(r"\s*(\d+(?:\.\d+)?)", str(tags.get(key, "")))
        if m:
            return min(250.0, float(m.group(1)))
    m = re.match(r"\s*(\d+)", str(tags.get("building:levels", "")))
    if m:
        return min(250.0, int(m.group(1)) * 3.2 + 1)
    return 0.0  # unknown: the 3D view picks a typical height for the kind of building


def to_kml(places: list[dict], routes: list[dict]) -> str:
    def esc(s: str) -> str:
        return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")

    out = ['<?xml version="1.0" encoding="UTF-8"?>', '<kml xmlns="http://www.opengis.net/kml/2.2"><Document>',
           "<name>Smart City Accra routes</name>", f"<description>{esc(ATTRIBUTION)}</description>",
           '<Style id="route"><LineStyle><color>ff2f7d13</color><width>4</width></LineStyle></Style>',
           '<Style id="area"><IconStyle><color>ffff6f1f</color></IconStyle></Style>',
           '<Style id="drain"><IconStyle><color>ffe07f3d</color></IconStyle></Style>', "<Folder><name>Places</name>"]
    for p in places:
        out.append(f'<Placemark><name>{esc(p["name"])}</name><styleUrl>#{p["kind"]}</styleUrl>'
                   f'<ExtendedData><Data name="id"><value>{p["id"]}</value></Data></ExtendedData>'
                   f'<Point><coordinates>{p["lng"]},{p["lat"]},0</coordinates></Point></Placemark>')
    out.append("</Folder><Folder><name>Routes</name>")
    for r in routes:
        coords = " ".join(f"{lng},{lat},0" for lng, lat in r["coords"])
        out.append(f'<Placemark><name>{r["from"]} to {r["to"]}</name><styleUrl>#route</styleUrl>'
                   f'<description>{r["distance_m"] / 1000:.1f} km, about {r["duration_s"] / 60:.0f} min with no traffic</description>'
                   f"<LineString><tessellate>1</tessellate><coordinates>{coords}</coordinates></LineString></Placemark>")
    out.append("</Folder></Document></kml>")
    return "\n".join(out) + "\n"


def write_web(proj: Projection, places: list[dict], routes: list[dict], buildings: list[dict],
              streets: list[dict], coast: list, built: bool) -> None:
    """The compact file the 3D view loads: everything in metres from the city's middle."""
    web = {
        "built": built,
        "attribution": ATTRIBUTION if built else "",
        "origin": {"lat": round(proj.lat0, 6), "lng": round(proj.lng0, 6)},
        "places": [{**{k: v for k, v in p.items() if k not in ("lat", "lng", "snapped")},
                    "xz": proj.xy(p["lng"], p["lat"]),
                    "roadXz": proj.xy(p["snapped"]["lng"], p["snapped"]["lat"]) if "snapped" in p else None}
                   for p in places],
        "routes": [{"from": r["from"], "to": r["to"], "distanceM": r["distance_m"], "durationS": r["duration_s"],
                    "pts": [proj.xy(x, y) for x, y in r["coords"]]} for r in routes],
        "buildings": [{"fp": b["fp"], "h": b["h"], "kind": b["kind"]} for b in buildings],
        "streets": streets,
        "coast": coast,
    }
    WEB_OUT.parent.mkdir(parents=True, exist_ok=True)
    WEB_OUT.write_text(json.dumps(web, separators=(",", ":")) + "\n", encoding="utf-8")


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--refresh", action="store_true", help="ask OSRM and OpenStreetMap again instead of reusing saved answers")
    ap.add_argument("--offline", action="store_true", help="write the places only, without asking any server")
    args = ap.parse_args()

    places = read_places()
    by_id = {p["id"]: p for p in places}
    proj = Projection([p for p in places if p["kind"] == "area"])
    if args.offline:
        write_web(proj, places, [], [], [], [], built=False)
        return 0

    # 1. Routes between areas, from OSRM.
    routes = []
    for a, b in ROADS:
        data = osrm_route(by_id[a], by_id[b], args.refresh)
        r = data["routes"][0]
        routes.append({"from": a, "to": b, "distance_m": round(r["distance"]), "duration_s": round(r["duration"]),
                       "coords": [[round(x, 6), round(y, 6)] for x, y in r["geometry"]["coordinates"]]})
        snapped = data["waypoints"]
        for wp, pid in zip(snapped, (a, b)):
            by_id[pid]["snapped"] = {"lng": round(wp["location"][0], 6), "lat": round(wp["location"][1], 6),
                                     "road": wp.get("name") or "", "moved_m": round(wp.get("distance", 0))}

    # 2. Buildings and streets around each area and drain, from OpenStreetMap.
    buildings: list[dict] = []
    streets: list[dict] = []
    seen: set[int] = set()
    skipped: list[str] = []
    for p in places:
        radius = AREA_RADIUS_M if p["kind"] == "area" else DRAIN_RADIUS_M
        q = (f'[out:json][timeout:90];(way["building"](around:{radius},{p["lat"]},{p["lng"]});'
             f'way["highway"~"^({STREET_TYPES})$"](around:{radius},{p["lat"]},{p["lng"]}););out tags geom;')
        osm = overpass(p["id"].lower(), q, args.refresh)
        if osm is None:
            skipped.append(p["id"])
            continue
        centre = proj.xy(p["lng"], p["lat"])
        found = []
        for el in osm.get("elements", []):
            if el.get("type") != "way" or el["id"] in seen or "geometry" not in el:
                continue
            tags = el.get("tags", {})
            pts = [proj.xy(g["lon"], g["lat"]) for g in el["geometry"]]
            if "building" in tags and len(pts) >= 4:
                if pts[0] == pts[-1]:
                    pts = pts[:-1]
                cx = sum(x for x, _ in pts) / len(pts)
                cz = sum(z for _, z in pts) / len(pts)
                found.append((dist_m((cx, cz), tuple(centre)), {"id": el["id"], "fp": pts, "h": height_m(tags),
                                                              "kind": tags.get("building", "yes")}))
            elif "highway" in tags:
                seen.add(el["id"])
                streets.append({"kind": tags["highway"], "name": tags.get("name", ""), "pts": pts})
        found.sort(key=lambda t: t[0])
        for _, b in found[:MAX_BUILDINGS]:
            seen.add(b["id"])
            buildings.append({"fp": b["fp"], "h": b["h"], "kind": b["kind"], "area": p["id"]})

    # 3. The coast, so the sea sits where it really is.
    lats = [p["lat"] for p in places]
    lngs = [p["lng"] for p in places]
    bbox = f"{min(lats) - 0.06},{min(lngs) - 0.06},{max(lats) + 0.04},{max(lngs) + 0.06}"
    coast_osm = overpass("coastline", f'[out:json][timeout:90];way["natural"="coastline"]({bbox});out geom;', args.refresh)
    if coast_osm is None:
        skipped.append("coastline")
    coast = [[proj.xy(g["lon"], g["lat"]) for g in el["geometry"]] for el in (coast_osm or {}).get("elements", []) if "geometry" in el]

    # 4. Write the shared formats and the compact file for the 3D view.
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    features = [{"type": "Feature", "geometry": {"type": "Point", "coordinates": [p["lng"], p["lat"]]},
                 "properties": {k: v for k, v in p.items() if k not in ("lat", "lng")}} for p in places]
    features += [{"type": "Feature", "geometry": {"type": "LineString", "coordinates": r["coords"]},
                  "properties": {"from": r["from"], "to": r["to"], "distance_m": r["distance_m"], "duration_s": r["duration_s"]}}
                 for r in routes]
    geojson = {"type": "FeatureCollection", "attribution": ATTRIBUTION, "features": features}
    (OUT_DIR / "accra-routes.geojson").write_text(json.dumps(geojson, indent=1) + "\n", encoding="utf-8")
    (OUT_DIR / "accra-routes.kml").write_text(to_kml(places, routes), encoding="utf-8")

    write_web(proj, places, routes, buildings, streets, coast, built=True)
    km = sum(r["distance_m"] for r in routes) / 1000
    print(f"{len(routes)} routes ({km:.1f} km), {len(buildings)} buildings, {len(streets)} streets, "
          f"{len(coast)} coast pieces -> {WEB_OUT.relative_to(ROOT)} ({WEB_OUT.stat().st_size // 1024} KB)")
    if skipped:
        print(f"OpenStreetMap was busy for: {', '.join(skipped)}. Everything else was written; "
              "run the script again later and it only asks for these.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
