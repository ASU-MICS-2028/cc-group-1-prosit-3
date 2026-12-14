/**
 * The eight pilot areas and a point inside each (the smart bin's spot), so a phone's location can be
 * matched to the nearest area. Distances are straight-line, which is enough to tell areas apart.
 */
export const ZONE_CENTRES: Record<string, { lat: number; lng: number }> = {
  MAKOLA: { lat: 5.5476, lng: -0.2072 },
  CIRCLE: { lat: 5.5698, lng: -0.2165 },
  MADINA: { lat: 5.6798, lng: -0.1669 },
  EAST_LEGON: { lat: 5.6358, lng: -0.1614 },
  OSU: { lat: 5.556, lng: -0.1816 },
  SPINTEX: { lat: 5.6327, lng: -0.1012 },
  AIRPORT: { lat: 5.6052, lng: -0.1718 },
  TEMA: { lat: 5.6698, lng: -0.0166 },
};

export const PILOT_ZONES = Object.keys(ZONE_CENTRES);

/** Kilometres between two points (haversine). */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = (d: number): number => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

/** The pilot area nearest to a point, and how far its centre is. */
export function nearestZone(lat: number, lng: number): { zoneId: string; km: number } {
  let best = { zoneId: 'EAST_LEGON', km: Number.POSITIVE_INFINITY };
  for (const [zoneId, c] of Object.entries(ZONE_CENTRES)) {
    const km = distanceKm({ lat, lng }, c);
    if (km < best.km) best = { zoneId, km };
  }
  return best;
}
