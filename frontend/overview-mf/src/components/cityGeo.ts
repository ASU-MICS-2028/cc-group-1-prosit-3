/*
 * Real-world layout for the 3D city: everything in metres, east (x) and south (z) of the city's
 * middle, so sizes and distances are true to life. Routes, buildings, streets and the coast come
 * from data/geo (built by scripts/geo/build_city_geo.py from OSRM and OpenStreetMap). Until that
 * file is built, the view falls back to straight links and stand-in buildings, and says so.
 */

export type XZ = [number, number];

export interface GeoPlace {
  id: string;
  name: string;
  kind: 'area' | 'drain' | string;
  xz: XZ;
  roadXz: XZ | null;
}
export interface GeoRoute {
  from: string;
  to: string;
  distanceM: number;
  durationS: number;
  pts: XZ[];
}
export interface GeoBuilding {
  fp: XZ[];
  h: number;
  kind: string;
}
export interface GeoStreet {
  kind: string;
  name: string;
  pts: XZ[];
}
export interface CityGeoFile {
  built: boolean;
  attribution: string;
  origin: { lat: number; lng: number };
  places: GeoPlace[];
  routes: GeoRoute[];
  buildings: GeoBuilding[];
  streets: GeoStreet[];
  coast: XZ[][];
}

// The road links the simulator models (same list as the flat map and the build script).
export const ROADS: Array<[string, string]> = [
  ['CIRCLE', 'MAKOLA'], ['MAKOLA', 'OSU'], ['CIRCLE', 'AIRPORT'], ['OSU', 'AIRPORT'], ['AIRPORT', 'EAST_LEGON'],
  ['EAST_LEGON', 'MADINA'], ['AIRPORT', 'MADINA'], ['AIRPORT', 'SPINTEX'], ['SPINTEX', 'TEMA'], ['EAST_LEGON', 'SPINTEX'],
];

/** Same projection as the build script, so a place from the API lands where the map data puts it. */
export class Projection {
  readonly kx: number;
  readonly ky = 110_574;

  constructor(readonly lat0: number, readonly lng0: number) {
    this.kx = 111_320 * Math.cos((lat0 * Math.PI) / 180);
  }

  static around(points: Array<{ lat: number; lng: number }>): Projection {
    const n = points.length || 1;
    return new Projection(points.reduce((s, p) => s + p.lat, 0) / n, points.reduce((s, p) => s + p.lng, 0) / n);
  }

  xz(lat: number, lng: number): XZ {
    return [(lng - this.lng0) * this.kx, -(lat - this.lat0) * this.ky];
  }
}

/** A path along a polyline, with the distance covered at each point, for placing things on it. */
export class Path {
  readonly cum: number[] = [0];
  readonly length: number;

  constructor(readonly pts: XZ[]) {
    for (let i = 1; i < pts.length; i++) this.cum.push(this.cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    this.length = this.cum[this.cum.length - 1] || 1;
  }

  /** Position and heading (radians, 0 = +z) at distance s along the path. */
  at(s: number, out: { x: number; z: number; heading: number }): void {
    const d = Math.min(Math.max(s, 0), this.length);
    let lo = 0;
    let hi = this.cum.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (this.cum[mid] <= d) lo = mid;
      else hi = mid;
    }
    const a = this.pts[lo];
    const b = this.pts[Math.min(hi, this.pts.length - 1)];
    const seg = this.cum[hi] - this.cum[lo] || 1;
    const k = (d - this.cum[lo]) / seg;
    out.x = a[0] + (b[0] - a[0]) * k;
    out.z = a[1] + (b[1] - a[1]) * k;
    out.heading = Math.atan2(b[0] - a[0], b[1] - a[1]);
  }

  reversed(): Path {
    return new Path([...this.pts].reverse());
  }
}

/** The road network: one path per link, real when the map data is built, straight otherwise. */
export function buildRoutes(geo: CityGeoFile, placeXz: Map<string, XZ>): Array<{ from: string; to: string; path: Path; real: boolean }> {
  return ROADS.map(([a, b]) => {
    const r = geo.routes.find((x) => (x.from === a && x.to === b) || (x.from === b && x.to === a));
    if (r && r.pts.length > 1) {
      const pts = r.from === a ? r.pts : [...r.pts].reverse();
      return { from: a, to: b, path: new Path(pts), real: true };
    }
    return { from: a, to: b, path: new Path([placeXz.get(a) ?? [0, 0], placeXz.get(b) ?? [0, 0]]), real: false };
  });
}

/** Shortest way between two areas along the links (for the truck), as one path. */
export function pathBetween(routes: ReturnType<typeof buildRoutes>, from: string, to: string): Path | null {
  if (from === to) return null;
  const dist = new Map<string, number>([[from, 0]]);
  const prev = new Map<string, { node: string; route: number }>();
  const open = new Set([from]);
  while (open.size) {
    let cur = '';
    let best = Infinity;
    open.forEach((n) => {
      const d = dist.get(n) ?? Infinity;
      if (d < best) {
        best = d;
        cur = n;
      }
    });
    open.delete(cur);
    if (cur === to) break;
    routes.forEach((r, i) => {
      const next = r.from === cur ? r.to : r.to === cur ? r.from : null;
      if (!next) return;
      const d = best + r.path.length;
      if (d < (dist.get(next) ?? Infinity)) {
        dist.set(next, d);
        prev.set(next, { node: cur, route: i });
        open.add(next);
      }
    });
  }
  if (!prev.has(to)) return null;
  const legs: XZ[][] = [];
  let n = to;
  while (n !== from) {
    const p = prev.get(n)!;
    const r = routes[p.route];
    legs.unshift(r.from === p.node ? r.path.pts : [...r.path.pts].reverse());
    n = p.node;
  }
  return new Path(legs.flatMap((l, i) => (i === 0 ? l : l.slice(1))));
}

/** Seeded random numbers, so stand-ins look the same on every load. */
export function rand(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

// How built-up each area is when the real footprints are not there yet: towers at Airport City and
// the centre, low homes in East Legon and Madina. Sizes are real metres.
const STANDIN: Record<string, { count: number; tall: number }> = {
  CIRCLE: { count: 160, tall: 26 }, MAKOLA: { count: 200, tall: 14 }, OSU: { count: 150, tall: 18 },
  AIRPORT: { count: 110, tall: 48 }, EAST_LEGON: { count: 140, tall: 8 }, MADINA: { count: 170, tall: 9 },
  SPINTEX: { count: 110, tall: 14 }, TEMA: { count: 110, tall: 15 },
};

/** Box footprints around each area, kept off the road links. Only used before the map data is built. */
export function standInBuildings(placeXz: Map<string, XZ>, routes: ReturnType<typeof buildRoutes>): GeoBuilding[] {
  const out: GeoBuilding[] = [];
  const near = (x: number, z: number): boolean =>
    routes.some(({ path }) => {
      for (let i = 1; i < path.pts.length; i++) {
        const [ax, az] = path.pts[i - 1];
        const [bx, bz] = path.pts[i];
        const dx = bx - ax;
        const dz = bz - az;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
        if (Math.hypot(x - (ax + dx * t), z - (az + dz * t)) < 28) return true;
      }
      return false;
    });
  Object.entries(STANDIN).forEach(([id, d]) => {
    const c = placeXz.get(id);
    if (!c) return;
    const r = rand(id);
    for (let i = 0, tries = 0; i < d.count && tries < d.count * 4; tries++) {
      const a = r() * Math.PI * 2;
      const dist = 40 + Math.sqrt(r()) * 380;
      const x = c[0] + Math.cos(a) * dist;
      const z = c[1] + Math.sin(a) * dist;
      if (near(x, z)) continue;
      const w = 9 + r() * 18;
      const l = 9 + r() * 22;
      const rot = r() * Math.PI;
      const cs = Math.cos(rot);
      const sn = Math.sin(rot);
      const fp: XZ[] = ([[-w, -l], [w, -l], [w, l], [-w, l]] as XZ[]).map(([px, pz]) => [x + (px * cs - pz * sn) / 2, z + (px * sn + pz * cs) / 2]);
      const nearCentre = 1 - dist / 420;
      out.push({ fp, h: 3.5 + r() * d.tall * (0.3 + nearCentre), kind: 'standin' });
      i++;
    }
  });
  return out;
}

/** A height for buildings OpenStreetMap gives none for, from what kind of building it is. */
export function typicalHeight(b: GeoBuilding, r: () => number): number {
  if (b.h > 0) return b.h;
  switch (b.kind) {
    case 'house': case 'detached': case 'bungalow': case 'hut': case 'shed': case 'garage': case 'roof': return 3.5 + r() * 3;
    case 'apartments': case 'residential': return 7 + r() * 9;
    case 'commercial': case 'retail': case 'office': return 7 + r() * 12;
    case 'hotel': return 14 + r() * 20;
    case 'church': case 'mosque': return 9 + r() * 6;
    case 'industrial': case 'warehouse': return 7 + r() * 5;
    default: return 3.5 + r() * 5;
  }
}

/** The sea as one shape: the longest stretch of coast, closed off far to the south. */
export function seaOutline(coast: XZ[][]): XZ[] | null {
  if (!coast.length) return null;
  // Join pieces that touch end to start into chains.
  const pieces = coast.map((c) => [...c]);
  const key = (p: XZ): string => `${Math.round(p[0])},${Math.round(p[1])}`;
  let joined = true;
  while (joined) {
    joined = false;
    for (let i = 0; i < pieces.length && !joined; i++) {
      for (let j = 0; j < pieces.length && !joined; j++) {
        if (i !== j && key(pieces[i][pieces[i].length - 1]) === key(pieces[j][0])) {
          pieces[i] = pieces[i].concat(pieces[j].slice(1));
          pieces.splice(j, 1);
          joined = true;
        }
      }
    }
  }
  const span = (c: XZ[]): number => Math.max(...c.map((p) => p[0])) - Math.min(...c.map((p) => p[0]));
  const main = pieces.sort((a, b) => span(b) - span(a))[0];
  const raw = main[0][0] <= main[main.length - 1][0] ? main : [...main].reverse(); // west to east
  // Keep only points that move east, so loops like Tema harbour's breakwaters can't fold the sea over itself.
  const line: XZ[] = [];
  raw.forEach((p) => {
    if (!line.length || p[0] > line[line.length - 1][0]) line.push(p);
  });
  const south = Math.max(...line.map((p) => p[1])) + 40_000;
  return [[line[0][0] - 40_000, line[0][1]], ...line, [line[line.length - 1][0] + 40_000, line[line.length - 1][1]], [line[line.length - 1][0] + 40_000, south], [line[0][0] - 40_000, south]];
}
