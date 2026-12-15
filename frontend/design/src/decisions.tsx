import { useState } from 'react';
import { ApiError, postJson } from './api';
import { usePoll } from './sim';

/** A staff decision the API keeps in the audit log: who made it, when, and about what. */
export interface StaffDecision {
  id: number;
  area: string;
  decision: string;
  target: string;
  text: string;
  by: string;
  atUtc: string;
}

export type DecisionArea = 'routes' | 'signals' | 'ai_change' | 'grid' | 'water';

/**
 * The latest decision staff made about one thing (a route plan, a signal change, an AI change), read from the API so
 * it survives a reload and shows for every officer. `decide` records a new one in the audit log.
 */
export function useDecision(
  area: DecisionArea,
  target: string,
): {
  last: StaffDecision | null;
  all: StaffDecision[];
  decide: (decision: string, detail?: string) => Promise<boolean>;
  decideOn: (other: string, decision: string, detail?: string) => Promise<boolean>;
  busy: boolean;
  error: string | null;
} {
  const { data, set } = usePoll<StaffDecision[]>(`/api/v1/decisions?area=${area}&limit=50`, 30000);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const last = (data ?? []).find((d) => d.target === target) ?? null;
  const decideOn = async (on: string, decision: string, detail?: string): Promise<boolean> => {
    setBusy(true);
    setError(null);
    try {
      const made = await postJson<StaffDecision>('/api/v1/decisions', { area, decision, target: on, detail });
      set([made, ...(data ?? [])]);
      return true;
    } catch (problem) {
      setError(problem instanceof ApiError ? problem.message : 'Could not reach the city API, so nothing was recorded.');
      return false;
    } finally {
      setBusy(false);
    }
  };
  const decide = (decision: string, detail?: string): Promise<boolean> => decideOn(target, decision, detail);
  return { last, all: data ?? [], decide, decideOn, busy, error };
}
