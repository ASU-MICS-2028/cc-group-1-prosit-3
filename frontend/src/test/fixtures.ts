import type {
  DispatchPlan,
  EnergyFeederState,
  SmartBin,
  SubscriptionRecord,
  TrafficCorridorState,
} from '../types/smartCity';

/** Shaped like the API's seed data (EfSmartCityStore). */
const recent = (): string => new Date(Date.now() - 4 * 60_000).toISOString();

const BIN_ROWS: [string, number, number, number][] = [
  ['MAKOLA', 5.5476, -0.2072, 91.5],
  ['CIRCLE', 5.5701, -0.2163, 86],
  ['MADINA', 5.6806, -0.1659, 82.4],
  ['TEMA', 5.6346, -0.1002, 80.5],
  ['OSU', 5.556, -0.1816, 74.2],
  ['EAST_LEGON', 5.6353, -0.1569, 48],
  ['SPINTEX', 5.6262, -0.1193, 36.5],
  ['AIRPORT', 5.6052, -0.1718, 29],
];

export function bins(): SmartBin[] {
  return BIN_ROWS.map(([zoneId, lat, lng, fillPct]) => ({
    binId: `BIN_${zoneId}_001`,
    zoneId,
    lat,
    lng,
    subscriberTier: 'household_247',
    fillPct,
    fillVelocityPerHr: 3.2,
    hoursToFull: (100 - fillPct) / 3.2,
    batteryPct: 82,
    lastUpdatedUtc: recent(),
  }));
}

export function dispatch(): DispatchPlan {
  const full = bins().filter((b) => b.fillPct >= 80);
  return {
    generatedAtUtc: recent(),
    totalBinsMonitored: 8,
    priorityStopsCount: full.length,
    estimatedDistanceSavedPct: 18,
    stops: full.map((b, i) => ({
      priorityRank: i + 1,
      binId: b.binId,
      zoneId: b.zoneId,
      lat: b.lat,
      lng: b.lng,
      fillPct: b.fillPct,
      corridorSpeedKmh: 20 + i * 5,
      priorityScore: 1 - i * 0.1,
    })),
  };
}

const COR: [string, string, number, number, TrafficCorridorState['congestionLevel'], number][] = [
  ['CIRCLE', 'Kwame Nkrumah Circle', 112, 15, 'SEVERE', 66],
  ['MAKOLA', 'Makola Central Corridor', 94, 21, 'HIGH', 60],
  ['MADINA', 'Madina Zongo Junction', 85, 25, 'MODERATE', 58],
  ['AIRPORT', 'Tetteh Quarshie Interchange', 76, 30, 'MODERATE', 52],
  ['SPINTEX', 'Spintex Road', 64, 35, 'FREE_FLOW', 48],
  ['OSU', 'Osu Oxford Street', 58, 38, 'FREE_FLOW', 46],
  ['TEMA', 'Tema Motorway', 48, 44, 'FREE_FLOW', 45],
  ['EAST_LEGON', 'East Legon Pilot Corridor', 34, 50, 'FREE_FLOW', 45],
];

export function traffic(): TrafficCorridorState[] {
  return COR.map(([zoneId, corridorName, n, speed, congestionLevel, green]) => ({
    zoneId,
    corridorName,
    estimatedVehicleCount: n,
    estimatedSpeedKmh: speed,
    congestionLevel,
    recommendedGreenSplitSec: green,
  }));
}

export function energy(): EnergyFeederState[] {
  return [
    {
      feederId: 'FDR_MAKOLA',
      zoneId: 'MAKOLA',
      measuredKw: 13.2,
      estimatedKw: 23.8,
      estimatedVoltageV: 209.8,
      normalizedResidual: 5.1,
      lossOrFaultDetected: true,
    },
    {
      feederId: 'FDR_MADINA',
      zoneId: 'MADINA',
      measuredKw: 12.6,
      estimatedKw: 20.9,
      estimatedVoltageV: 214,
      normalizedResidual: 4.1,
      lossOrFaultDetected: true,
    },
    {
      feederId: 'FDR_OSU',
      zoneId: 'OSU',
      measuredKw: 10.1,
      estimatedKw: 10.4,
      estimatedVoltageV: 228,
      normalizedResidual: 0.4,
      lossOrFaultDetected: false,
    },
  ];
}

export function subscriptions(): SubscriptionRecord[] {
  return [];
}
