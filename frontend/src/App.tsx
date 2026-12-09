import { Activity, Building2, Radio, RefreshCw, Truck, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { smartCityApi } from './api/smartCityApi';
import { AmaDashboardView } from './components/AmaDashboardView';
import { DriverView } from './components/DriverView';
import { MonitoringView } from './components/MonitoringView';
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

type ActiveTab = 'driver' | 'subscriber' | 'ama' | 'monitor';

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
    <div className="flex min-h-screen flex-col bg-[#F7F8FA] lg:flex-row">
      {/* Left Civic Command Rail */}
      <aside className="flex shrink-0 flex-col justify-between bg-[#0B1524] px-5 py-6 text-white lg:w-64">
        <div>
          <div className="flex items-center justify-between lg:block">
            <div>
              <h1 className="text-xl font-bold tracking-tight text-white">SmartCity Accra</h1>
              <p className="text-xs text-slate-400">AMA Urban Intelligence</p>
            </div>
            <button
              type="button"
              onClick={() => void loadAll()}
              aria-label="Refresh telemetry"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#142237] px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700 lg:mt-4 lg:w-full lg:justify-center"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Sync Telemetry</span>
            </button>
          </div>

          <nav className="mt-6 flex flex-wrap gap-2 lg:flex-col" aria-label="Main navigation">
            <button
              type="button"
              onClick={() => setActiveTab('driver')}
              className={`inline-flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                activeTab === 'driver'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-[#142237]/70 text-slate-300 hover:bg-[#142237] hover:text-white'
              }`}
            >
              <Truck className="h-4 w-4" />
              <span>Waste Driver</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('subscriber')}
              className={`inline-flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                activeTab === 'subscriber'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-[#142237]/70 text-slate-300 hover:bg-[#142237] hover:text-white'
              }`}
            >
              <Users className="h-4 w-4" />
              <span>24/7 Subscriber</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('ama')}
              className={`inline-flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                activeTab === 'ama'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-[#142237]/70 text-slate-300 hover:bg-[#142237] hover:text-white'
              }`}
            >
              <Building2 className="h-4 w-4" />
              <span>AMA Dashboard</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('monitor')}
              className={`inline-flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                activeTab === 'monitor'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-[#142237]/70 text-slate-300 hover:bg-[#142237] hover:text-white'
              }`}
            >
              <Activity className="h-4 w-4" />
              <span>Live IoT Monitor</span>
            </button>
          </nav>
        </div>

        <div className="mt-6 hidden rounded-xl border border-slate-800 bg-[#142237] p-4 lg:block">
          <div className="flex items-center gap-2 text-[11px] font-bold tracking-wider uppercase text-emerald-400">
            <Radio className="h-3.5 w-3.5" />
            <span>Live Telemetry</span>
          </div>
          <p className="mt-1.5 text-xs font-semibold text-white">EMR MapReduce + WLS</p>
          <p className="mt-0.5 text-[11px] text-slate-400">8 Accra Zones · Zero Paid APIs</p>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <main className="flex-1 px-4 py-6 sm:px-8 lg:py-8">
        <div className="mx-auto max-w-6xl">
          {offlineBanner && (
            <div className="mb-5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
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
          {activeTab === 'monitor' && (
            <MonitoringView
              energy={energy}
              traffic={traffic}
              bins={bins}
              onRefresh={() => void loadAll()}
            />
          )}
        </div>
      </main>
    </div>
  );
}

export default App;
