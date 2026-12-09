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

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `Request failed with status ${response.status}`);
  }
  return (await response.json()) as T;
}

export const smartCityApi = {
  getBins: (): Promise<SmartBin[]> => fetchJson<SmartBin[]>('/waste/bins'),
  getDispatchPlan: (): Promise<DispatchPlan> => fetchJson<DispatchPlan>('/waste/dispatch'),
  collectBin: (binId: string, driverId: string): Promise<CollectBinResponse> =>
    fetchJson<CollectBinResponse>(`/waste/bins/${encodeURIComponent(binId)}/collect`, {
      method: 'POST',
      body: JSON.stringify({ driverId, notes: 'Collected via Driver PWA' }),
    }),
  getSubscriptions: (): Promise<SubscriptionRecord[]> =>
    fetchJson<SubscriptionRecord[]>('/subscriptions'),
  createSubscription: (payload: CreateSubscriptionPayload): Promise<SubscriptionRecord> =>
    fetchJson<SubscriptionRecord>('/subscriptions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getTrafficStates: (): Promise<TrafficCorridorState[]> =>
    fetchJson<TrafficCorridorState[]>('/traffic/state'),
  getEnergyStates: (): Promise<EnergyFeederState[]> =>
    fetchJson<EnergyFeederState[]>('/energy/state'),
  getSummary: (): Promise<SmartCitySummary> => fetchJson<SmartCitySummary>('/analytics/summary'),
};
