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

const NAV_ITEMS: ReadonlyArray<{ id: ActiveTab; label: string; icon: typeof Truck }> = [
  { id: 'driver', label: 'Waste Driver', icon: Truck },
  { id: 'subscriber', label: '24/7 Subscriber', icon: Users },
  { id: 'ama', label: 'AMA Dashboard', icon: Building2 },
  { id: 'monitor', label: 'Live IoT Monitor', icon: Activity },
];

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
    <div className="flex min-h-screen flex-col bg-[#050811] text-slate-100 lg:flex-row">
      {/* Left Ultra-Modern Obsidian Sidebar */}
      <aside className="flex shrink-0 flex-col justify-between border-b border-white/[0.07] bg-[#080D18]/90 px-4 py-5 backdrop-blur-xl lg:w-64 lg:border-r lg:border-b-0">
        <div>
          <div className="flex items-center justify-between px-2 lg:block">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-400 to-teal-600 text-xs font-extrabold text-slate-950 shadow-[0_0_20px_rgba(16,185,129,0.35)]">
                SC
              </span>
              <div>
                <h1 className="text-sm font-bold tracking-tight text-white">SmartCity Accra</h1>
                <p className="text-[11px] text-slate-400">Urban Intelligence OS</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void loadAll()}
              aria-label="Refresh telemetry"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-white/[0.16] hover:bg-white/[0.07] hover:text-white lg:mt-5 lg:w-full lg:justify-center"
            >
              <RefreshCw className="h-3.5 w-3.5 text-emerald-400" />
              <span>Sync Telemetry</span>
            </button>
          </div>

          <nav className="mt-5 flex flex-wrap gap-1 lg:flex-col" aria-label="Main navigation">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`group relative flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    active
                      ? 'bg-emerald-500/12 text-emerald-300 ring-1 ring-emerald-500/25'
                      : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-100'
                  }`}
                >
                  {active && (
                    <span className="absolute left-0 top-2 bottom-2 hidden w-0.5 rounded-full bg-emerald-400 lg:block" />
                  )}
                  <Icon
                    className={`h-4 w-4 ${active ? 'text-emerald-400' : 'text-slate-500 group-hover:text-slate-300'}`}
                  />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="mt-6 hidden rounded-xl border border-white/[0.07] bg-white/[0.025] p-3.5 lg:block">
          <div className="flex items-center gap-2 text-[10px] font-bold tracking-widest uppercase text-emerald-400">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            <span>Live Telemetry</span>
          </div>
          <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-slate-100">
            <Radio className="h-3.5 w-3.5 text-sky-400" />
            EMR MapReduce + WLS
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">8 Accra Zones · Zero Paid APIs</p>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <main className="flex-1 px-4 py-6 sm:px-8 lg:py-7">
        <div className="mx-auto max-w-[1320px]">
          {offlineBanner && (
            <div className="mb-5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm font-medium text-amber-200">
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
