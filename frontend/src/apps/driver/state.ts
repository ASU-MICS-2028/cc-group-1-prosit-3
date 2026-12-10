import { useCallback, useEffect, useMemo, useState } from 'react';
import { load, save } from '../../lib/storage';
import type { DispatchStop } from '../../types/smartCity';

/** Demo truck and driver until sign-in lands (#33 Tier 2). */
export const TRUCK = 'GR 4821-23';
export const DRIVER_ID = 'DRV_GR4821';
/** Seconds the driver has to undo "Collected" before it is sent. */
export const UNDO_SECONDS = 10;

export type SkipReason = 'Blocked' | 'Gate locked' | 'Bin damaged' | 'Unsafe';

export interface LogEntry {
  status: 'collected' | 'skipped';
  at: number;
  reason?: SkipReason;
  photo?: boolean;
}
export type DriverLog = Record<string, LogEntry>;

/** Access notes the office keeps per bin. Needs an API field; kept here for now. */
export const ACCESS: Record<string, string> = {
  BIN_MAKOLA_001:
    'Gate locked after 18:00. Enter from Kojo Thompson Road, beside the cloth sellers.',
  BIN_CIRCLE_001:
    'Bin is under the footbridge on the Ring Road side. Park in the lay-by, not on the slip road.',
  BIN_MADINA_001:
    'Market lorry park. Ask the station master to move the trotros blocking the bin after 10:00.',
};

const EVENT = 'sc-driver';
const today = (): string => new Date().toISOString().slice(0, 10);
const logKey = (): string => `driver:log:${today()}`;
const routeKey = (): string => `driver:route:${today()}`;
const seenKey = (): string => `driver:seen:${today()}`;

function ping(): void {
  window.dispatchEvent(new Event(EVENT));
}

function useStored<T>(key: () => string, fallback: T): T {
  const [value, setValue] = useState<T>(() => load(key(), fallback));
  useEffect(() => {
    const on = () => setValue(load(key(), fallback));
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
    // key and fallback are module-level helpers and literals
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return value;
}

/** What the driver did at each stop today, kept on the phone. */
export function useDriverLog(): [DriverLog, (binId: string, entry: LogEntry | null) => void] {
  const log = useStored<DriverLog>(logKey, {});
  const set = useCallback((binId: string, entry: LogEntry | null) => {
    const all = load<DriverLog>(logKey(), {});
    if (entry) all[binId] = entry;
    else delete all[binId];
    save(logKey(), all);
    ping();
  }, []);
  return [log, set];
}

/**
 * Today's route: every stop the planner has given this truck today, in the
 * order first seen. Collected bins drop out of the dispatch plan once emptied,
 * so the phone keeps them to show what's done. Stops that arrive after the
 * driver last looked are "added by the office".
 */
export function useRoute(plan: DispatchStop[] | null, ignoreSaved: boolean) {
  const saved = useStored<DispatchStop[]>(routeKey, []);
  const seen = useStored<string[]>(seenKey, []);

  const stops = useMemo(() => {
    if (!plan) return ignoreSaved ? [] : saved;
    const base = ignoreSaved ? [] : saved;
    const known = new Set(base.map((s) => s.binId));
    return [
      ...base,
      ...[...plan]
        .sort((a, b) => a.priorityRank - b.priorityRank)
        .filter((s) => !known.has(s.binId)),
    ];
  }, [plan, saved, ignoreSaved]);

  useEffect(() => {
    if (ignoreSaved || stops.length === saved.length) return;
    save(routeKey(), stops);
    if (seen.length === 0)
      save(
        seenKey(),
        stops.map((s) => s.binId),
      );
    ping();
  }, [stops, saved.length, seen.length, ignoreSaved]);

  const added = seen.length ? stops.filter((s) => !seen.includes(s.binId)) : [];
  const acknowledge = useCallback(() => {
    save(
      seenKey(),
      stops.map((s) => s.binId),
    );
    ping();
  }, [stops]);

  return { stops, added, acknowledge };
}
