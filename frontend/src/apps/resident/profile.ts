import { useCallback, useEffect, useState } from 'react';
import { load, save } from '../../lib/storage';
import { aqiCategory } from '../../lib/status';
import { fmtTime, relDay } from '../../lib/format';
import type { AirForecastPoint } from '../../types/redesign';

/** What the resident app remembers on this phone (no sign-in in Tier 1). */
export interface ResidentProfile {
  zoneId: string | null;
  phone: string;
  subscriptionId: string | null;
}

const KEY = 'resident';
const EVENT = 'sc-resident';
const DEFAULT: ResidentProfile = {
  zoneId: 'EAST_LEGON',
  phone: '0241234567',
  subscriptionId: null,
};

export function useProfile(): [ResidentProfile, (change: Partial<ResidentProfile>) => void] {
  const [p, setP] = useState<ResidentProfile>(() => load(KEY, DEFAULT));
  useEffect(() => {
    const on = () => setP(load(KEY, DEFAULT));
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  const update = useCallback((change: Partial<ResidentProfile>) => {
    const next = { ...load(KEY, DEFAULT), ...change };
    save(KEY, next);
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [p, update];
}

/** Areas the pilot doesn't cover use this id. */
export const OUTSIDE_PILOT = 'OUTSIDE';

/** One line of plain advice from the next 24 hours of forecast. */
export function airAdvice(points: AirForecastPoint[]): string {
  const nowIdx = Math.max(0, points.findIndex((p) => !p.measured) - 1);
  const now = points[nowIdx];
  if (!now) return 'No forecast yet.';
  const next = points.slice(nowIdx, nowIdx + 30);
  const peak = next.reduce((a, b) => (b.aqi > a.aqi ? b : a), now);
  if (now.aqi <= 50 && peak.aqi <= 50) return 'Good for a run or a walk today';
  if (now.aqi <= 100 && peak.aqi <= 100)
    return 'Fine for a run before 09:00, when the air is cleanest';
  if (now.aqi <= 100) {
    const t = new Date(peak.hourUtc);
    return `Fine now. ${aqiCategory(peak.aqi).word} ${relDay(t)} around ${fmtTime(t)}`;
  }
  return 'Children and people with asthma should stay away from busy roads today';
}

/** The summary above the chart. */
export function airSummary(points: AirForecastPoint[]): string {
  const nowIdx = Math.max(0, points.findIndex((p) => !p.measured) - 1);
  const now = points[nowIdx];
  const future = points.slice(nowIdx + 1);
  if (!now || future.length === 0) return 'No forecast yet.';
  const peak = future.reduce((a, b) => (b.aqi > a.aqi ? b : a));
  const t = new Date(peak.hourUtc);
  const nowCat = aqiCategory(now.aqi).word;
  const peakCat = aqiCategory(peak.aqi).word;
  if (peakCat === nowCat)
    return `${nowCat} now (${now.aqi}), and it should stay that way for the next 48 hours.`;
  return `${nowCat} now (${now.aqi}). Harmattan dust should push it to ${peakCat.toLowerCase()} ${relDay(t)}, peaking around ${peak.aqi} at ${fmtTime(t)}.`;
}

export const ADVICE_GROUPS = (peakAqi: number): { group: string; text: string }[] =>
  peakAqi > 100
    ? [
        {
          group: 'Children',
          text: 'Fine to play outside now. When it peaks, keep running games to the morning.',
        },
        {
          group: 'Older people',
          text: 'Fine to go out. At the peak, keep walks short and away from busy roads.',
        },
        {
          group: 'People with asthma',
          text: 'Carry your inhaler. Avoid busy roads around the peak.',
        },
      ]
    : [
        { group: 'Children', text: 'Fine to play outside.' },
        { group: 'Older people', text: 'Fine to go out. Mornings are cleanest.' },
        { group: 'People with asthma', text: 'Carry your inhaler as usual.' },
      ];
