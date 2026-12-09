import { CheckCircle2, MapPin, Navigation, Truck } from 'lucide-react';
import type { DispatchPlan, SmartBin } from '../types/smartCity';

interface DriverViewProps {
  bins: SmartBin[];
  dispatchPlan: DispatchPlan | null;
  collectingBinId: string | null;
  onCollectBin: (binId: string) => void;
}

function getFillBadgeClass(fillPct: number): string {
  if (fillPct >= 80) {
    return 'bg-red-100 text-red-800 border-red-200';
  }
  if (fillPct >= 50) {
    return 'bg-amber-100 text-amber-800 border-amber-200';
  }
  return 'bg-emerald-100 text-emerald-800 border-emerald-200';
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
  const stops = dispatchPlan?.stops ?? [];
  const distanceSaved = dispatchPlan?.estimatedDistanceSavedPct ?? 0;

  return (
    <section className="space-y-6" aria-label="Waste Driver Dispatch">
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2 text-sm font-medium text-slate-500">
            <Truck className="h-4 w-4 text-emerald-700" />
            <span>Priority Pickups</span>
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{stops.length} bins</p>
          <p className="text-xs text-slate-500">Auto-ranked by fill level &amp; corridor speed</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2 text-sm font-medium text-slate-500">
            <Navigation className="h-4 w-4 text-blue-700" />
            <span>Estimated Distance Saved</span>
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-700">{distanceSaved}%</p>
          <p className="text-xs text-slate-500">vs. fixed daily collection routes</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2 text-sm font-medium text-slate-500">
            <MapPin className="h-4 w-4 text-amber-600" />
            <span>Monitored Accra Bins</span>
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{bins.length}</p>
          <p className="text-xs text-slate-500">Ultrasonic + GPS IoT telemetry</p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">
          Traffic-Aware Priority Dispatch Queue
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Only bins at &ge;75% fill or &le;4h to overflow are dispatched, weighted by live Kalman
          corridor speeds.
        </p>

        {stops.length === 0 ? (
          <p className="mt-4 rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">
            All monitored subscriber bins are currently below dispatch threshold.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {stops.map((stop) => {
              const isBusy = collectingBinId === stop.binId;
              return (
                <div
                  key={stop.binId}
                  className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 p-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
                        {stop.priorityRank}
                      </span>
                      <span className="font-semibold text-slate-900">{stop.binId}</span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${getFillBadgeClass(stop.fillPct)}`}
                      >
                        {stop.fillPct}% · {getFillStatusLabel(stop.fillPct)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      Zone: <b>{stop.zoneId}</b> · Corridor Speed:{' '}
                      <b>{stop.corridorSpeedKmh} km/h</b> · GPS: {stop.lat.toFixed(4)},{' '}
                      {stop.lng.toFixed(4)}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onCollectBin(stop.binId)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-800 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{isBusy ? 'Updating...' : 'Mark Collected'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="text-base font-semibold text-slate-900">All Live Accra Smart Bins</h3>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-2 pr-3">Bin ID</th>
                <th className="py-2 pr-3">Zone</th>
                <th className="py-2 pr-3">Fill Level</th>
                <th className="py-2 pr-3">ETA to 85%</th>
                <th className="py-2 pr-3">Tier</th>
                <th className="py-2">Battery</th>
              </tr>
            </thead>
            <tbody>
              {bins.map((bin) => (
                <tr key={bin.binId} className="border-b border-slate-100">
                  <td className="py-2.5 pr-3 font-medium text-slate-900">{bin.binId}</td>
                  <td className="py-2.5 pr-3 text-slate-600">{bin.zoneId}</td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${getFillBadgeClass(bin.fillPct)}`}
                    >
                      {bin.fillPct}%
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 text-slate-600">{bin.hoursToFull} hrs</td>
                  <td className="py-2.5 pr-3 text-slate-600">{bin.subscriberTier}</td>
                  <td className="py-2.5 text-slate-600">{bin.batteryPct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
