import { useEffect, useState } from 'react';
import { PILOT_ZONES } from './place';

/**
 * The resident's home area, picked at sign-in (or changed later from Me). Home, Air, My bin, My
 * line, alerts and the report page all read it, so one choice changes them together. Kept in this
 * browser only.
 */
const KEY = 'smartcity.area';
const EVENT = 'smartcity:area';
export const DEFAULT_AREA = 'EAST_LEGON';

export const getArea = (): string => {
  try {
    const saved = window.localStorage.getItem(KEY);
    return saved && PILOT_ZONES.includes(saved) ? saved : DEFAULT_AREA;
  } catch {
    return DEFAULT_AREA;
  }
};

export const setArea = (zoneId: string): void => {
  if (!PILOT_ZONES.includes(zoneId)) return;
  try {
    window.localStorage.setItem(KEY, zoneId);
  } catch {
    // private mode: the choice lasts for this page only
  }
  window.dispatchEvent(new Event(EVENT));
};

/** The saved area, kept current when it changes on another screen or tab. */
export function useArea(): string {
  const [area, set] = useState(getArea);
  useEffect(() => {
    const refresh = (): void => set(getArea());
    window.addEventListener(EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);
  return area;
}
