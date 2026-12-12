/** Where each pilot bin stands (the API identifies bins by zone). */
export const BIN_PLACE: Record<string, string> = {
  MAKOLA: 'Makola Market',
  CIRCLE: 'Kwame Nkrumah Circle',
  MADINA: 'Madina Zongo Junction',
  TEMA: 'Tema Station',
  OSU: 'Osu Oxford Street',
  EAST_LEGON: 'East Legon, Lagos Avenue',
  SPINTEX: 'Spintex Road',
  AIRPORT: 'Airport Residential',
};
export const binPlace = (zoneId: string): string => BIN_PLACE[zoneId] ?? zoneId;

export const TIER_LABEL: Record<string, string> = {
  commercial_247: 'Commercial 24/7',
  household_247: 'Household 24/7',
  basic: 'Basic',
};
export const tierLabel = (tier: string): string => TIER_LABEL[tier] ?? tier;

export const fullIn = (hours: number): string => {
  if (hours <= 0) return 'Full now';
  if (hours < 1) return `${Math.round(hours * 60)} min`;
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  return m ? `${h} h ${m} min` : `${h} h`;
};

export const fillColor = (pct: number): string => (pct >= 90 ? '#B0122A' : pct >= 75 ? '#C77700' : '#13703A');
