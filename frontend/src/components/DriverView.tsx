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
    return 'bg-red-50 text-red-700 border-red-200';
  }
  if (fillPct >= 50) {
    return 'bg-amber-50 text-amber-700 border-amber-200';
  }
  return 'bg-emerald-50 text-emerald-700 border-emerald-200';
}

function getFillBarColor(fillPct: number): string {
  if (fillPct >= 80) {
    return 'bg-red-600';
  }
  if (fillPct >= 50) {
    return 'bg-amber-500';
  }
  return 'bg-emerald-600';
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
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Waste Driver Dispatch · Uber for Waste
          </h2>
          <p className="text-sm text-slate-500">
            Smart ultrasonic bin telemetry fused with live Accra Kalman corridor speeds
          </p>
        </div>
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
          <Sparkles className="h-3.5 w-3.5" />
          Traffic-Aware Routing Active
        </span>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider uppercase text-slate-500">
              Priority Pickups
            </span>
            <span className="rounded-lg bg-red-50 p-2 text-red-600">
              <Truck className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">{stops.length}</p>
          <p className="mt-1 text-xs text-slate-500">Bins &ge;75% full or &le;4h to overflow</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider uppercase text-slate-500">
              Distance Saved
            </span>
            <span className="rounded-lg bg-emerald-50 p-2 text-emerald-700">
              <Navigation className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold text-emerald-700">{distanceSaved}%</p>
          <p className="mt-1 text-xs text-slate-500">vs. fixed daily collection routes</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider uppercase text-slate-500">
              Monitored Bins
            </span>
            <span className="rounded-lg bg-amber-50 p-2 text-amber-600">
              <MapPin className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">{bins.length}</p>
          <p className="mt-1 text-xs text-slate-500">Live ultrasonic + GPS sensors</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider uppercase text-slate-500">
              EMR Shuffle Saved
            </span>
            <span className="rounded-lg bg-indigo-50 p-2 text-indigo-600">
              <Sparkles className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold text-indigo-700">-97.2%</p>
          <p className="mt-1 text-xs text-slate-500">In-Mapper Combining on 150k+ rows</p>
        </div>
      </div>

      {/* Main 2-column Map + Dispatch Queue */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <AccraBinMap bins={bins} priorityStops={stops} />
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900">Priority Dispatch Queue</h3>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
              {stops.length} stops
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Ranked by fill urgency (75%) + live corridor speed (25%).
          </p>

          {stops.length === 0 ? (
            <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
              All monitored subscriber bins are below dispatch threshold.
            </div>
          ) : (
            <div className="mt-4 max-h-[375px] space-y-3 overflow-y-auto pr-1">
              {stops.map((stop) => {
                const isBusy = collectingBinId === stop.binId;
                return (
                  <div
                    key={stop.binId}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 transition hover:border-emerald-300 hover:bg-white"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 text-[11px] font-bold text-white">
                            {stop.priorityRank}
                          </span>
                          <span className="text-sm font-semibold text-slate-900">{stop.binId}</span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${getFillBadgeClass(stop.fillPct)}`}
                          >
                            {stop.fillPct}% · {getFillStatusLabel(stop.fillPct)}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          {stop.zoneId} · Corridor: <b>{stop.corridorSpeedKmh} km/h</b>
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onCollectBin(stop.binId)}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>{isBusy ? 'Updating...' : 'Mark Collected'}</span>
                      </button>
                    </div>
                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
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
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <h3 className="text-base font-semibold text-slate-900">All Live Accra Smart Bins</h3>
          <div className="flex flex-wrap gap-1.5">
            {zones.map((z) => {
              const active = selectedZone === z;
              return (
                <button
                  key={z}
                  type="button"
                  onClick={() => setSelectedZone(z)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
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
              className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 transition hover:bg-white hover:shadow-xs"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">{bin.binId}</span>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${getFillBadgeClass(bin.fillPct)}`}
                >
                  {bin.fillPct}%
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {bin.zoneId} · {bin.subscriberTier}
              </p>
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className={`h-full rounded-full ${getFillBarColor(bin.fillPct)}`}
                  style={{ width: `${Math.min(100, bin.fillPct)}%` }}
                />
              </div>
              <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500">
                <span>ETA 85%: {bin.hoursToFull}h</span>
                <span>Battery: {bin.batteryPct}%</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
