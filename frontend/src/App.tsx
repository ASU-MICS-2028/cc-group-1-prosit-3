import { Building2, RefreshCw, Truck, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { smartCityApi } from './api/smartCityApi';
import { AmaDashboardView } from './components/AmaDashboardView';
import { DriverView } from './components/DriverView';
import { SubscriberView } from './components/SubscriberView';
import type {
  CreateSubscriptionPayload,
  DispatchPlan,
  EnergyFeederState,
  SmartBin,
  SmartCitySummary,
  SubscriptionRecord,
  TrafficCorridorState,
} from './types/smartCity';

type ActiveTab = 'driver' | 'subscriber' | 'ama';

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('driver');
  const [bins, setBins] = useState<SmartBin[]>([]);
  const [dispatchPlan, setDispatchPlan] = useState<DispatchPlan | null>(null);
  const [subscriptions, setSubscriptions] = useState<SubscriptionRecord[]>([]);
  const [traffic, setTraffic] = useState<TrafficCorridorState[]>([]);
  const [energy, setEnergy] = useState<EnergyFeederState[]>([]);
  const [summary, setSummary] = useState<SmartCitySummary | null>(null);
  const [collectingBinId, setCollectingBinId] = useState<string | null>(null);
  const [offlineBanner, setOfflineBanner] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [b, d, s, t, e, sum] = await Promise.all([
        smartCityApi.getBins(),
        smartCityApi.getDispatchPlan(),
        smartCityApi.getSubscriptions(),
        smartCityApi.getTrafficStates(),
        smartCityApi.getEnergyStates(),
        smartCityApi.getSummary(),
      ]);
      setBins(b);
      setDispatchPlan(d);
      setSubscriptions(s);
      setTraffic(t);
      setEnergy(e);
      setSummary(sum);
      setOfflineBanner(null);
    } catch {
      setOfflineBanner(
        'Backend API unreachable — start the .NET 10 API on port 8000 to load live state.',
      );
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleCollectBin(binId: string): Promise<void> {
    setCollectingBinId(binId);
    try {
      await smartCityApi.collectBin(binId, 'DRV_ACCRA_01');
      await loadAll();
    } finally {
      setCollectingBinId(null);
    }
  }

  async function handleSubscribe(payload: CreateSubscriptionPayload): Promise<void> {
    await smartCityApi.createSubscription(payload);
    await loadAll();
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-slate-900 text-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight">SmartCity Accra</h1>
            <p className="text-xs text-slate-300">
              IoT · WLS &amp; Kalman State Estimation · AWS EMR MapReduce
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('driver')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                activeTab === 'driver'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
            >
              <Truck className="h-4 w-4" />
              <span>Waste Driver</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('subscriber')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                activeTab === 'subscriber'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
            >
              <Users className="h-4 w-4" />
              <span>24/7 Subscriber</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('ama')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                activeTab === 'ama'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
            >
              <Building2 className="h-4 w-4" />
              <span>AMA Dashboard</span>
            </button>
            <button
              type="button"
              onClick={() => void loadAll()}
              aria-label="Refresh telemetry"
              className="inline-flex items-center rounded-lg bg-slate-800 p-2 text-slate-200 hover:bg-slate-700"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        {offlineBanner && (
          <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            {offlineBanner}
          </div>
        )}

        {activeTab === 'driver' && (
          <DriverView
            bins={bins}
            dispatchPlan={dispatchPlan}
            collectingBinId={collectingBinId}
            onCollectBin={(id) => void handleCollectBin(id)}
          />
        )}
        {activeTab === 'subscriber' && (
          <SubscriberView subscriptions={subscriptions} onSubscribe={handleSubscribe} />
        )}
        {activeTab === 'ama' && (
          <AmaDashboardView summary={summary} traffic={traffic} energy={energy} />
        )}
      </main>
    </div>
  );
}

export default App;
