import { CheckCircle2, MapPin, Navigation, Sparkles, Truck } from 'lucide-react';
import { useState } from 'react';
import type { DispatchPlan, SmartBin } from '../types/smartCity';
import { AccraBinMap } from './AccraBinMap';

interface DriverViewProps {
  bins: SmartBin[];
  dispatchPlan: DispatchPlan | null;
  collectingBinId: string | null;
  onCollectBin: (binId: string) => void;
}

function getFillBadgeClass(fillPct: number): string {
  if (fillPct >= 80) {
    return 'bg-rose-500/15 text-rose-300 border-rose-500/30';
  }
  if (fillPct >= 50) {
    return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
  }
  return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
}

function getFillBarColor(fillPct: number): string {
  if (fillPct >= 80) {
    return 'bg-gradient-to-r from-rose-600 to-rose-400';
  }
  if (fillPct >= 50) {
    return 'bg-gradient-to-r from-amber-600 to-amber-400';
  }
  return 'bg-gradient-to-r from-emerald-600 to-emerald-400';
}

function getFillStatusLabel(fillPct: number): string {
  if (fillPct >= 80) {
    return 'CRITICAL';
  }
  if (fillPct >= 50) {
    return 'FILLING';
  }
  return 'NORMAL';
}

export function DriverView({ bins, dispatchPlan, collectingBinId, onCollectBin }: DriverViewProps) {
  const [selectedZone, setSelectedZone] = useState<string>('ALL');
  const stops = dispatchPlan?.stops ?? [];
  const distanceSaved = dispatchPlan?.estimatedDistanceSavedPct ?? 0;

  const zones = ['ALL', ...Array.from(new Set(bins.map((b) => b.zoneId))).sort()];
  const visibleBins = selectedZone === 'ALL' ? bins : bins.filter((b) => b.zoneId === selectedZone);

  return (
    <section className="space-y-6" aria-label="Waste Driver Dispatch">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold tracking-widest uppercase text-emerald-400">
            Autonomous Collection Routing
          </p>
          <h2 className="mt-0.5 text-2xl font-bold tracking-tight text-white">
            Waste Driver Dispatch · Uber for Waste
          </h2>
        </div>
        <span className="inline-flex w-fit items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-medium text-emerald-300">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
          Traffic-Aware Routing Active
        </span>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-wider uppercase text-slate-400">
              Priority Pickups
            </span>
            <span className="rounded-lg bg-rose-500/15 p-2 text-rose-400 ring-1 ring-rose-500/25">
              <Truck className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-mono text-3xl font-bold text-white">{stops.length}</p>
          <p className="mt-1 text-xs text-slate-400">Bins &ge;75% full or &le;4h to overflow</p>
        </div>

        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-wider uppercase text-slate-400">
              Distance Saved
            </span>
            <span className="rounded-lg bg-emerald-500/15 p-2 text-emerald-400 ring-1 ring-emerald-500/25">
              <Navigation className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-mono text-3xl font-bold text-emerald-400">{distanceSaved}%</p>
          <p className="mt-1 text-xs text-slate-400">vs. fixed daily collection routes</p>
        </div>

        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-wider uppercase text-slate-400">
              Monitored Bins
            </span>
            <span className="rounded-lg bg-sky-500/15 p-2 text-sky-400 ring-1 ring-sky-500/25">
              <MapPin className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-mono text-3xl font-bold text-white">{bins.length}</p>
          <p className="mt-1 text-xs text-slate-400">Live ultrasonic + GPS telemetry</p>
        </div>

        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-wider uppercase text-slate-400">
              EMR Shuffle Saved
            </span>
            <span className="rounded-lg bg-violet-500/15 p-2 text-violet-400 ring-1 ring-violet-500/25">
              <Sparkles className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-mono text-3xl font-bold text-violet-300">-97.2%</p>
          <p className="mt-1 text-xs text-slate-400">In-Mapper Combining on 150k+ rows</p>
        </div>
      </div>

      {/* Main 2-column Map + Dispatch Queue */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <AccraBinMap bins={bins} priorityStops={stops} />
        </div>

        <div className="glass-panel flex flex-col rounded-2xl p-5 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-white/[0.07] pb-3.5">
            <div>
              <h3 className="text-sm font-semibold text-white">Priority Dispatch Queue</h3>
              <p className="text-xs text-slate-400">
                Ranked by fill urgency (75%) + Kalman speed (25%)
              </p>
            </div>
            <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 font-mono text-xs font-semibold text-slate-200">
              {stops.length} stops
            </span>
          </div>

          {stops.length === 0 ? (
            <div className="mt-4 rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-4 text-sm text-emerald-300">
              All monitored subscriber bins are below dispatch threshold.
            </div>
          ) : (
            <div className="mt-4 max-h-[390px] space-y-2.5 overflow-y-auto pr-1">
              {stops.map((stop) => {
                const isBusy = collectingBinId === stop.binId;
                return (
                  <div
                    key={stop.binId}
                    className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-3.5 transition hover:border-emerald-500/35 hover:bg-white/[0.045]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-white/10 font-mono text-[11px] font-bold text-white">
                          {stop.priorityRank}
                        </span>
                        <span className="truncate font-mono text-xs font-semibold text-white">
                          {stop.binId}
                        </span>
                      </div>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onCollectBin(stop.binId)}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/35 transition hover:bg-emerald-500 hover:text-slate-950 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>{isBusy ? 'Updating...' : 'Mark Collected'}</span>
                      </button>
                    </div>

                    <div className="mt-2 flex items-center justify-between text-xs">
                      <span className="text-slate-400">
                        {stop.zoneId} ·{' '}
                        <span className="font-mono text-slate-200">{stop.corridorSpeedKmh}</span>{' '}
                        km/h
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${getFillBadgeClass(stop.fillPct)}`}
                      >
                        {stop.fillPct}% · {getFillStatusLabel(stop.fillPct)}
                      </span>
                    </div>

                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
                      <div
                        className={`h-full rounded-full ${getFillBarColor(stop.fillPct)}`}
                        style={{ width: `${Math.min(100, stop.fillPct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Filterable Smart Bins Grid */}
      <div className="glass-panel rounded-2xl p-5">
        <div className="flex flex-col justify-between gap-3 border-b border-white/[0.07] pb-4 sm:flex-row sm:items-center">
          <h3 className="text-sm font-semibold text-white">All Live Accra Smart Bins</h3>
          <div className="flex flex-wrap gap-1.5">
            {zones.map((z) => {
              const active = selectedZone === z;
              return (
                <button
                  key={z}
                  type="button"
                  onClick={() => setSelectedZone(z)}
                  className={`rounded-lg px-2.5 py-1 font-mono text-[11px] font-medium transition ${
                    active
                      ? 'bg-emerald-500 text-slate-950 font-semibold'
                      : 'bg-white/[0.05] text-slate-400 hover:bg-white/[0.1] hover:text-white'
                  }`}
                >
                  {z}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {visibleBins.map((bin) => (
            <div
              key={bin.binId}
              className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-4 transition hover:border-white/15 hover:bg-white/[0.045]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-mono text-xs font-semibold text-white">
                  {bin.binId}
                </span>
                <span
                  className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${getFillBadgeClass(bin.fillPct)}`}
                >
                  {bin.fillPct}%
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                {bin.zoneId} · {bin.subscriberTier}
              </p>
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
                <div
                  className={`h-full rounded-full ${getFillBarColor(bin.fillPct)}`}
                  style={{ width: `${Math.min(100, bin.fillPct)}%` }}
                />
              </div>
              <div className="mt-2.5 flex items-center justify-between font-mono text-[11px] text-slate-400">
                <span>ETA 85%: {bin.hoursToFull}h</span>
                <span>BAT {bin.batteryPct}%</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
