import type { Ablations, AirForecast, AuditEntry, CitySummary, DispatchPlan, EnergyFeeder, MapReduceOutputs, MlForecast, PlanningScenario, Proposal, Sdg11Report, SmartBin, StateEstimation, Subscription, TrafficCorridor } from './api';

/*
 * Sample data used when the city API cannot be reached. Generated from the API's own seed
 * (backend/SmartCityAccra.Api/Services/EfSmartCityStore.cs) and the analytics results in
 * docs/figures, so the offline view matches what the API serves.
 */

export const SAMPLE_BINS: SmartBin[] = [
  {
    "binId": "BIN_MAKOLA_001",
    "zoneId": "MAKOLA",
    "lat": 5.5476,
    "lng": -0.2072,
    "subscriberTier": "commercial_247",
    "fillPct": 91.5,
    "fillVelocityPerHr": 6.2,
    "hoursToFull": 0.0,
    "batteryPct": 92.0,
    "lastUpdatedUtc": "2026-12-12T16:40:00Z"
  },
  {
    "binId": "BIN_CIRCLE_001",
    "zoneId": "CIRCLE",
    "lat": 5.5698,
    "lng": -0.2165,
    "subscriberTier": "commercial_247",
    "fillPct": 86.0,
    "fillVelocityPerHr": 4.8,
    "hoursToFull": 0.0,
    "batteryPct": 88.5,
    "lastUpdatedUtc": "2026-12-12T16:40:00Z"
  },
  {
    "binId": "BIN_MADINA_001",
    "zoneId": "MADINA",
    "lat": 5.6798,
    "lng": -0.1669,
    "subscriberTier": "household_247",
    "fillPct": 82.4,
    "fillVelocityPerHr": 4.5,
    "hoursToFull": 0.6,
    "batteryPct": 84.0,
    "lastUpdatedUtc": "2026-12-12T16:40:00Z"
  },
  {
    "binId": "BIN_EAST_LEGON_001",
    "zoneId": "EAST_LEGON",
    "lat": 5.6358,
    "lng": -0.1614,
    "subscriberTier": "household_247",
    "fillPct": 48.0,
    "fillVelocityPerHr": 2.3,
    "hoursToFull": 16.1,
    "batteryPct": 96.0,
    "lastUpdatedUtc": "2026-12-12T16:40:00Z"
  },
  {
    "binId": "BIN_OSU_001",
    "zoneId": "OSU",
    "lat": 5.556,
    "lng": -0.1816,
    "subscriberTier": "commercial_247",
    "fillPct": 74.2,
    "fillVelocityPerHr": 4.1,
    "hoursToFull": 2.6,
    "batteryPct": 90.0,
    "lastUpdatedUtc": "2026-12-12T16:40:00Z"
  },
  {
    "binId": "BIN_SPINTEX_001",
    "zoneId": "SPINTEX",
    "lat": 5.6327,
    "lng": -0.1012,
    "subscriberTier": "basic",
    "fillPct": 36.5,
    "fillVelocityPerHr": 3.4,
    "hoursToFull": 14.3,
    "batteryPct": 91.0,
    "lastUpdatedUtc": "2026-12-12T16:40:00Z"
  },
  {
    "binId": "BIN_AIRPORT_001",
    "zoneId": "AIRPORT",
    "lat": 5.6052,
    "lng": -0.1718,
    "subscriberTier": "household_247",
    "fillPct": 29.0,
    "fillVelocityPerHr": 2.6,
    "hoursToFull": 21.5,
    "batteryPct": 97.5,
    "lastUpdatedUtc": "2026-12-12T16:40:00Z"
  },
  {
    "binId": "BIN_TEMA_001",
    "zoneId": "TEMA",
    "lat": 5.6698,
    "lng": -0.0166,
    "subscriberTier": "commercial_247",
    "fillPct": 80.5,
    "fillVelocityPerHr": 3.8,
    "hoursToFull": 1.2,
    "batteryPct": 86.0,
    "lastUpdatedUtc": "2026-12-12T16:40:00Z"
  }
];

export const SAMPLE_TRAFFIC: TrafficCorridor[] = [
  {
    "zoneId": "CIRCLE",
    "corridorName": "Kwame Nkrumah Circle",
    "estimatedVehicleCount": 112.0,
    "estimatedSpeedKmh": 14.5,
    "congestionLevel": "SEVERE",
    "recommendedGreenSplitSec": 66.0
  },
  {
    "zoneId": "MAKOLA",
    "corridorName": "Makola Central Corridor",
    "estimatedVehicleCount": 94.0,
    "estimatedSpeedKmh": 21.0,
    "congestionLevel": "HIGH",
    "recommendedGreenSplitSec": 60.0
  },
  {
    "zoneId": "MADINA",
    "corridorName": "Madina Zongo Junction",
    "estimatedVehicleCount": 85.0,
    "estimatedSpeedKmh": 25.4,
    "congestionLevel": "HIGH",
    "recommendedGreenSplitSec": 58.0
  },
  {
    "zoneId": "AIRPORT",
    "corridorName": "Tetteh Quarshie Interchange",
    "estimatedVehicleCount": 76.0,
    "estimatedSpeedKmh": 29.8,
    "congestionLevel": "MODERATE",
    "recommendedGreenSplitSec": 52.0
  },
  {
    "zoneId": "SPINTEX",
    "corridorName": "Spintex Road",
    "estimatedVehicleCount": 64.0,
    "estimatedSpeedKmh": 35.0,
    "congestionLevel": "MODERATE",
    "recommendedGreenSplitSec": 48.0
  },
  {
    "zoneId": "OSU",
    "corridorName": "Osu Oxford Street",
    "estimatedVehicleCount": 58.0,
    "estimatedSpeedKmh": 37.5,
    "congestionLevel": "MODERATE",
    "recommendedGreenSplitSec": 46.0
  },
  {
    "zoneId": "TEMA",
    "corridorName": "Tema Motorway",
    "estimatedVehicleCount": 48.0,
    "estimatedSpeedKmh": 44.2,
    "congestionLevel": "FREE_FLOW",
    "recommendedGreenSplitSec": 45.0
  },
  {
    "zoneId": "EAST_LEGON",
    "corridorName": "East Legon Pilot Corridor",
    "estimatedVehicleCount": 34.0,
    "estimatedSpeedKmh": 49.5,
    "congestionLevel": "FREE_FLOW",
    "recommendedGreenSplitSec": 45.0
  }
];

export const SAMPLE_ENERGY: EnergyFeeder[] = [
  {
    "zoneId": "MAKOLA",
    "feederId": "FDR_MAKOLA",
    "measuredKw": 13.2,
    "estimatedKw": 23.8,
    "estimatedVoltageV": 209.8,
    "normalizedResidual": 4.92,
    "lossOrFaultDetected": true
  },
  {
    "zoneId": "MADINA",
    "feederId": "FDR_MADINA",
    "measuredKw": 12.6,
    "estimatedKw": 20.9,
    "estimatedVoltageV": 212.2,
    "normalizedResidual": 4.11,
    "lossOrFaultDetected": true
  },
  {
    "zoneId": "CIRCLE",
    "feederId": "FDR_CIRCLE",
    "measuredKw": 15.2,
    "estimatedKw": 18.1,
    "estimatedVoltageV": 214.6,
    "normalizedResidual": 2.35,
    "lossOrFaultDetected": false
  },
  {
    "zoneId": "EAST_LEGON",
    "feederId": "FDR_EAST_LEGON",
    "measuredKw": 11.8,
    "estimatedKw": 12.0,
    "estimatedVoltageV": 219.8,
    "normalizedResidual": 0.28,
    "lossOrFaultDetected": false
  },
  {
    "zoneId": "OSU",
    "feederId": "FDR_OSU",
    "measuredKw": 13.9,
    "estimatedKw": 14.4,
    "estimatedVoltageV": 217.8,
    "normalizedResidual": 0.45,
    "lossOrFaultDetected": false
  },
  {
    "zoneId": "SPINTEX",
    "feederId": "FDR_SPINTEX",
    "measuredKw": 17.8,
    "estimatedKw": 19.0,
    "estimatedVoltageV": 213.9,
    "normalizedResidual": 0.92,
    "lossOrFaultDetected": false
  },
  {
    "zoneId": "AIRPORT",
    "feederId": "FDR_AIRPORT",
    "measuredKw": 13.3,
    "estimatedKw": 13.5,
    "estimatedVoltageV": 218.5,
    "normalizedResidual": 0.19,
    "lossOrFaultDetected": false
  },
  {
    "zoneId": "TEMA",
    "feederId": "FDR_TEMA",
    "measuredKw": 20.5,
    "estimatedKw": 21.9,
    "estimatedVoltageV": 211.4,
    "normalizedResidual": 1.12,
    "lossOrFaultDetected": false
  }
];

export const SAMPLE_SUMMARY: CitySummary = {
  generatedAtUtc: '2026-12-12T16:40:00Z',
  activeSmartBins: 8,
  criticalBinsCount: 4,
  activeSubscriptions: 3,
  flaggedEnergyFeeders: 2,
  mostCongestedZone: 'CIRCLE',
  avgCorridorSpeedKmh: 32.1,
  estimatedGridLossPct: 17.85,
};

const dispatchStops = SAMPLE_BINS.filter((b) => b.fillPct >= 75)
  .sort((a, b) => b.fillPct - a.fillPct)
  .map((b, i) => ({
    priorityRank: i + 1,
    binId: b.binId,
    zoneId: b.zoneId,
    lat: b.lat,
    lng: b.lng,
    fillPct: b.fillPct,
    corridorSpeedKmh: SAMPLE_TRAFFIC.find((t) => t.zoneId === b.zoneId)?.estimatedSpeedKmh ?? 30,
    priorityScore: Math.round(b.fillPct * 10) / 10,
  }));

export const SAMPLE_DISPATCH: DispatchPlan = {
  generatedAtUtc: '2026-12-12T16:40:00Z',
  totalBinsMonitored: SAMPLE_BINS.length,
  priorityStopsCount: dispatchStops.length,
  estimatedDistanceSavedPct: 16.74,
  stops: dispatchStops,
};

export const SAMPLE_SUBSCRIPTIONS: Subscription[] = [
  { subscriptionId: 'SUB-1042', subscriberName: 'Ama Boateng', phoneNumber: '024 ••• 5512', zoneId: 'EAST_LEGON', tier: 'household_247', monthlyFeeGhs: 45, assignedBinId: 'BIN_EAST_LEGON_001', status: 'ACTIVE', createdAtUtc: '2026-07-02T09:00:00Z' },
  { subscriptionId: 'SUB-0988', subscriberName: 'Makola Traders Association', phoneNumber: '030 ••• 2210', zoneId: 'MAKOLA', tier: 'commercial_247', monthlyFeeGhs: 180, assignedBinId: 'BIN_MAKOLA_001', status: 'ACTIVE', createdAtUtc: '2026-06-18T09:00:00Z' },
  { subscriptionId: 'SUB-1107', subscriberName: 'Osu Oxford Street Mall', phoneNumber: '055 ••• 7781', zoneId: 'OSU', tier: 'commercial_247', monthlyFeeGhs: 180, assignedBinId: 'BIN_OSU_001', status: 'ACTIVE', createdAtUtc: '2026-08-11T09:00:00Z' },
];

export const SAMPLE_AUDIT: AuditEntry[] = [
  { id: 418, timestampUtc: '2026-12-12T16:42:00Z', actorId: 'lanepulse-ai', actorRole: 'system', action: 'SIGNAL_SPLIT_PROPOSED', targetId: 'CIRCLE', details: '+12 s green, Ring Road West. Over the 10 s limit, waiting for an officer.' },
  { id: 417, timestampUtc: '2026-12-12T16:05:00Z', actorId: 'lanepulse-ai', actorRole: 'system', action: 'SIGNAL_SPLIT_APPLIED', targetId: 'AIRPORT', details: '+8 s green, Motorway exit. Slow traffic, 30 km/h.' },
  { id: 416, timestampUtc: '2026-12-12T15:31:00Z', actorId: 'k.boateng', actorRole: 'ama_official', action: 'DISPATCH_APPROVED', targetId: 'BIN_MAKOLA_001', details: 'Trucks sent to clear drain grates on Ring Road.' },
  { id: 415, timestampUtc: '2026-12-12T13:10:00Z', actorId: 'k.owusu', actorRole: 'ama_official', action: 'SIGNAL_SPLIT_APPLIED', targetId: 'OSU', details: '-6 s green, side road. Football crowd ended.' },
  { id: 414, timestampUtc: '2026-12-12T11:48:00Z', actorId: 'safety-rule', actorRole: 'system', action: 'FALLBACK_FIXED_TIMING', targetId: 'KANESHIE', details: 'Camera offline. Reverted to fixed timing.' },
  { id: 413, timestampUtc: '2026-12-12T08:15:00Z', actorId: 'a.mensah', actorRole: 'ama_official', action: 'AI_CHANGE_UNDONE', targetId: 'ACHIMOTA', details: '+10 s green on N1 undone by officer.' },
];

/** Offline test-report figures. The live estimation API does not send these, so pages show them labelled as the test result. */
export const REPORT_SIGNAL_EFFICIENCY = { fixed_avg_delay_sec: 52.38, adaptive_avg_delay_sec: 23.06, delay_reduction_pct: 55.97 };
export const REPORT_WASTE_EFFICIENCY = { total_bins: 12, dispatched_bins: 5, fixed_route_km: 27.76, smart_dispatch_km: 23.11, distance_saved_pct: 16.74 };

export const SAMPLE_ESTIMATION: StateEstimation = {
  "energy_wls_loss_pct": 17.85,
  "energy_flagged_zones": [
    "MAKOLA",
    "MADINA"
  ],
  "traffic_kalman_rmse_raw": 7.081,
  "traffic_kalman_rmse_est": 5.431,
  "traffic_rmse_improvement_pct": 23.31,
  "adaptive_signal_efficiency": REPORT_SIGNAL_EFFICIENCY,
  "waste_dispatch_efficiency": REPORT_WASTE_EFFICIENCY
};

export const SAMPLE_ML: MlForecast = {
  "train_samples": 2137,
  "test_samples": 535,
  "naive_mae": 2.821,
  "ml_mae": 0.659,
  "naive_rmse": 3.979,
  "ml_rmse": 0.928,
  "mae_improvement_pct": 76.64,
  "beats_baseline": true
};

export const SAMPLE_ABLATIONS: Ablations = {
  "combiner_ablation": {
    "raw_records_shuffled": 149284,
    "in_mapper_records_shuffled": 3841,
    "record_reduction_pct": 97.43,
    "raw_shuffle_kb": 4846.81,
    "in_mapper_shuffle_kb": 135.01,
    "byte_reduction_pct": 97.21,
    "map_time_no_combiner_ms": 144.9,
    "map_time_in_mapper_ms": 100.4,
    "exact_numerical_equivalence": true
  },
  "skew_ablation": {
    "num_reducers": 4,
    "naive_zone_key_loads": [
      41252,
      60744,
      13781,
      33507
    ],
    "composite_key_loads": [
      39666,
      39692,
      37591,
      32335
    ],
    "naive_max_to_mean_ratio": 1.628,
    "composite_max_to_mean_ratio": 1.064
  },
  "scale_ablation": [
    {
      "rows": 10000,
      "sequential_sec": 0.0091,
      "parallel_mr_in_mapper_sec": 1.0051,
      "seq_rows_per_sec": 1095938,
      "mr_rows_per_sec": 9949
    },
    {
      "rows": 50000,
      "sequential_sec": 0.0535,
      "parallel_mr_in_mapper_sec": 0.9823,
      "seq_rows_per_sec": 934890,
      "mr_rows_per_sec": 50903
    },
    {
      "rows": 150000,
      "sequential_sec": 0.1522,
      "parallel_mr_in_mapper_sec": 1.0173,
      "seq_rows_per_sec": 985294,
      "mr_rows_per_sec": 147455
    }
  ]
};

/** From docs/figures/smartcity_mapreduce_outputs.json. */
export const SAMPLE_MAPREDUCE: MapReduceOutputs = {
  "runtime_sec": 0.465,
  "job1_traffic_profiles_count": 960,
  "job1_top10_congested_intersections": [
    {
      "intersection_id": "CIRCLE_INT_01",
      "hour": 18,
      "avg_vehicles": 51.12,
      "max_vehicles": 76,
      "min_speed_kmh": 28.06,
      "readings": 289
    },
    {
      "intersection_id": "CIRCLE_INT_03",
      "hour": 18,
      "avg_vehicles": 50.48,
      "max_vehicles": 72,
      "min_speed_kmh": 31.84,
      "readings": 254
    },
    {
      "intersection_id": "CIRCLE_INT_05",
      "hour": 18,
      "avg_vehicles": 50.4,
      "max_vehicles": 71,
      "min_speed_kmh": 29.6,
      "readings": 282
    },
    {
      "intersection_id": "CIRCLE_INT_04",
      "hour": 18,
      "avg_vehicles": 50.11,
      "max_vehicles": 71,
      "min_speed_kmh": 31.69,
      "readings": 280
    },
    {
      "intersection_id": "CIRCLE_INT_02",
      "hour": 18,
      "avg_vehicles": 49.33,
      "max_vehicles": 73,
      "min_speed_kmh": 27.0,
      "readings": 307
    },
    {
      "intersection_id": "CIRCLE_INT_01",
      "hour": 17,
      "avg_vehicles": 47.2,
      "max_vehicles": 70,
      "min_speed_kmh": 28.53,
      "readings": 298
    },
    {
      "intersection_id": "CIRCLE_INT_04",
      "hour": 8,
      "avg_vehicles": 47.18,
      "max_vehicles": 74,
      "min_speed_kmh": 29.05,
      "readings": 306
    },
    {
      "intersection_id": "CIRCLE_INT_05",
      "hour": 17,
      "avg_vehicles": 47.12,
      "max_vehicles": 67,
      "min_speed_kmh": 30.32,
      "readings": 299
    },
    {
      "intersection_id": "CIRCLE_INT_03",
      "hour": 8,
      "avg_vehicles": 47.08,
      "max_vehicles": 72,
      "min_speed_kmh": 28.73,
      "readings": 294
    },
    {
      "intersection_id": "CIRCLE_INT_02",
      "hour": 17,
      "avg_vehicles": 46.99,
      "max_vehicles": 73,
      "min_speed_kmh": 28.02,
      "readings": 289
    }
  ],
  "job2_energy_profiles_count": 192,
  "job2_flagged_anomaly_hours": 15,
  "job2_top_anomalies": [
    {
      "neighbourhood_id": "MAKOLA",
      "hour": 12,
      "mean_kwh": 6.719,
      "variance_kwh": 10.628,
      "mean_voltage_v": 216.52,
      "anomaly_flag": true,
      "readings": 403
    },
    {
      "neighbourhood_id": "MAKOLA",
      "hour": 14,
      "mean_kwh": 6.431,
      "variance_kwh": 8.412,
      "mean_voltage_v": 216.66,
      "anomaly_flag": true,
      "readings": 422
    },
    {
      "neighbourhood_id": "MAKOLA",
      "hour": 13,
      "mean_kwh": 6.533,
      "variance_kwh": 8.228,
      "mean_voltage_v": 216.53,
      "anomaly_flag": true,
      "readings": 367
    },
    {
      "neighbourhood_id": "MAKOLA",
      "hour": 15,
      "mean_kwh": 6.012,
      "variance_kwh": 7.331,
      "mean_voltage_v": 216.88,
      "anomaly_flag": true,
      "readings": 411
    },
    {
      "neighbourhood_id": "CIRCLE",
      "hour": 21,
      "mean_kwh": 5.853,
      "variance_kwh": 6.953,
      "mean_voltage_v": 218.67,
      "anomaly_flag": true,
      "readings": 386
    },
    {
      "neighbourhood_id": "CIRCLE",
      "hour": 19,
      "mean_kwh": 5.802,
      "variance_kwh": 6.526,
      "mean_voltage_v": 218.74,
      "anomaly_flag": true,
      "readings": 341
    },
    {
      "neighbourhood_id": "CIRCLE",
      "hour": 20,
      "mean_kwh": 6.007,
      "variance_kwh": 6.438,
      "mean_voltage_v": 218.28,
      "anomaly_flag": true,
      "readings": 400
    },
    {
      "neighbourhood_id": "MAKOLA",
      "hour": 11,
      "mean_kwh": 5.741,
      "variance_kwh": 6.395,
      "mean_voltage_v": 217.1,
      "anomaly_flag": true,
      "readings": 394
    },
    {
      "neighbourhood_id": "MAKOLA",
      "hour": 16,
      "mean_kwh": 5.21,
      "variance_kwh": 5.972,
      "mean_voltage_v": 217.58,
      "anomaly_flag": true,
      "readings": 379
    },
    {
      "neighbourhood_id": "MADINA",
      "hour": 21,
      "mean_kwh": 4.922,
      "variance_kwh": 5.041,
      "mean_voltage_v": 218.35,
      "anomaly_flag": true,
      "readings": 399
    }
  ],
  "job3_waste_zone_readiness": [
    {
      "zone_id": "EAST_LEGON",
      "total_bins": 10,
      "critical_bins_count": 1,
      "pct_over_threshold": 10.0,
      "avg_latest_fill_pct": 54.96,
      "priority_dispatch": false
    },
    {
      "zone_id": "OSU",
      "total_bins": 10,
      "critical_bins_count": 1,
      "pct_over_threshold": 10.0,
      "avg_latest_fill_pct": 47.9,
      "priority_dispatch": false
    },
    {
      "zone_id": "MADINA",
      "total_bins": 10,
      "critical_bins_count": 1,
      "pct_over_threshold": 10.0,
      "avg_latest_fill_pct": 46.84,
      "priority_dispatch": false
    },
    {
      "zone_id": "SPINTEX",
      "total_bins": 10,
      "critical_bins_count": 1,
      "pct_over_threshold": 10.0,
      "avg_latest_fill_pct": 40.71,
      "priority_dispatch": false
    },
    {
      "zone_id": "AIRPORT",
      "total_bins": 10,
      "critical_bins_count": 1,
      "pct_over_threshold": 10.0,
      "avg_latest_fill_pct": 52.41,
      "priority_dispatch": false
    },
    {
      "zone_id": "CIRCLE",
      "total_bins": 10,
      "critical_bins_count": 0,
      "pct_over_threshold": 0.0,
      "avg_latest_fill_pct": 31.86,
      "priority_dispatch": false
    },
    {
      "zone_id": "MAKOLA",
      "total_bins": 10,
      "critical_bins_count": 0,
      "pct_over_threshold": 0.0,
      "avg_latest_fill_pct": 52.47,
      "priority_dispatch": false
    },
    {
      "zone_id": "TEMA",
      "total_bins": 10,
      "critical_bins_count": 0,
      "pct_over_threshold": 0.0,
      "avg_latest_fill_pct": 43.59,
      "priority_dispatch": false
    }
  ],
  "job4_best_dispatch_window_per_zone": [
    {
      "zone_id": "MADINA",
      "hour": 12,
      "avg_fill_pct": 66.34,
      "avg_speed_kmh": 54.91,
      "avg_vehicles": 13.78,
      "dispatch_efficiency_score": 60.71,
      "recommended_window": true
    },
    {
      "zone_id": "OSU",
      "hour": 23,
      "avg_fill_pct": 52.86,
      "avg_speed_kmh": 57.71,
      "avg_vehicles": 3.38,
      "dispatch_efficiency_score": 50.84,
      "recommended_window": true
    },
    {
      "zone_id": "MAKOLA",
      "hour": 5,
      "avg_fill_pct": 52.12,
      "avg_speed_kmh": 56.49,
      "avg_vehicles": 8.89,
      "dispatch_efficiency_score": 49.07,
      "recommended_window": true
    },
    {
      "zone_id": "TEMA",
      "hour": 23,
      "avg_fill_pct": 50.68,
      "avg_speed_kmh": 57.83,
      "avg_vehicles": 2.98,
      "dispatch_efficiency_score": 48.85,
      "recommended_window": true
    },
    {
      "zone_id": "EAST_LEGON",
      "hour": 15,
      "avg_fill_pct": 50.07,
      "avg_speed_kmh": 56.94,
      "avg_vehicles": 7.4,
      "dispatch_efficiency_score": 47.52,
      "recommended_window": true
    },
    {
      "zone_id": "SPINTEX",
      "hour": 1,
      "avg_fill_pct": 48.85,
      "avg_speed_kmh": 57.86,
      "avg_vehicles": 3.29,
      "dispatch_efficiency_score": 47.1,
      "recommended_window": true
    },
    {
      "zone_id": "AIRPORT",
      "hour": 22,
      "avg_fill_pct": 49.3,
      "avg_speed_kmh": 57.23,
      "avg_vehicles": 6.16,
      "dispatch_efficiency_score": 47.02,
      "recommended_window": true
    },
    {
      "zone_id": "CIRCLE",
      "hour": 2,
      "avg_fill_pct": 48.04,
      "avg_speed_kmh": 56.95,
      "avg_vehicles": 7.48,
      "dispatch_efficiency_score": 45.6,
      "recommended_window": true
    }
  ]
};

/* Fallbacks for the civic screens, the same figures the API seeds, shown only when the API can't be reached. */

export const SAMPLE_AIR_FORECAST: AirForecast = {
  station: { stationId: 'AQ_EAST_LEGON', zoneId: 'EAST_LEGON', name: 'East Legon', aqi: 86, level: 'Dusty, take care', advice: 'Harmattan dust is up. If you have asthma, keep windows shut until the evening.', pm25: 31, sensorCount: 3, source: 'seed', lastUpdatedUtc: '2026-12-12T12:00:00Z' },
  hours: [
    { timeUtc: '2026-12-12T12:00:00Z', label: '12 pm', aqi: 86 },
    { timeUtc: '2026-12-12T15:00:00Z', label: '3 pm', aqi: 92 },
    { timeUtc: '2026-12-12T18:00:00Z', label: '6 pm', aqi: 78 },
    { timeUtc: '2026-12-12T21:00:00Z', label: '9 pm', aqi: 58 },
    { timeUtc: '2026-12-13T00:00:00Z', label: '12 am', aqi: 44 },
  ],
  bestTimeToGoOut: 'After 9 pm',
  conditions: { temperatureC: 33, rainOutlook: 'Friday', floodRisk: 'Watch', noise: 'Normal' },
};

const scenario = (scenarioId: string, name: string, madeBy: string, year: string, result: string, state: string, link: string | null): PlanningScenario =>
  ({ scenarioId, name, madeBy, mine: false, year, result, state, link, createdAtUtc: '2026-12-01T09:00:00Z' });

export const SAMPLE_SCENARIOS: PlanningScenario[] = [
  scenario('SCN_BRT_KASOA', 'BRT line, Circle to Kasoa', 'Akosua Mensah', '2035', 'Commute from Kasoa −24 min', 'With residents', '/planning/compare'),
  scenario('SCN_BASELINE_2040', 'Population if trends continue', 'AI baseline', '2040', 'Accra +1.4 million people', 'Baseline', '/planning/growth'),
  scenario('SCN_ODAW_DRAINS', 'Drain upgrade, Odaw basin', 'Kwame Boateng', '2030', 'Homes flooded each year −62%', 'Approved, 3 Nov', null),
  scenario('SCN_KANESHIE_LORRY', 'Move Kaneshie lorry park', 'Ama Owusu', '2032', 'Market congestion −30%, 400 traders moved', 'Draft', null),
  scenario('SCN_SCHOOL_SOLAR', 'Solar on all AMA schools', 'Akosua Mensah', '2030', 'Grid demand −11 MW at noon', 'Draft', null),
  scenario('SCN_ADABRAKA_6', 'Allow 6 storeys in Adabraka', 'Planning office', '2040', 'Homes for 38,000 more people', 'Turned down', null),
];

const proposal = (p: Partial<Proposal> & Pick<Proposal, 'proposalId' | 'area' | 'question' | 'status' | 'voteCount' | 'link'>): Proposal =>
  ({ closesAtUtc: null, caveat: '', outcome: '', yesPct: null, myVote: null, ...p });

export const SAMPLE_PROPOSALS: Proposal[] = [
  proposal({ proposalId: 'circle-bus-priority', area: 'Traffic lights · Circle', question: 'Should buses get the first green at Circle?', status: 'open', closesAtUtc: '2026-12-18T23:59:00Z', voteCount: 412, link: '/community/proposal' }),
  proposal({ proposalId: 'madina-night-bins', area: 'Bin routes · Madina', question: 'May bin trucks work at night to avoid traffic?', status: 'open', closesAtUtc: '2026-12-20T23:59:00Z', voteCount: 226, caveat: 'Trucks are loud after 22:00', link: '/community/discussion' }),
  proposal({ proposalId: 'night-water-pressure', area: 'Water · All areas', question: 'May the AI lower water pressure at night to cut leaks?', status: 'open', closesAtUtc: '2027-01-03T23:59:00Z', voteCount: 98, caveat: 'Upstairs taps may run slower', link: '/community/discussion' }),
  proposal({ proposalId: 'pedestrian-20s', area: 'Traffic lights · 8 junctions', question: 'Pedestrians always get at least 20 seconds to cross', status: 'decided', voteCount: 1340, yesPct: 68, outcome: 'Live since 25 Nov', link: '/community/result' }),
  proposal({ proposalId: 'school-bins-first', area: 'Bin routes · All areas', question: 'Bins near schools emptied first', status: 'decided', voteCount: 980, outcome: 'Live', link: '/community/result' }),
  proposal({ proposalId: 'no-clinic-cuts', area: 'Power · All areas', question: 'No AI power cuts to clinics', status: 'decided', voteCount: 2210, outcome: 'Live', link: '/community/result' }),
  proposal({ proposalId: 'quiet-flood-sms', area: 'Flood SMS · East Legon', question: 'Quiet flood SMS at night unless severe', status: 'decided', voteCount: 760, yesPct: 64, outcome: 'Live since 9 Dec', link: '/community/neighbourhood' }),
  proposal({ proposalId: 'adabraka-6-storeys', area: 'Building · Adabraka', question: 'Allow 6 storeys in Adabraka', status: 'decided', voteCount: 1905, yesPct: 41, outcome: 'Not adopted', link: '/community/result' }),
];

export const SAMPLE_SDG11: Sdg11Report = {
  generatedAtUtc: '2026-12-12T12:00:00Z',
  indicators: [
    { indicatorId: '11.1-water', target: '11.1', title: 'Homes with safe water and sanitation', value: '72%', detail: 'Goal 90% by 2030; 68% in 2023', status: 'behind', progressPct: 80, source: 'published' },
    { indicatorId: '11.2-transit', target: '11.2', title: 'People within 500 m of public transport', value: '61%', detail: 'Goal 80%; BRT plan would add 9 points', status: 'behind', progressPct: 76.3, source: 'published' },
    { indicatorId: '11.3-participation', target: '11.3', title: 'Residents taking part in city decisions', value: '8,920', detail: 'Votes this month; 31 of 39 neighbourhoods', status: 'on_track', progressPct: 79.5, source: 'published' },
    { indicatorId: '11.5-floods', target: '11.5', title: 'People affected by floods each year', value: '4,100', detail: 'Down from 9,800 in 2022', status: 'on_track', progressPct: 80, source: 'published' },
    { indicatorId: '11.6-waste', target: '11.6', title: 'Waste collected and managed', value: '84%', detail: 'Goal 95%; sensors began July 2026', status: 'on_track', progressPct: 88.4, source: 'published' },
    { indicatorId: '11.6-air', target: '11.6', title: 'Days with unhealthy air (PM2.5)', value: '96 a year', detail: 'Harmattan months are worst; goal under 60', status: 'off_track', progressPct: 62.5, source: 'published' },
    { indicatorId: '11.7-green', target: '11.7', title: 'People within 400 m of green space', value: '38%', detail: 'Goal 60%; few new parks planned', status: 'off_track', progressPct: 63.3, source: 'published' },
  ],
};
