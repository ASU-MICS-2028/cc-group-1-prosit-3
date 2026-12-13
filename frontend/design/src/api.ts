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

/*
 * The shell's roles (AMA_ADMIN, WASTE_DRIVER...) are newer than the role names the API's own
 * permission checks use (ama_official, driver). Data calls send the name the API checks for;
 * the shell registry call keeps the shell role.
 */
const API_ROLE: Record<string, string> = {
  AMA_ADMIN: 'ama_official',
  WASTE_OFFICIAL: 'ama_official',
  POWER_OFFICIAL: 'ama_official',
  TRAFFIC_OFFICIAL: 'ama_official',
  WASTE_DRIVER: 'driver',
  CITIZEN: 'resident',
  BUSINESS_OWNER: 'subscriber',
};

const roleHeaders = (): Record<string, string> => {
  const shellRole = window.localStorage.getItem('smartcity.activeRole');
  return shellRole ? { 'X-User-Role': API_ROLE[shellRole] ?? shellRole } : {};
};

export const getJson = async <T>(path: string, signal?: AbortSignal): Promise<T> => {
  const headers: Record<string, string> = { Accept: 'application/json', ...roleHeaders() };
  const res = await fetch(`${resolveApiBaseUrl()}${path}`, { headers, signal });
  if (!res.ok) {
    throw new Error(`${path} returned HTTP ${res.status}`);
  }
  return (await res.json()) as T;
};

export const postJson = async <T>(path: string, body: unknown): Promise<T> => {
  const headers: Record<string, string> = { Accept: 'application/json', 'Content-Type': 'application/json', ...roleHeaders() };
  const res = await fetch(`${resolveApiBaseUrl()}${path}`, { method: 'POST', headers, body: JSON.stringify(body) });
  if (!res.ok) {
    throw new Error(`${path} returned HTTP ${res.status}`);
  }
  return (await res.json()) as T;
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
