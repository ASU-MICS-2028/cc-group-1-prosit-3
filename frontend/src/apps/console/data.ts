import { createContext, useContext } from 'react';
import type { Resource } from '../../lib/runtime';
import type { CityAlert } from '../../types/redesign';
import type { EnergyFeederState, SmartBin, TrafficCorridorState } from '../../types/smartCity';

/** Demo officer until sign-in lands (#33 Tier 2). */
export const OFFICER = { name: 'Akosua Mensah', initials: 'AM' };

export type Range = 'today' | '7d' | '30d';
export const RANGE_LABEL: Record<Range, string> = {
  today: 'Today',
  '7d': '7 days',
  '30d': '30 days',
};
export const RANGE_MS: Record<Range, number> = {
  today: 0,
  '7d': 7 * 86_400_000,
  '30d': 30 * 86_400_000,
};

export interface ConsoleData {
  /** '' means all pilot areas. */
  area: string;
  range: Range;
  bins: Resource<SmartBin[]>;
  traffic: Resource<TrafficCorridorState[]>;
  energy: Resource<EnergyFeederState[]>;
  /** Built from the three above, filtered by area. */
  alerts: CityAlert[];
  /** Re-reads alert state after an action. */
  refreshAlerts: () => void;
  loading: boolean;
  failed: boolean;
  updatedAt: Date | null;
  fromCache: boolean;
}

export const ConsoleContext = createContext<ConsoleData | null>(null);

export function useConsole(): ConsoleData {
  const c = useContext(ConsoleContext);
  if (!c) throw new Error('useConsole outside ConsoleApp');
  return c;
}
