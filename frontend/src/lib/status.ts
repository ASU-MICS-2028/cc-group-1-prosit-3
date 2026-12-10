import type { StatusKind } from './names';

/**
 * Bin thresholds. Settings (C14) says a bin is full at 80%. Which words the
 * in-between band uses is still an open question for Mubarak.
 */
export const BIN_FULL_AT = 80;
export const BIN_WATCH_AT = 60;

export function binStatus(fillPct: number | null | undefined): { kind: StatusKind; word: string } {
  if (fillPct == null || Number.isNaN(fillPct)) return { kind: 'unknown', word: 'No reading' };
  if (fillPct >= BIN_FULL_AT) return { kind: 'act', word: 'Full' };
  if (fillPct >= BIN_WATCH_AT) return { kind: 'watch', word: 'Filling up' };
  return { kind: 'good', word: 'Room left' };
}

/** A sensor that has not reported for this long is shown as "No reading". */
export const SENSOR_SILENT_AFTER_MS = 60 * 60_000;

export type AqiClass = 'good' | 'moderate' | 'usg' | 'unhealthy' | 'very' | 'haz';

/** US EPA AQI categories. */
export function aqiCategory(aqi: number): { cls: AqiClass; word: string; kind: StatusKind } {
  if (aqi <= 50) return { cls: 'good', word: 'Good', kind: 'good' };
  if (aqi <= 100) return { cls: 'moderate', word: 'Moderate', kind: 'watch' };
  if (aqi <= 150) return { cls: 'usg', word: 'Unhealthy for sensitive groups', kind: 'watch' };
  if (aqi <= 200) return { cls: 'unhealthy', word: 'Unhealthy', kind: 'act' };
  if (aqi <= 300) return { cls: 'very', word: 'Very unhealthy', kind: 'act' };
  return { cls: 'haz', word: 'Hazardous', kind: 'act' };
}

export const STATUS_WORD: Record<StatusKind, string> = {
  good: 'Good',
  watch: 'Watch',
  act: 'Act now',
  unknown: 'No reading',
};
