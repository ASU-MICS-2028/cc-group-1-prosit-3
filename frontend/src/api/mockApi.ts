/**
 * Stand-ins for the endpoints in issue #33 (air, alerts, reports, decisions,
 * SDG 11, open data). Each function has the shape the real endpoint will have,
 * so swapping in `fetch` later touches only this file. Anything a person
 * changes (a report, an accepted suggestion) is kept on this device.
 *
 * Alerts are built from the live waste, traffic and energy endpoints, plus a
 * few for systems the API doesn't cover yet (air, water and flooding).
 */
import { binName, distanceKm, feederName, zoneName, ZONES, congestion } from '../lib/names';
import { BIN_FULL_AT } from '../lib/status';
import { load, save } from '../lib/storage';
import type {
  AirForecast,
  AirStation,
  AlertStatus,
  CitizenReport,
  CityAlert,
  Classification,
  Dataset,
  Decision,
  NearbyReports,
  NewReport,
  ReportCategory,
  SdgDashboard,
  TrafficHourRow,
} from '../types/redesign';
import type { EnergyFeederState, SmartBin, TrafficCorridorState } from '../types/smartCity';
import { smartCityApi } from './smartCityApi';

const wait = (ms = 250): Promise<void> => new Promise((r) => setTimeout(r, ms));
const minsAgo = (m: number, now = Date.now()): string => new Date(now - m * 60_000).toISOString();

/* ---------------- Air ---------------- */

export const AIR_STATIONS: AirStation[] = [
  {
    stationId: 'AIR_AMERICAN_HOUSE',
    displayName: 'American House station',
    zoneId: 'EAST_LEGON',
    lat: 5.638,
    lng: -0.156,
  },
  {
    stationId: 'AIR_CIRCLE',
    displayName: 'Kwame Nkrumah Circle station',
    zoneId: 'CIRCLE',
    lat: 5.57,
    lng: -0.216,
  },
  {
    stationId: 'AIR_KANESHIE',
    displayName: 'Kaneshie Market station',
    zoneId: 'CIRCLE',
    lat: 5.566,
    lng: -0.236,
  },
  {
    stationId: 'AIR_TETTEH_QUARSHIE',
    displayName: 'Tetteh Quarshie station',
    zoneId: 'AIRPORT',
    lat: 5.606,
    lng: -0.172,
  },
  {
    stationId: 'AIR_MADINA',
    displayName: 'Madina station',
    zoneId: 'MADINA',
    lat: 5.679,
    lng: -0.168,
  },
  { stationId: 'AIR_OSU', displayName: 'Osu station', zoneId: 'OSU', lat: 5.557, lng: -0.181 },
];

/** Beyond this, a station's forecast isn't fair for a place, so we don't show one. */
export const AIR_MAX_KM = 5;

const STATION_OFFSET: Record<string, number> = {
  AIR_AMERICAN_HOUSE: 0,
  AIR_CIRCLE: 44,
  AIR_KANESHIE: 30,
  AIR_TETTEH_QUARSHIE: 6,
  AIR_MADINA: 10,
  AIR_OSU: 4,
};

function aqiAt(hoursFromNow: number, now: Date, offset: number): number {
  const t = (now.getHours() + hoursFromNow + 48) % 24;
  const base = 62 + 10 * (Math.max(hoursFromNow, 0) / 48);
  const harmattan = (hoursFromNow > 18 ? 28 : 12) * Math.exp(-((t - 15) ** 2) / 10);
  const morning = 10 * Math.exp(-((t - 7.5) ** 2) / 4);
  const night = -10 * Math.exp(-((t - 3) ** 2) / 8);
  return Math.max(5, Math.round(base + harmattan + morning + night + offset));
}

export function nearestStation(lat: number, lng: number): { station: AirStation; km: number } {
  let best = AIR_STATIONS[0];
  for (const s of AIR_STATIONS) {
    if (distanceKm([lat, lng], [s.lat, s.lng]) < distanceKm([lat, lng], [best.lat, best.lng]))
      best = s;
  }
  return { station: best, km: distanceKm([lat, lng], [best.lat, best.lng]) };
}

export const airApi = {
  /** GET /api/v1/air/forecast?station= : 6 hours measured, 48 hours forecast. */
  async forecastNear(lat: number, lng: number): Promise<AirForecast> {
    await wait();
    const { station, km } = nearestStation(lat, lng);
    const now = new Date();
    now.setMinutes(0, 0, 0);
    const offset = STATION_OFFSET[station.stationId] ?? 0;
    const points = [];
    for (let h = -6; h <= 48; h += 1) {
      const aqi = aqiAt(h, now, offset);
      const spread = h <= 0 ? 0 : 4 + h * 0.25;
      points.push({
        hourUtc: new Date(now.getTime() + h * 3_600_000).toISOString(),
        aqi,
        aqiLow: Math.round(aqi - spread),
        aqiHigh: Math.round(aqi + spread),
        measured: h <= 0,
      });
    }
    return { station, distanceKm: km, generatedAtUtc: minsAgo(12), points };
  },
  async current(): Promise<{ station: AirStation; aqi: number }[]> {
    await wait(120);
    const now = new Date();
    return AIR_STATIONS.map((s) => ({
      station: s,
      aqi: aqiAt(0, now, STATION_OFFSET[s.stationId] ?? 0),
    }));
  },
};

/* ---------------- Decisions (explainable AI log) ---------------- */

const DECISIONS_KEY = 'mock:decisions';

function seedDecisions(): Decision[] {
  const rows: [
    number,
    Decision['system'],
    string,
    string,
    string,
    Decision['response'],
    string,
    string,
    string,
  ][] = [
    [
      6,
      'Traffic',
      'Kwame Nkrumah Circle green 45 s → 66 s',
      '112 vehicles, 15 km/h',
      'Traffic forecast 1.4.0',
      'changed',
      'Changed to 60 s',
      'Akosua Mensah',
      'Long queue of people crossing to the market; 60 s keeps their gap',
    ],
    [
      17,
      'Waste',
      'Add 2 Kaneshie stops to the Makola truck',
      'Bins 86% and 82% full',
      'Bin fill forecast 0.9.2',
      'accepted',
      'Accepted',
      'Ama Owusu',
      '',
    ],
    [
      32,
      'Energy',
      'Flag Makola feeder for inspection',
      'Estimated 23.8 kW, metered 13.2 kW for 6 h',
      'Energy estimator 2.1',
      'accepted',
      'Accepted',
      'Esi Quaye',
      'Work order created',
    ],
    [
      60,
      'Traffic',
      'Makola Central Corridor green 45 s → 60 s',
      '94 vehicles, 21 km/h',
      'Traffic forecast 1.4.0',
      'accepted',
      'Accepted',
      'Akosua Mensah',
      '',
    ],
    [
      74,
      'Air',
      'Send health advice to Kaneshie residents',
      'Reading 112 at Circle station',
      'Air forecast 0.6.0',
      'overridden',
      'Overridden: not sent',
      'Kofi Asante',
      'Station was cleaned at 09:30; waiting for the next hourly reading',
    ],
    [
      101,
      'Reports',
      'Send blocked drain report to AMA Waste',
      'Text and photo, 92% sure',
      'Complaint classifier 0.4.0',
      'auto',
      'Accepted automatically',
      'Rule: over 90% sure',
      '',
    ],
    [
      127,
      'Traffic',
      'Tetteh Quarshie green 45 s → 52 s',
      '76 vehicles, 30 km/h',
      'Traffic forecast 1.4.0',
      'accepted',
      'Accepted',
      'Akosua Mensah',
      '',
    ],
    [
      152,
      'Energy',
      'Flag Madina feeder for inspection',
      'Estimated 20.9 kW, metered 12.6 kW',
      'Energy estimator 2.1',
      'overridden',
      'Overridden: keep watching',
      'Esi Quaye',
      'Matches the ECG maintenance notice for Madina this morning',
    ],
    [
      177,
      'Waste',
      'Dispatch route for the Makola truck, 6 stops',
      '4 bins over 80%',
      'Route planner 1.2',
      'accepted',
      'Accepted',
      'Ama Owusu',
      '',
    ],
    [
      202,
      'Traffic',
      'Spintex Road green 45 s → 48 s',
      'Counter offline since 07:40',
      'Traffic forecast 1.4.0',
      'kept',
      'Overridden: kept 45 s',
      'Akosua Mensah',
      'No live count; road works at Flower Pot',
    ],
    [
      240,
      'Waste',
      'Collect Osu bins before 10:00',
      'Osu bin 74% full, filling 4% an hour',
      'Bin fill forecast 0.9.2',
      'accepted',
      'Accepted',
      'Ama Owusu',
      '',
    ],
    [
      300,
      'Air',
      'Send health advice to Circle residents',
      'Forecast 118 tomorrow 15:00',
      'Air forecast 0.6.0',
      'accepted',
      'Accepted',
      'Kofi Asante',
      '',
    ],
  ];
  const now = Date.now();
  return rows.map(
    ([m, system, suggestion, inputs, model, response, responseText, by, reason], i) => ({
      decisionId: `DEC-${String(4600 - i).padStart(6, '0')}`,
      atUtc: minsAgo(m, now),
      system,
      suggestion,
      inputs,
      model,
      response,
      responseText,
      by,
      reason,
    }),
  );
}

function decisions(): Decision[] {
  const stored = load<Decision[] | null>(DECISIONS_KEY, null);
  if (stored) return stored;
  const seeded = seedDecisions();
  save(DECISIONS_KEY, seeded);
  return seeded;
}

export const decisionsApi = {
  /** GET /api/v1/decisions */
  async list(): Promise<Decision[]> {
    await wait();
    return [...decisions()].sort((a, b) => b.atUtc.localeCompare(a.atUtc));
  },
  /** POST /api/v1/decisions/{id} */
  async record(d: Omit<Decision, 'decisionId' | 'atUtc'>): Promise<Decision> {
    await wait(150);
    const all = decisions();
    const row: Decision = {
      ...d,
      decisionId: `DEC-${String(4601 + all.length).padStart(6, '0')}`,
      atUtc: new Date().toISOString(),
    };
    save(DECISIONS_KEY, [row, ...all]);
    return row;
  },
};

/* ---------------- Traffic green times ---------------- */

const GREENS_KEY = 'mock:greens';
export const DEFAULT_GREEN_SEC = 45;

export const trafficApi = {
  /** Green time now running at each corridor (the API only has the suggestion today). */
  greens(): Record<string, number> {
    return load<Record<string, number>>(GREENS_KEY, {});
  },
  greenFor(zoneId: string): number {
    return this.greens()[zoneId] ?? DEFAULT_GREEN_SEC;
  },
  async setGreen(zoneId: string, sec: number): Promise<void> {
    await wait(150);
    save(GREENS_KEY, { ...this.greens(), [zoneId]: sec });
  },
  /** Speed by hour, today and the same day last week (05:00 to 22:00). */
  speedByHour(
    currentSpeed: number,
    now = new Date(),
  ): { hour: number; today: number | null; forecast: number | null; lastWeek: number }[] {
    const shape = (h: number): number =>
      38 -
      20 * Math.exp(-((h - 8) ** 2) / 6) -
      16 * Math.exp(-((h - 17.5) ** 2) / 5) -
      12 * Math.exp(-((h - 12) ** 2) / 8);
    const nowH = now.getHours() + now.getMinutes() / 60;
    const gap = shape(Math.min(Math.max(nowH, 5), 22)) - currentSpeed;
    const out = [];
    for (let h = 5; h <= 22; h += 1) {
      const lw = Math.max(5, shape(h));
      const td = Math.max(5, shape(h) - gap);
      out.push({
        hour: h,
        today: h <= nowH ? td : null,
        forecast: h >= Math.floor(nowH) ? td : null,
        lastWeek: lw,
      });
    }
    return out;
  },
};

/* ---------------- Alerts ---------------- */

const ALERT_STATE_KEY = 'mock:alertState';
type AlertOverlay = Record<
  string,
  {
    status?: AlertStatus;
    assignee?: string | null;
    acknowledgedBy?: string;
    acknowledgedAtUtc?: string;
  }
>;

const DEFAULT_ASSIGNEE: Record<string, string> = {
  Waste: 'Kwabena Boateng',
  Traffic: 'Akosua Mensah',
  Energy: 'Esi Quaye',
  Air: 'Kofi Asante',
};

export function buildAlerts(
  bins: SmartBin[],
  traffic: TrafficCorridorState[],
  energy: EnergyFeederState[],
  now = Date.now(),
): CityAlert[] {
  const out: CityAlert[] = [];
  for (const b of bins) {
    if (b.fillPct < BIN_FULL_AT) continue;
    const hoursOver = b.fillVelocityPerHr > 0 ? (b.fillPct - BIN_FULL_AT) / b.fillVelocityPerHr : 1;
    out.push({
      alertId: `ALR-BIN-${b.binId}`,
      severity: 'act',
      system: 'Waste',
      what: `Bin full, ${Math.round(b.fillPct)}%`,
      where: binName(b.binId),
      zoneId: b.zoneId,
      targetId: b.binId,
      sinceUtc: minsAgo(Math.max(5, hoursOver * 60), now),
      assignee: DEFAULT_ASSIGNEE.Waste,
      status: 'Assigned',
      explanation: {
        decision: `Collect ${binName(b.binId)} on the next route.`,
        inputs: [
          { label: 'Fill level', value: `${Math.round(b.fillPct)}%` },
          { label: 'Filling', value: `${b.fillVelocityPerHr.toFixed(1)}% an hour` },
          { label: 'Sensor battery', value: `${Math.round(b.batteryPct)}%` },
        ],
        model: 'Bin fill forecast 0.9.2',
      },
    });
  }
  for (const t of traffic) {
    if (t.congestionLevel !== 'SEVERE' && t.congestionLevel !== 'HIGH') continue;
    const c = congestion(t.congestionLevel);
    out.push({
      alertId: `ALR-TRF-${t.zoneId}`,
      severity: t.congestionLevel === 'SEVERE' ? 'act' : 'watch',
      system: 'Traffic',
      what: `${c.word}, ${Math.round(t.estimatedSpeedKmh)} km/h`,
      where: t.corridorName,
      zoneId: t.zoneId,
      targetId: `COR_${t.zoneId}`,
      sinceUtc: minsAgo(t.congestionLevel === 'SEVERE' ? 42 : 27, now),
      assignee: DEFAULT_ASSIGNEE.Traffic,
      status: 'Open',
      explanation: {
        decision: `Give ${t.corridorName} ${t.recommendedGreenSplitSec} s of green.`,
        inputs: [
          {
            label: 'Vehicles in the last 15 min',
            value: `${Math.round(t.estimatedVehicleCount)} of 140 jam level`,
          },
          { label: 'Speed now', value: `${Math.round(t.estimatedSpeedKmh)} km/h, free flow is 60` },
        ],
        model: 'Traffic forecast 1.4.0',
      },
    });
  }
  for (const f of energy) {
    if (!f.lossOrFaultDetected) continue;
    const gap = f.estimatedKw - f.measuredKw;
    out.push({
      alertId: `ALR-NRG-${f.feederId}`,
      severity: f.normalizedResidual >= 4.5 ? 'act' : 'watch',
      system: 'Energy',
      what: 'Suspected unmetered load',
      where: feederName(f.feederId),
      zoneId: f.zoneId,
      targetId: f.feederId,
      sinceUtc: minsAgo(f.normalizedResidual >= 4.5 ? 362 : 272, now),
      assignee: f.normalizedResidual >= 4.5 ? DEFAULT_ASSIGNEE.Energy : null,
      status: f.normalizedResidual >= 4.5 ? 'Acknowledged' : 'Open',
      acknowledgedBy: f.normalizedResidual >= 4.5 ? 'Esi Quaye' : undefined,
      acknowledgedAtUtc: f.normalizedResidual >= 4.5 ? minsAgo(350, now) : undefined,
      explanation: {
        decision: `Estimated load is ${gap.toFixed(1)} kW above metered load for 6 hours, which points to an unmetered connection.`,
        inputs: [
          { label: 'Metered load', value: `${f.measuredKw.toFixed(1)} kW` },
          { label: 'Estimated load', value: `${f.estimatedKw.toFixed(1)} kW` },
          { label: 'Voltage', value: `${Math.round(f.estimatedVoltageV)} V` },
          { label: 'Normal range', value: '205 to 235 V' },
        ],
        model: 'Energy estimator 2.1 · state estimation from feeder meters',
      },
    });
  }
  out.push(
    {
      alertId: 'ALR-WTR-ODAW-KANESHIE',
      severity: 'watch',
      system: 'Water & flooding',
      what: 'Drain at 70% of flood line',
      where: 'Odaw drain, Kaneshie',
      zoneId: 'CIRCLE',
      targetId: 'DRN_ODAW_KANESHIE',
      sinceUtc: minsAgo(117, now),
      assignee: null,
      status: 'Open',
    },
    {
      alertId: 'ALR-WTR-BOUNDARY-RD',
      severity: 'watch',
      system: 'Water & flooding',
      what: 'Heavy rain forecast from 15:00',
      where: 'Boundary Road drains, East Legon',
      zoneId: 'EAST_LEGON',
      targetId: 'DRN_BOUNDARY_RD',
      sinceUtc: minsAgo(55, now),
      assignee: null,
      status: 'Open',
      forResidents: {
        title: 'Heavy rain from 15:00',
        body: 'Drains near Boundary Road may overflow. Avoid the dip by the junction.',
      },
    },
    {
      alertId: 'ALR-AIR-CIRCLE',
      severity: 'watch',
      system: 'Air',
      what: 'Air 112, sensitive groups',
      where: 'Kwame Nkrumah Circle',
      zoneId: 'CIRCLE',
      targetId: 'AIR_CIRCLE',
      sinceUtc: minsAgo(72, now),
      assignee: DEFAULT_ASSIGNEE.Air,
      status: 'Acknowledged',
    },
    {
      alertId: 'ALR-TRF-SPINTEX-COUNTER',
      severity: 'unknown',
      system: 'Traffic',
      what: 'Counter offline',
      where: 'Spintex Road, Flower Pot junction',
      zoneId: 'SPINTEX',
      targetId: 'CNT_SPINTEX_FLOWER_POT',
      sinceUtc: minsAgo(92, now),
      assignee: 'Yaw Darko',
      status: 'Acknowledged',
    },
  );
  const overlay = load<AlertOverlay>(ALERT_STATE_KEY, {});
  const rank = { act: 0, watch: 1, unknown: 2, good: 3 };
  return out
    .map((a) => ({ ...a, ...(overlay[a.alertId] ?? {}) }))
    .sort((a, b) => rank[a.severity] - rank[b.severity] || a.sinceUtc.localeCompare(b.sinceUtc));
}

export const alertsApi = {
  /** GET /api/v1/alerts?zoneId= */
  async list(zoneId?: string): Promise<CityAlert[]> {
    const [bins, traffic, energy] = await Promise.all([
      smartCityApi.getBins(),
      smartCityApi.getTrafficStates(),
      smartCityApi.getEnergyStates(),
    ]);
    return buildAlerts(bins, traffic, energy).filter((a) => !zoneId || a.zoneId === zoneId);
  },
  /** Acknowledge, assign, resolve, create work order. */
  async update(alertId: string, change: AlertOverlay[string]): Promise<void> {
    await wait(150);
    const overlay = load<AlertOverlay>(ALERT_STATE_KEY, {});
    save(ALERT_STATE_KEY, { ...overlay, [alertId]: { ...(overlay[alertId] ?? {}), ...change } });
  },
};

/* ---------------- Citizen reports ---------------- */

const REPORTS_KEY = 'mock:reports';

const TEAM: Record<ReportCategory, string> = {
  'Bin full or overflowing': 'Accra Metropolitan Assembly, Waste Management',
  'Illegal dumping': 'Accra Metropolitan Assembly, Waste Management',
  'Blocked drain or flooding': 'Accra Metropolitan Assembly, Waste Management',
  'Broken streetlight': 'Accra Metropolitan Assembly, Works',
  'Burst or leaking pipe': 'Ghana Water Limited',
  'Traffic light not working': 'Department of Urban Roads',
  Pothole: 'Department of Urban Roads',
  'Bad smell or smoke': 'Accra Metropolitan Assembly, Public Health',
  'Something else': 'Accra Metropolitan Assembly, Client Service Unit',
};

const NEARBY: (NearbyReports & { lat: number; lng: number })[] = [
  {
    reportId: 'ACC-2026-004797',
    category: 'Blocked drain or flooding',
    count: 3,
    firstAtUtc: minsAgo(2 * 24 * 60),
    assignedTo: 'AMA Waste',
    where: 'Blocked drain beside the market gate',
    lat: 5.5652,
    lng: -0.2362,
  },
  {
    reportId: 'ACC-2026-004805',
    category: 'Pothole',
    count: 2,
    firstAtUtc: minsAgo(26 * 60),
    assignedTo: 'Department of Urban Roads',
    where: 'Pothole at the Boundary Road junction',
    lat: 5.6352,
    lng: -0.1712,
  },
];

const KEYWORDS: [RegExp, ReportCategory][] = [
  [/drain|gutter|flood|water over|choked/i, 'Blocked drain or flooding'],
  [/bin|overflow|rubbish full|full of rubbish/i, 'Bin full or overflowing'],
  [/dump|tipping|refuse heap/i, 'Illegal dumping'],
  [/streetlight|street light|lamp|dark/i, 'Broken streetlight'],
  [/pipe|leak|burst|tap/i, 'Burst or leaking pipe'],
  [/traffic light|signal/i, 'Traffic light not working'],
  [/pothole|hole in the road/i, 'Pothole'],
  [/smell|smoke|burning|stink/i, 'Bad smell or smoke'],
];

export const reportsApi = {
  teamFor(category: ReportCategory): string {
    return TEAM[category];
  },
  /** POST /api/v1/reports/classify */
  async classify(text: string): Promise<Classification | null> {
    await wait(200);
    const hit = KEYWORDS.find(([re]) => re.test(text));
    if (!hit) return null;
    return { category: hit[1], confidence: 0.92 };
  },
  /** GET /api/v1/reports/nearby?lat=&lng= */
  async nearby(lat: number, lng: number): Promise<NearbyReports[]> {
    await wait(200);
    return NEARBY.filter((n) => distanceKm([lat, lng], [n.lat, n.lng]) <= 0.4).map((n) => ({
      reportId: n.reportId,
      category: n.category,
      count: n.count,
      firstAtUtc: n.firstAtUtc,
      assignedTo: n.assignedTo,
      where: n.where,
    }));
  },
  /** POST /api/v1/reports */
  async create(r: NewReport): Promise<CitizenReport> {
    await wait(400);
    const mine = load<CitizenReport[]>(REPORTS_KEY, []);
    let zone = 'CIRCLE';
    let best = Infinity;
    for (const z of Object.values(ZONES)) {
      const d = distanceKm([r.lat, r.lng], [z.lat, z.lng]);
      if (d < best) {
        best = d;
        zone = z.id;
      }
    }
    const report: CitizenReport = {
      ...r,
      reportId: `ACC-2026-${String(4812 + mine.length).padStart(6, '0')}`,
      zoneId: zone,
      status: 'Sent',
      assignedTo: TEAM[r.category],
      createdAtUtc: new Date().toISOString(),
    };
    save(REPORTS_KEY, [report, ...mine]);
    return report;
  },
  /** Counts for the console. */
  async stats(): Promise<{ open: number; overdue: number; lastWeekOpen: number }> {
    await wait(100);
    const mine = load<CitizenReport[]>(REPORTS_KEY, []).filter((r) => r.status !== 'Fixed');
    return { open: 17 + mine.length, overdue: 5, lastWeekOpen: 13 };
  },
};

/** Yesterday and last week, for the overview's comparisons (needs a history endpoint). */
export const baselineApi = {
  async get(): Promise<{
    binsFullYesterday: number;
    avgSpeedLastWeek: number;
    lossFeedersYesterday: number;
  }> {
    await wait(100);
    return { binsFullYesterday: 2, avgSpeedLastWeek: 35, lossFeedersYesterday: 2 };
  },
};

/** Feeder load over the last 24 hours for the alert drawer. */
export function feederHistory(f: EnergyFeederState): { metered: number[]; estimated: number[] } {
  const metered: number[] = [];
  const estimated: number[] = [];
  for (let i = 0; i <= 24; i += 1) {
    metered.push(f.measuredKw - 0.4 + 0.6 * Math.sin(i / 3));
    const ramp = i >= 18 ? 1 : i > 14 ? (i - 14) / 4 : 0;
    estimated.push(
      f.measuredKw + 0.2 + ramp * (f.estimatedKw - f.measuredKw - 0.2) + 0.4 * Math.sin(i / 2),
    );
  }
  metered[24] = f.measuredKw;
  estimated[24] = f.estimatedKw;
  return { metered, estimated };
}

/* ---------------- SDG 11 ---------------- */

export const sdgApi = {
  async get(): Promise<SdgDashboard> {
    await wait();
    const night = new Date();
    night.setHours(2, 0, 0, 0);
    return {
      updatedAtUtc: night.toISOString(),
      since: '1 Sep 2026',
      figures: [
        {
          id: 'commute',
          label: 'Commute delay on main corridors',
          value: '6% less',
          comparison: 'than in September, weekday rush hours',
          method:
            'Average minutes per km on the 8 pilot corridors, 07:00 to 09:00 and 16:00 to 19:00 on weekdays, against 1 to 30 Sep 2026.',
          ready: true,
        },
        {
          id: 'waste',
          label: 'Waste collected on time',
          value: '86%',
          comparison: 'up from 71% in September',
          method:
            'Share of bins emptied before they passed 95% full. Bins with no reading for over 2 hours are left out.',
          ready: true,
        },
        {
          id: 'energy',
          label: 'Energy losses found',
          value: '18.9 kW',
          comparison: 'on 2 feeders, Makola and Madina',
          method:
            'Difference between estimated and metered load, kept up for at least 6 hours. Estimated by state estimation from feeder meters.',
          ready: true,
        },
        {
          id: 'reports',
          label: 'Reports fixed within 7 days',
          value: '71%',
          comparison: '412 of 580 since 1 Sep',
          method:
            'Citizen reports marked fixed by the assigned team and not reopened by the resident within 7 days.',
          ready: true,
        },
        {
          id: 'participation',
          label: 'Residents who reported or voted',
          value: '3,240',
          comparison: 'up from 1,050 in September',
          method:
            'People with at least one report sent or one vote cast. Counted once each, whatever they did.',
          ready: true,
        },
        {
          id: 'coverage',
          label: 'Homes on the community plan',
          value: '1,180',
          comparison: 'in compound houses and informal settlements, 9% of plan homes',
          method:
            'Homes on the community plan, from the subscriptions list, against all homes with a bin plan.',
          ready: true,
        },
      ],
      airDays: [
        { month: 'Sep', good: 6, moderate: 21, usg: 3, unhealthy: 0 },
        { month: 'Oct', good: 8, moderate: 20, usg: 3, unhealthy: 0 },
        { month: 'Nov', good: 4, moderate: 20, usg: 5, unhealthy: 1 },
        {
          month: `1 to ${Math.max(1, new Date().getDate() - 1)} Dec`,
          good: 0,
          moderate: 4,
          usg: 4,
          unhealthy: 1,
        },
      ],
      airDaysMethod:
        'Days whose highest hourly AQI falls in each US EPA category, across the 6 air stations.',
    };
  },
};

/* ---------------- Open data ---------------- */

export const TRAFFIC_DATASET: Dataset = {
  id: 'traffic-hourly',
  title: 'Traffic counts by hour',
  description:
    "How many vehicles passed the pilot's junction counters each hour, and how fast they moved, for each of the 8 areas. Use it to see when and where Accra's roads fill up.",
  updateFrequency: 'Every night at 02:00',
  lastUpdatedUtc: '',
  covers: '8 areas, since 1 Sep 2026',
  rowCount: 19872,
  formats: ['CSV', 'JSON'],
  licence: 'CC BY 4.0',
  columns: [
    {
      name: 'hour_start',
      meaning: 'Start of the hour, UTC (same as Accra time)',
      type: 'ISO 8601 time',
    },
    { name: 'zone_id', meaning: 'Area code, stable across datasets', type: 'Text' },
    { name: 'zone_name', meaning: 'Area name as people say it', type: 'Text' },
    {
      name: 'intersections',
      meaning: 'Junctions with a working counter that hour',
      type: 'Whole number',
    },
    {
      name: 'vehicle_count',
      meaning: 'Vehicles counted across those junctions. Hidden as <10 when below 10',
      type: 'Whole number or <10',
    },
    {
      name: 'avg_speed_kmh',
      meaning: 'Average speed, from 30-second readings. Blank when the count is hidden',
      type: 'Number, 2 decimals',
    },
  ],
  apiExample: 'GET /api/v1/open-data/traffic-hourly?zoneId=CIRCLE&date=2026-12-09',
};

const ZONE_WEIGHT: Record<string, number> = {
  CIRCLE: 4.5,
  MAKOLA: 3.5,
  EAST_LEGON: 1.1,
  OSU: 1.8,
  MADINA: 2.4,
  SPINTEX: 1.9,
  AIRPORT: 2.8,
  TEMA: 1.6,
};
const INTERSECTIONS: Record<string, number> = {
  CIRCLE: 5,
  MAKOLA: 5,
  MADINA: 4,
  AIRPORT: 5,
  SPINTEX: 3,
  OSU: 4,
  TEMA: 5,
  EAST_LEGON: 3,
};

function hourMultiplier(h: number): number {
  return (
    0.35 +
    0.9 * Math.exp(-((h - 7.5) ** 2) / 3) +
    0.8 * Math.exp(-((h - 17.5) ** 2) / 4) +
    0.4 * Math.exp(-((h - 12.5) ** 2) / 6)
  );
}

/** Same Greenshields relation as analytics/generator, aggregated by hour. */
export function trafficRows(
  date: string,
  zoneId?: string,
  gaps: Record<string, number[]> = { SPINTEX: [6, 7, 8, 9, 10, 11, 12, 13, 14] },
): TrafficHourRow[] {
  const rows: TrafficHourRow[] = [];
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  const zones = zoneId ? [zoneId] : Object.keys(ZONE_WEIGHT);
  for (let h = 0; h < 24; h += 1) {
    for (const z of zones) {
      if (date.endsWith('-06') && gaps[z]?.includes(h)) continue;
      const weekend = day === 0 || day === 6 ? 0.7 : 1;
      const count = Math.round(
        (120 * 18 * (ZONE_WEIGHT[z] / 1.8) * hourMultiplier(h) * weekend) / 4,
      );
      const density = Math.min(0.95, Math.max(0.02, count / 120 / 140));
      const hidden = count < 10;
      rows.push({
        hour_start: `${date}T${String(h).padStart(2, '0')}:00Z`,
        zone_id: z,
        zone_name: zoneName(z),
        intersections: INTERSECTIONS[z],
        vehicle_count: hidden ? null : count,
        avg_speed_kmh: hidden
          ? null
          : Math.round(60 * (1 - 0.85 * density) * 100) / 100 -
            (z === 'CIRCLE' ? 25 : z === 'MAKOLA' ? 15 : 0),
      });
    }
  }
  return rows.map((r) =>
    r.avg_speed_kmh != null
      ? { ...r, avg_speed_kmh: Math.max(5, Math.round(r.avg_speed_kmh * 100) / 100) }
      : r,
  );
}

export function toCsv(rows: TrafficHourRow[]): string {
  const head = 'hour_start,zone_id,zone_name,intersections,vehicle_count,avg_speed_kmh';
  const body = rows.map((r) =>
    [
      r.hour_start,
      r.zone_id,
      `"${r.zone_name}"`,
      r.intersections,
      r.vehicle_count ?? '<10',
      r.avg_speed_kmh?.toFixed(2) ?? '',
    ].join(','),
  );
  return [head, ...body].join('\n');
}

export const openDataApi = {
  /** GET /api/v1/open-data/datasets/{id} */
  async dataset(id: string): Promise<Dataset> {
    await wait();
    if (id !== TRAFFIC_DATASET.id) throw new Error(`No dataset called ${id}`);
    const night = new Date();
    night.setHours(2, 0, 0, 0);
    return { ...TRAFFIC_DATASET, lastUpdatedUtc: night.toISOString() };
  },
  /** GET /api/v1/open-data/traffic-hourly?zoneId=&date= */
  async rows(date: string, zoneId?: string): Promise<TrafficHourRow[]> {
    await wait(150);
    return trafficRows(date, zoneId);
  },
};
