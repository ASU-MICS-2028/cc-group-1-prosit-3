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
      return 'bg-rose-500/15 text-rose-300 border-rose-500/30';
    case 'HIGH':
      return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
    case 'MODERATE':
      return 'bg-sky-500/15 text-sky-300 border-sky-500/30';
    case 'FREE_FLOW':
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
  }
}

export function AmaDashboardView({ summary, traffic, energy }: AmaDashboardViewProps) {
  return (
    <section className="space-y-6" aria-label="AMA SmartCity Operations Dashboard">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-white">
          AMA SmartCity Command Center
        </h2>
        <p className="mt-0.5 text-sm text-slate-400">
          Unified Lambda Architecture · Live State Estimation (Speed) + AWS EMR MapReduce (Batch)
        </p>
      </div>

      {/* 4 Elevated KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-white/[0.08] bg-[#0B1221] p-5 shadow-lg shadow-black/30">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-wider uppercase text-slate-400">
              Avg Corridor Speed
            </span>
            <span className="rounded-lg bg-sky-500/15 p-2 text-sky-400">
              <Gauge className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-mono text-3xl font-bold text-white">
            {summary?.avgCorridorSpeedKmh ?? 0}{' '}
            <span className="font-sans text-sm font-normal text-slate-400">km/h</span>
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Worst hotspot: <b className="text-rose-400">{summary?.mostCongestedZone ?? '—'}</b>
          </p>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#0B1221] p-5 shadow-lg shadow-black/30">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-wider uppercase text-slate-400">
              WLS Grid Loss
            </span>
            <span className="rounded-lg bg-rose-500/15 p-2 text-rose-400">
              <Zap className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-mono text-3xl font-bold text-rose-400">
            {summary?.estimatedGridLossPct ?? 0}%
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {summary?.flaggedEnergyFeeders ?? 0} feeders flagged for loss/theft
          </p>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#0B1221] p-5 shadow-lg shadow-black/30">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-wider uppercase text-slate-400">
              Critical Smart Bins
            </span>
            <span className="rounded-lg bg-amber-500/15 p-2 text-amber-400">
              <AlertTriangle className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-mono text-3xl font-bold text-white">
            {summary?.criticalBinsCount ?? 0} / {summary?.activeSmartBins ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-400">Bins &ge;80% full awaiting pickup</p>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#0B1221] p-5 shadow-lg shadow-black/30">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-wider uppercase text-slate-400">
              ML Forecast MAE
            </span>
            <span className="rounded-lg bg-emerald-500/15 p-2 text-emerald-400">
              <Cpu className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-mono text-3xl font-bold text-emerald-400">-76.6%</p>
          <p className="mt-1 text-xs text-slate-400">vs. naive persistence baseline</p>
        </div>
      </div>

      {/* MapReduce EMR Ablation Proof Strip */}
      <div className="grid gap-4 rounded-2xl border border-emerald-500/20 bg-gradient-to-r from-[#0C1829] via-[#0D1E2E] to-[#0B2227] p-5 shadow-xl shadow-black/30 sm:grid-cols-3">
        <div className="flex items-center gap-3.5">
          <span className="rounded-xl bg-emerald-500/15 p-2.5 text-emerald-400 ring-1 ring-emerald-400/25">
            <Activity className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs text-slate-400">In-Mapper Combining Shuffle</p>
            <p className="font-mono text-lg font-bold text-emerald-300">-97.21% Bytes Shuffled</p>
          </div>
        </div>
        <div className="flex items-center gap-3.5">
          <span className="rounded-xl bg-sky-500/15 p-2.5 text-sky-400 ring-1 ring-sky-400/25">
            <Gauge className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs text-slate-400">Accra Key-Skew Partitioning</p>
            <p className="font-mono text-lg font-bold text-sky-300">
              1.628&times; &rarr; 1.064&times;
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3.5">
          <span className="rounded-xl bg-amber-500/15 p-2.5 text-amber-400 ring-1 ring-amber-400/25">
            <Zap className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs text-slate-400">Adaptive Signal Delay Saved</p>
            <p className="font-mono text-lg font-bold text-amber-300">-55.97% Mean Wait</p>
          </div>
        </div>
      </div>

      {/* 2-Column Live State Tables */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-white/[0.08] bg-[#0B1221] p-5 shadow-lg shadow-black/30">
          <h3 className="text-sm font-semibold text-white">
            Traffic Kalman State &amp; Adaptive Signal Splits
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            90s signal cycle dynamically allocated from Kalman-estimated queue density
          </p>
          <div className="mt-4 space-y-2.5">
            {traffic.map((t) => {
              const pct = Math.min(100, Math.round((t.recommendedGreenSplitSec / 90) * 100));
              return (
                <div
                  key={t.zoneId}
                  className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-sm font-semibold text-white">{t.corridorName}</span>
                      <span className="ml-2 font-mono text-xs text-slate-400">
                        {t.estimatedVehicleCount} veh · {t.estimatedSpeedKmh} km/h
                      </span>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold ${getCongestionBadge(t.congestionLevel)}`}
                    >
                      {t.congestionLevel} · {t.recommendedGreenSplitSec}s
                    </span>
                  </div>
                  <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-sky-500 to-indigo-400"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#0B1221] p-5 shadow-lg shadow-black/30">
          <h3 className="text-sm font-semibold text-white">
            Energy Grid WLS State &amp; Loss Detection
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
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
                  className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono text-xs font-bold text-white">{e.feederId}</span>
                      <span className="ml-2 font-mono text-xs text-slate-400">
                        {e.measuredKw} / <b className="text-slate-200">{e.estimatedKw} kW</b> ·{' '}
                        {e.estimatedVoltageV}V
                      </span>
                    </div>
                    {e.lossOrFaultDetected ? (
                      <span className="shrink-0 rounded-full border border-rose-500/30 bg-rose-500/15 px-2.5 py-0.5 text-[10px] font-bold text-rose-300">
                        LOSS / FAULT
                      </span>
                    ) : (
                      <span className="shrink-0 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                        NORMAL
                      </span>
                    )}
                  </div>
                  <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
                    <div
                      className={`h-full rounded-full ${
                        e.lossOrFaultDetected
                          ? 'bg-gradient-to-r from-rose-600 to-rose-400'
                          : 'bg-gradient-to-r from-emerald-600 to-emerald-400'
                      }`}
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
