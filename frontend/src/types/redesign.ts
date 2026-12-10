/**
 * Shapes for the endpoints listed in issue #33 (not in the API yet). The mock
 * module in src/api/mockApi.ts returns these until Bernard's endpoints land.
 */
import type { StatusKind } from '../lib/names';

export interface Explanation {
  /** The decision in one sentence. */
  decision: string;
  /** The 2 to 4 inputs that mattered most. */
  inputs: { label: string; value: string }[];
  /** Model name and version, e.g. "Traffic forecast 1.4.0". */
  model: string;
}

export interface AirStation {
  stationId: string;
  displayName: string;
  zoneId: string;
  lat: number;
  lng: number;
}

export interface AirForecastPoint {
  hourUtc: string;
  aqi: number;
  aqiLow: number;
  aqiHigh: number;
  measured: boolean;
}

export interface AirForecast {
  station: AirStation;
  distanceKm: number;
  generatedAtUtc: string;
  points: AirForecastPoint[];
}

export type AlertSystem = 'Waste' | 'Traffic' | 'Energy' | 'Water & flooding' | 'Air';
export type AlertStatus = 'Open' | 'Acknowledged' | 'Assigned' | 'Work order created' | 'Resolved';

export interface CityAlert {
  alertId: string;
  severity: StatusKind;
  system: AlertSystem;
  what: string;
  where: string;
  zoneId: string;
  targetId: string;
  sinceUtc: string;
  assignee: string | null;
  status: AlertStatus;
  acknowledgedBy?: string;
  acknowledgedAtUtc?: string;
  /** Shown to residents of the area (flood warning, collection delay). */
  forResidents?: { title: string; body: string };
  explanation?: Explanation;
}

export type DecisionResponse = 'accepted' | 'changed' | 'kept' | 'auto' | 'overridden';

export interface Decision {
  decisionId: string;
  atUtc: string;
  system: AlertSystem | 'Reports';
  suggestion: string;
  inputs: string;
  model: string;
  response: DecisionResponse;
  responseText: string;
  by: string;
  reason: string;
}

export type ReportCategory =
  | 'Bin full or overflowing'
  | 'Illegal dumping'
  | 'Blocked drain or flooding'
  | 'Broken streetlight'
  | 'Burst or leaking pipe'
  | 'Traffic light not working'
  | 'Pothole'
  | 'Bad smell or smoke'
  | 'Something else';

export type ReportStatus = 'Sent' | 'Received' | 'Assigned' | 'Fixed';

export interface NewReport {
  category: ReportCategory;
  description: string;
  lat: number;
  lng: number;
  address: string;
  landmark: string;
  photoCount: number;
  hasVoiceNote: boolean;
  contact: 'text' | 'call' | 'none';
  phone?: string;
  joinsReportId?: string;
}

export interface CitizenReport extends NewReport {
  reportId: string;
  zoneId: string;
  status: ReportStatus;
  assignedTo: string;
  createdAtUtc: string;
}

export interface NearbyReports {
  reportId: string;
  category: ReportCategory;
  count: number;
  firstAtUtc: string;
  assignedTo: string;
  where: string;
}

export interface Classification {
  category: ReportCategory;
  confidence: number;
}

export interface SdgFigure {
  id: string;
  label: string;
  value: string;
  comparison: string;
  method: string;
  /** null until there is a full month of readings. */
  ready: boolean;
}

export interface AirDaysMonth {
  month: string;
  good: number;
  moderate: number;
  usg: number;
  unhealthy: number;
}

export interface SdgDashboard {
  updatedAtUtc: string;
  since: string;
  figures: SdgFigure[];
  airDays: AirDaysMonth[];
  airDaysMethod: string;
}

export interface TrafficHourRow {
  hour_start: string;
  zone_id: string;
  zone_name: string;
  intersections: number;
  /** null when fewer than 10 vehicles were counted (shown as <10). */
  vehicle_count: number | null;
  avg_speed_kmh: number | null;
}

export interface DatasetColumn {
  name: string;
  meaning: string;
  type: string;
}

export interface Dataset {
  id: string;
  title: string;
  description: string;
  updateFrequency: string;
  lastUpdatedUtc: string;
  covers: string;
  rowCount: number;
  formats: string[];
  licence: string;
  columns: DatasetColumn[];
  apiExample: string;
}
