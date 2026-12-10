/**
 * Human names for the IDs the API returns (spec 7.2). Bernard is adding a
 * `displayName` field to the API (#33); until then the screens map IDs here.
 */

export interface Zone {
  id: string;
  name: string;
  short: string;
  lat: number;
  lng: number;
}

export const ZONES: Record<string, Zone> = {
  CIRCLE: {
    id: 'CIRCLE',
    name: 'Kwame Nkrumah Circle',
    short: 'Circle',
    lat: 5.5698,
    lng: -0.2165,
  },
  MAKOLA: { id: 'MAKOLA', name: 'Makola Market', short: 'Makola', lat: 5.5476, lng: -0.2072 },
  EAST_LEGON: {
    id: 'EAST_LEGON',
    name: 'East Legon',
    short: 'East Legon',
    lat: 5.6358,
    lng: -0.1614,
  },
  OSU: { id: 'OSU', name: 'Osu Oxford Street', short: 'Osu', lat: 5.556, lng: -0.1816 },
  MADINA: {
    id: 'MADINA',
    name: 'Madina Zongo Junction',
    short: 'Madina',
    lat: 5.6798,
    lng: -0.1669,
  },
  SPINTEX: { id: 'SPINTEX', name: 'Spintex Road', short: 'Spintex', lat: 5.6327, lng: -0.1012 },
  AIRPORT: {
    id: 'AIRPORT',
    name: 'Tetteh Quarshie',
    short: 'Tetteh Quarshie',
    lat: 5.6052,
    lng: -0.1718,
  },
  TEMA: { id: 'TEMA', name: 'Tema Motorway', short: 'Tema', lat: 5.6698, lng: -0.0166 },
};

export const ZONE_IDS = Object.keys(ZONES);

/** The middle of the pilot, for maps that show every area. */
export const ACCRA_CENTRE: [number, number] = [5.603, -0.165];

function titleCase(raw: string): string {
  return raw
    .toLowerCase()
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((w, i) => (i === 0 ? w[0].toUpperCase() + w.slice(1) : w))
    .join(' ');
}

export function zoneName(zoneId: string): string {
  return ZONES[zoneId]?.name ?? titleCase(zoneId);
}

/** `BIN_MAKOLA_001` -> "Makola Market, bin 1" */
export function binName(binId: string): string {
  const m = /^BIN_(.+)_(\d+)$/.exec(binId);
  if (!m) return titleCase(binId);
  return `${zoneName(m[1])}, bin ${Number(m[2])}`;
}

/** `FDR_EAST_LEGON` -> "East Legon feeder" */
export function feederName(feederId: string): string {
  const id = feederId.replace(/^FDR_/, '');
  return `${ZONES[id]?.short ?? titleCase(id)} feeder`;
}

export type StatusKind = 'good' | 'watch' | 'act' | 'unknown';

export const CONGESTION: Record<string, { word: string; kind: StatusKind }> = {
  SEVERE: { word: 'Jammed', kind: 'act' },
  HIGH: { word: 'Heavy', kind: 'watch' },
  MODERATE: { word: 'Slow', kind: 'watch' },
  FREE_FLOW: { word: 'Moving freely', kind: 'good' },
};

export function congestion(level: string): { word: string; kind: StatusKind } {
  return CONGESTION[level] ?? { word: 'No reading', kind: 'unknown' };
}

export type Tier = 'basic' | 'household_247' | 'commercial_247';

export const TIER_NAME: Record<Tier, string> = {
  basic: 'Community',
  household_247: 'Home, 24/7',
  commercial_247: 'Business, 24/7',
};

export function tierName(tier: string): string {
  return TIER_NAME[tier as Tier] ?? titleCase(tier);
}

/** Straight-line distance in km. */
export function distanceKm(a: [number, number], b: [number, number]): number {
  const R = 6371;
  const dLat = ((b[0] - a[0]) * Math.PI) / 180;
  const dLng = ((b[1] - a[1]) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a[0] * Math.PI) / 180) * Math.cos((b[0] * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

export function nearestZone(lat: number, lng: number): Zone {
  return Object.values(ZONES).reduce((best, z) =>
    distanceKm([lat, lng], [z.lat, z.lng]) < distanceKm([lat, lng], [best.lat, best.lng])
      ? z
      : best,
  );
}
