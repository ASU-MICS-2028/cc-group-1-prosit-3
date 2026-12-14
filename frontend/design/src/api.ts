import { useCallback, useEffect, useState } from 'react';

/*
 * Client for the C# .NET 10 SmartCity Accra API. Types mirror backend/SmartCityAccra.Api/Models
 * (ASP.NET serialises them in camelCase). Every screen calls the API first and falls back to
 * labelled sample data when the API cannot be reached, so the design still renders on a
 * static host.
 */

export const resolveApiBaseUrl = (): string => {
  const win = window as unknown as { __SMARTCITY_API_URL__?: string };
  if (win.__SMARTCITY_API_URL__) {
    return win.__SMARTCITY_API_URL__.replace(/\/$/, '');
  }
  if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
    return 'http://localhost:8000';
  }
  return '';
};

export type DataSource = 'loading' | 'live' | 'sample';

export interface SmartBin {
  binId: string;
  zoneId: string;
  lat: number;
  lng: number;
  subscriberTier: string;
  fillPct: number;
  fillVelocityPerHr: number;
  hoursToFull: number;
  batteryPct: number;
  lastUpdatedUtc: string;
}

export interface DispatchStop {
  priorityRank: number;
  binId: string;
  zoneId: string;
  lat: number;
  lng: number;
  fillPct: number;
  corridorSpeedKmh: number;
  priorityScore: number;
}

export interface DispatchPlan {
  generatedAtUtc: string;
  totalBinsMonitored: number;
  priorityStopsCount: number;
  estimatedDistanceSavedPct: number;
  stops: DispatchStop[];
}

export interface Subscription {
  subscriptionId: string;
  subscriberName: string;
  phoneNumber: string;
  zoneId: string;
  tier: string;
  monthlyFeeGhs: number;
  assignedBinId: string;
  status: string;
  createdAtUtc: string;
}

export interface TrafficCorridor {
  zoneId: string;
  corridorName: string;
  estimatedVehicleCount: number;
  estimatedSpeedKmh: number;
  congestionLevel: 'SEVERE' | 'HIGH' | 'MODERATE' | 'FREE_FLOW' | string;
  recommendedGreenSplitSec: number;
}

export interface EnergyFeeder {
  feederId: string;
  zoneId: string;
  measuredKw: number;
  estimatedKw: number;
  estimatedVoltageV: number;
  normalizedResidual: number;
  lossOrFaultDetected: boolean;
}

export interface CitySummary {
  generatedAtUtc: string;
  activeSmartBins: number;
  criticalBinsCount: number;
  activeSubscriptions: number;
  flaggedEnergyFeeders: number;
  mostCongestedZone: string;
  avgCorridorSpeedKmh: number;
  estimatedGridLossPct: number;
}

export interface AuditEntry {
  id: number;
  timestampUtc: string;
  actorId: string;
  actorRole: string;
  action: string;
  targetId: string;
  details: string;
}

/** GET /api/v1/analytics/estimation. The live API sends the energy fields and the Kalman improvement only; the rest come from the offline report. */
export interface StateEstimation {
  energy_wls_loss_pct: number;
  energy_flagged_zones: string[];
  traffic_kalman_rmse_raw?: number;
  traffic_kalman_rmse_est?: number;
  traffic_rmse_improvement_pct: number;
  adaptive_signal_efficiency?: { fixed_avg_delay_sec: number; adaptive_avg_delay_sec: number; delay_reduction_pct: number };
  waste_dispatch_efficiency?: { total_bins: number; dispatched_bins: number; fixed_route_km: number; smart_dispatch_km: number; distance_saved_pct: number };
}

/** GET /api/v1/analytics/ml-forecast. The live API sends only the MAE fields; the rest come from the offline report. */
export interface MlForecast {
  train_samples?: number;
  test_samples?: number;
  naive_mae: number;
  ml_mae: number;
  naive_rmse?: number;
  ml_rmse?: number;
  mae_improvement_pct: number;
  beats_baseline: boolean;
}

export interface MapReduceOutputs {
  runtime_sec: number;
  job1_traffic_profiles_count: number;
  job1_top10_congested_intersections: Array<{ intersection_id: string; hour: number; avg_vehicles: number; max_vehicles: number; min_speed_kmh: number; readings: number }>;
  job2_energy_profiles_count: number;
  job2_flagged_anomaly_hours: number;
  job2_top_anomalies: Array<{ neighbourhood_id: string; hour: number; mean_kwh: number; variance_kwh: number; mean_voltage_v: number; anomaly_flag: boolean; readings: number }>;
  job3_waste_zone_readiness: Array<{ zone_id: string; total_bins: number; critical_bins_count: number; pct_over_threshold: number; avg_latest_fill_pct: number; priority_dispatch: boolean }>;
  job4_best_dispatch_window_per_zone: Array<{ zone_id: string; hour: number; avg_fill_pct: number; avg_speed_kmh: number; avg_vehicles?: number; dispatch_efficiency_score: number; recommended_window: boolean }>;
  /** Where the run happened: "emr" for the cluster, "local" for the sample run on a laptop. Older files leave it out. */
  run_source?: 'emr' | 'local';
  /** When the run finished, ISO time. */
  run_at?: string;
  /** What it read, in words, such as "Sensor readings from S3, 12 to 13 Dec". */
  run_input?: string;
}

/** GET /api/v1/analytics/ablations. The live API sends the headline ratios only; record counts, loads and the scale run come from the offline report. */
export interface Ablations {
  combiner_ablation: {
    raw_records_shuffled?: number;
    in_mapper_records_shuffled?: number;
    record_reduction_pct: number;
    raw_shuffle_kb?: number;
    in_mapper_shuffle_kb?: number;
    byte_reduction_pct: number;
    map_time_no_combiner_ms?: number;
    map_time_in_mapper_ms?: number;
    exact_numerical_equivalence: boolean;
  };
  skew_ablation: {
    num_reducers: number;
    naive_zone_key_loads?: number[];
    composite_key_loads?: number[];
    naive_max_to_mean_ratio: number;
    composite_max_to_mean_ratio: number;
  };
  scale_ablation?: Array<{ rows: number; sequential_sec: number; parallel_mr_in_mapper_sec: number; seq_rows_per_sec: number; mr_rows_per_sec: number }>;
}

export interface TelemetryReading {
  domain: 'waste' | 'traffic' | 'energy';
  deviceId: string;
  zoneId: string;
  primaryValue: number;
  secondaryValue?: number;
  timestampUtc?: string;
}

export interface AirStation {
  stationId: string;
  zoneId: string;
  name: string;
  aqi: number;
  level: string;
  advice: string;
  pm25: number;
  sensorCount: number;
  /** open-meteo (CAMS model readings), sensor (AMA AQ sensors) or seed (stored figure). */
  source: string;
  lastUpdatedUtc: string;
}

export interface AirForecast {
  station: AirStation;
  hours: Array<{ timeUtc: string; label: string; aqi: number }>;
  bestTimeToGoOut: string;
  conditions: { temperatureC: number; rainOutlook: string; floodRisk: string; noise: string };
}

export interface PlanningScenario {
  scenarioId: string;
  name: string;
  madeBy: string;
  mine: boolean;
  year: string;
  result: string;
  state: string;
  link: string | null;
  createdAtUtc: string;
}

export interface Proposal {
  proposalId: string;
  area: string;
  question: string;
  status: 'open' | 'decided';
  closesAtUtc: string | null;
  voteCount: number;
  caveat: string;
  outcome: string;
  yesPct: number | null;
  myVote: string | null;
  link: string;
}

export interface SdgIndicator {
  indicatorId: string;
  target: string;
  title: string;
  value: string;
  detail: string;
  status: 'on_track' | 'behind' | 'off_track';
  progressPct: number;
  /** published (official figure stored in the API) or live (worked out from this platform's data). */
  source: string;
}

export interface Sdg11Report {
  generatedAtUtc: string;
  indicators: SdgIndicator[];
}

export interface PaymentConfig {
  enabled: boolean;
  testMode: boolean;
  currency: string;
}

export interface PaymentStatus {
  reference: string;
  subscriptionId: string;
  amountPesewas: number;
  currency: string;
  status: 'pending' | 'paid' | 'failed' | 'abandoned';
  channel: string | null;
}

/** /api/v1/sms/status: whether alert texts really go out (a phone gateway is set up) and what is on offer. */
export interface SmsLanguage {
  code: string;
  name: string;
  englishName: string;
  ready: boolean;
  /** No native speaker has checked the wording yet. */
  draft: boolean;
}

export interface SmsStatus {
  live: boolean;
  languages: SmsLanguage[];
  areas: Array<{ id: string; name: string }>;
  kinds: string[];
  subscribers: number;
}

export interface SmsSubscription {
  phone: string;
  area: string;
  areaName: string;
  language: string;
  active: boolean;
  live: boolean;
  welcomeSent: boolean;
}

export interface SmsAlert {
  alertId: string;
  kind: string;
  area: string;
  areaName: string;
  time: string;
  sentBy: string;
  recipients: number;
  delivered: number;
  failed: number;
  live: boolean;
  createdAtUtc: string;
  previewEnglish: string;
}

/** Shown until the API answers (and offline): the same languages and areas the API offers. */
export const SAMPLE_SMS_STATUS: SmsStatus = {
  live: false,
  languages: [
    { code: 'en', name: 'English', englishName: 'English', ready: true, draft: false },
    { code: 'tw', name: 'Twi', englishName: 'Twi (Akan)', ready: true, draft: true },
    { code: 'gaa', name: 'Gã', englishName: 'Ga', ready: true, draft: true },
    { code: 'ee', name: 'Eʋegbe', englishName: 'Ewe', ready: true, draft: true },
    { code: 'ha', name: 'Hausa', englishName: 'Hausa', ready: true, draft: true },
    { code: 'dag', name: 'Dagbanli', englishName: 'Dagbani', ready: false, draft: true },
  ],
  areas: [
    { id: 'CIRCLE', name: 'Circle' },
    { id: 'MAKOLA', name: 'Makola' },
    { id: 'EAST_LEGON', name: 'East Legon' },
    { id: 'OSU', name: 'Osu' },
    { id: 'MADINA', name: 'Madina' },
    { id: 'SPINTEX', name: 'Spintex' },
    { id: 'AIRPORT', name: 'Airport' },
    { id: 'TEMA', name: 'Tema' },
  ],
  kinds: ['flood', 'water', 'power', 'bin', 'air'],
  subscribers: 0,
};

/*
 * The shell's roles (AMA_ADMIN, WASTE_DRIVER...) are newer than the role names the API's own
 * permission checks use (ama_official, driver). Only resident and business names are still sent
 * as a header, for visitors who have not signed in; staff powers come from the signed session
 * token alone, which the API checks on every call.
 */
const PUBLIC_API_ROLE: Record<string, string> = {
  CITIZEN: 'resident',
  BUSINESS_OWNER: 'subscriber',
};

/** The signed session token from SMS sign-in (or the read-only demo preview), if any. */
export const sessionToken = (): string | null => {
  try {
    return window.localStorage.getItem('smartcity.sessionToken');
  } catch {
    return null;
  }
};

/**
 * A random id for this browser, sent as X-User-Id so the API can keep one vote per device and
 * show a planner their own scenarios. It names no one; clearing site data makes a new one.
 */
export const deviceId = (): string => {
  const KEY = 'smartcity.deviceId';
  try {
    const existing = window.localStorage.getItem(KEY);
    if (existing) {
      return existing;
    }
    const made = `dev-${typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
    window.localStorage.setItem(KEY, made);
    return made;
  } catch {
    return 'dev-no-storage';
  }
};

const roleHeaders = (): Record<string, string> => {
  const headers: Record<string, string> = { 'X-User-Id': deviceId() };
  const token = sessionToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
    return headers;
  }
  const shellRole = window.localStorage.getItem('smartcity.activeRole');
  const publicRole = shellRole ? PUBLIC_API_ROLE[shellRole] : undefined;
  if (publicRole) {
    headers['X-User-Role'] = publicRole;
  }
  return headers;
};

let lastLive = 0;
/** When the city API last answered a read on this page (ms since epoch), or 0 if it has not yet. */
export const lastLiveAt = (): number => lastLive;

export const getJson = async <T>(path: string, signal?: AbortSignal): Promise<T> => {
  const headers: Record<string, string> = { Accept: 'application/json', ...roleHeaders() };
  const res = await fetch(`${resolveApiBaseUrl()}${path}`, { headers, signal });
  if (!res.ok) {
    throw new Error(`${path} returned HTTP ${res.status}`);
  }
  const body = (await res.json()) as T;
  lastLive = Date.now();
  return body;
};

/** Thrown for a non-2xx answer; `message` is the API's own error text when it sent one. */
export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

export const postJson = async <T>(path: string, body: unknown): Promise<T> => sendJson<T>('POST', path, body);

/** POST, PATCH or PUT with a JSON body; throws ApiError with the API's own message on a non-2xx answer. */
export const sendJson = async <T>(method: 'POST' | 'PATCH' | 'PUT', path: string, body: unknown): Promise<T> => {
  const headers: Record<string, string> = { Accept: 'application/json', 'Content-Type': 'application/json', ...roleHeaders() };
  const res = await fetch(`${resolveApiBaseUrl()}${path}`, { method, headers, body: JSON.stringify(body) });
  if (!res.ok) {
    let message = `${path} returned HTTP ${res.status}`;
    try {
      const parsed = (await res.json()) as { error?: string };
      if (parsed.error) {
        message = parsed.error;
      }
    } catch {
      // not JSON
    }
    throw new ApiError(res.status, message);
  }
  return (await res.json()) as T;
};

/**
 * Fetches an API file that needs the role headers (a report photo) and returns a blob URL for an
 * img tag; the caller revokes it when done.
 */
export const getBlobUrl = async (path: string, signal?: AbortSignal): Promise<string> => {
  const res = await fetch(`${resolveApiBaseUrl()}${path}`, { headers: roleHeaders(), signal });
  if (!res.ok) {
    throw new ApiError(res.status, `${path} returned HTTP ${res.status}`);
  }
  return URL.createObjectURL(await res.blob());
};

/** Sends citizen reports to the shared telemetry endpoint (as Bernard's placeholders list). */
export const submitReading = (reading: TelemetryReading): Promise<unknown> =>
  postJson('/api/v1/telemetry/ingest', [reading]);

export interface ApiState<T> {
  data: T;
  source: DataSource;
  reload: () => void;
}

/**
 * Loads `path` from the API. Until it answers, and if it fails, `data` is the sample value,
 * so callers can always render; `source` tells the screen which one it is showing.
 */
export function useApi<T>(path: string, sample: T): ApiState<T> {
  const [data, setData] = useState<T>(sample);
  const [source, setSource] = useState<DataSource>('loading');
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setSource('loading');
    getJson<T>(path, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) {
          setData(value);
          setSource('live');
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setData(sample);
          setSource('sample');
        }
      });
    return () => controller.abort();
    // sample is a module-level constant in every caller
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { data, source, reload };
}

/** Combines several sources: live only when all are live. */
export const combineSources = (...sources: DataSource[]): DataSource =>
  sources.includes('loading') ? 'loading' : sources.every((s) => s === 'live') ? 'live' : 'sample';

/** Readable names for the API's zone ids. */
export const ZONE_NAMES: Record<string, string> = {
  MAKOLA: 'Makola',
  CIRCLE: 'Kwame Nkrumah Circle',
  MADINA: 'Madina',
  EAST_LEGON: 'East Legon',
  OSU: 'Osu',
  SPINTEX: 'Spintex',
  AIRPORT: 'Airport',
  TEMA: 'Tema',
};
export const zoneName = (zoneId: string): string =>
  ZONE_NAMES[zoneId] ?? zoneId.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
