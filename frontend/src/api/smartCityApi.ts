import type {
  CollectBinResponse,
  CreateSubscriptionPayload,
  DispatchPlan,
  EnergyFeederState,
  SmartBin,
  SmartCitySummary,
  SubscriptionRecord,
  TrafficCorridorState,
} from '../types/smartCity';

const API_BASE = '/api/v1';

/** Roles the API checks in `X-User-Role` (demo auth, see #33 Tier 2). */
export type ApiRole = 'resident' | 'driver' | 'ama_official' | 'auditor';

async function fetchJson<T>(path: string, init?: RequestInit, role?: ApiRole): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(role ? { 'X-User-Role': role } : {}),
      ...(init?.headers ?? {}),
    },
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `Request failed with status ${response.status}`);
  }
  return (await response.json()) as T;
}

export const smartCityApi = {
  getBins: (zoneId?: string): Promise<SmartBin[]> =>
    fetchJson<SmartBin[]>(
      zoneId ? `/waste/bins?zoneId=${encodeURIComponent(zoneId)}` : '/waste/bins',
    ),
  getDispatchPlan: (): Promise<DispatchPlan> => fetchJson<DispatchPlan>('/waste/dispatch'),
  collectBin: (
    binId: string,
    driverId: string,
    notes = 'Collected via driver app',
  ): Promise<CollectBinResponse> =>
    fetchJson<CollectBinResponse>(
      `/waste/bins/${encodeURIComponent(binId)}/collect`,
      { method: 'POST', body: JSON.stringify({ driverId, notes }) },
      'driver',
    ),
  getSubscriptions: (): Promise<SubscriptionRecord[]> =>
    fetchJson<SubscriptionRecord[]>('/subscriptions'),
  createSubscription: (payload: CreateSubscriptionPayload): Promise<SubscriptionRecord> =>
    fetchJson<SubscriptionRecord>(
      '/subscriptions',
      { method: 'POST', body: JSON.stringify(payload) },
      'resident',
    ),
  getTrafficStates: (): Promise<TrafficCorridorState[]> =>
    fetchJson<TrafficCorridorState[]>('/traffic/state'),
  getEnergyStates: (): Promise<EnergyFeederState[]> =>
    fetchJson<EnergyFeederState[]>('/energy/state'),
  getSummary: (): Promise<SmartCitySummary> => fetchJson<SmartCitySummary>('/analytics/summary'),
};
