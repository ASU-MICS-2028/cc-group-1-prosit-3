import { Activity, AlertTriangle, Cpu, Gauge, Zap } from 'lucide-react';
import type { EnergyFeederState, SmartCitySummary, TrafficCorridorState } from '../types/smartCity';

interface AmaDashboardViewProps {
  summary: SmartCitySummary | null;
  traffic: TrafficCorridorState[];
  energy: EnergyFeederState[];
}

function getCongestionBadge(level: TrafficCorridorState['congestionLevel']): string {
  switch (level) {
    case 'SEVERE':
      return 'bg-red-50 text-red-700 border-red-200';
    case 'HIGH':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'MODERATE':
      return 'bg-indigo-50 text-indigo-700 border-indigo-200';
    case 'FREE_FLOW':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
}

export function AmaDashboardView({ summary, traffic, energy }: AmaDashboardViewProps) {
  return (
    <section className="space-y-6" aria-label="AMA SmartCity Operations Dashboard">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">
          AMA SmartCity Command Center
        </h2>
        <p className="text-sm text-slate-500">
          Unified Lambda Architecture view · Live State Estimation (Speed) + AWS EMR MapReduce
          (Batch)
        </p>
      </div>

      {/* 4 Elevated KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider uppercase text-slate-500">
              Avg Corridor Speed
            </span>
            <span className="rounded-lg bg-indigo-50 p-2 text-indigo-600">
              <Gauge className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {summary?.avgCorridorSpeedKmh ?? 0}{' '}
            <span className="text-sm font-medium text-slate-500">km/h</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Worst hotspot: <b className="text-red-700">{summary?.mostCongestedZone ?? '—'}</b>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider uppercase text-slate-500">
              WLS Grid Loss
            </span>
            <span className="rounded-lg bg-red-50 p-2 text-red-600">
              <Zap className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold text-red-700">
            {summary?.estimatedGridLossPct ?? 0}%
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {summary?.flaggedEnergyFeeders ?? 0} feeders flagged for loss/theft
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider uppercase text-slate-500">
              Critical Smart Bins
            </span>
            <span className="rounded-lg bg-amber-50 p-2 text-amber-600">
              <AlertTriangle className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {summary?.criticalBinsCount ?? 0} / {summary?.activeSmartBins ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">Bins &ge;80% full awaiting pickup</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider uppercase text-slate-500">
              ML Forecast MAE
            </span>
            <span className="rounded-lg bg-emerald-50 p-2 text-emerald-700">
              <Cpu className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold text-emerald-700">-76.6%</p>
          <p className="mt-1 text-xs text-slate-500">vs. naive persistence baseline</p>
        </div>
      </div>

      {/* MapReduce EMR Ablation Proof Strip */}
      <div className="grid gap-4 rounded-2xl bg-[#0B1524] p-5 text-white shadow-sm sm:grid-cols-3">
        <div className="flex items-center gap-3">
          <span className="rounded-xl bg-emerald-500/20 p-2.5 text-emerald-400">
            <Activity className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs font-medium text-slate-400">In-Mapper Combining Shuffle</p>
            <p className="text-lg font-bold text-emerald-400">-97.21% Bytes Shuffled</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="rounded-xl bg-indigo-500/20 p-2.5 text-indigo-300">
            <Gauge className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs font-medium text-slate-400">Accra Key-Skew Partitioning</p>
            <p className="text-lg font-bold text-indigo-300">1.628&times; &rarr; 1.064&times;</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="rounded-xl bg-amber-500/20 p-2.5 text-amber-300">
            <Zap className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs font-medium text-slate-400">Adaptive Signal Delay Saved</p>
            <p className="text-lg font-bold text-amber-300">-55.97% Mean Wait</p>
          </div>
        </div>
      </div>

      {/* 2-Column Live State Tables */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-base font-semibold text-slate-900">
            Traffic Kalman State &amp; Adaptive Signal Splits
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            90s signal cycle dynamically allocated from Kalman-estimated queue density
          </p>
          <div className="mt-4 space-y-2.5">
            {traffic.map((t) => {
              const pct = Math.min(100, Math.round((t.recommendedGreenSplitSec / 90) * 100));
              return (
                <div
                  key={t.zoneId}
                  className="rounded-xl border border-slate-100 bg-slate-50/70 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="text-sm font-semibold text-slate-900">{t.corridorName}</span>
                      <span className="ml-2 text-xs text-slate-500">
                        {t.estimatedVehicleCount} veh · {t.estimatedSpeedKmh} km/h
                      </span>
                    </div>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${getCongestionBadge(t.congestionLevel)}`}
                    >
                      {t.congestionLevel} · {t.recommendedGreenSplitSec}s
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-indigo-600"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-base font-semibold text-slate-900">
            Energy Grid WLS State &amp; Loss Detection
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Weighted Least Squares residual check comparing smart meters vs. bus voltage sag
          </p>
          <div className="mt-4 space-y-2.5">
            {energy.map((e) => {
              const ratio = Math.min(
                100,
                Math.round((e.measuredKw / Math.max(e.estimatedKw, 1)) * 100),
              );
              return (
                <div
                  key={e.feederId}
                  className="rounded-xl border border-slate-100 bg-slate-50/70 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="text-sm font-semibold text-slate-900">{e.feederId}</span>
                      <span className="ml-2 text-xs text-slate-500">
                        {e.measuredKw} kW metered / <b>{e.estimatedKw} kW</b> WLS ·{' '}
                        {e.estimatedVoltageV} V
                      </span>
                    </div>
                    {e.lossOrFaultDetected ? (
                      <span className="rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-[11px] font-bold text-red-700">
                        LOSS / FAULT
                      </span>
                    ) : (
                      <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                        NORMAL
                      </span>
                    )}
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full rounded-full ${e.lossOrFaultDetected ? 'bg-red-600' : 'bg-emerald-600'}`}
                      style={{ width: `${ratio}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
