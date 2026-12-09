import { Activity, AlertTriangle, Gauge, Zap } from 'lucide-react';
import type { EnergyFeederState, SmartCitySummary, TrafficCorridorState } from '../types/smartCity';

interface AmaDashboardViewProps {
  summary: SmartCitySummary | null;
  traffic: TrafficCorridorState[];
  energy: EnergyFeederState[];
}

function getCongestionBadge(level: TrafficCorridorState['congestionLevel']): string {
  switch (level) {
    case 'SEVERE':
      return 'bg-red-100 text-red-800';
    case 'HIGH':
      return 'bg-amber-100 text-amber-800';
    case 'MODERATE':
      return 'bg-blue-100 text-blue-800';
    case 'FREE_FLOW':
      return 'bg-emerald-100 text-emerald-800';
  }
}

export function AmaDashboardView({ summary, traffic, energy }: AmaDashboardViewProps) {
  return (
    <section className="space-y-6" aria-label="AMA SmartCity Operations Dashboard">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-medium uppercase text-slate-500">
            <Gauge className="h-4 w-4 text-blue-700" />
            <span>Avg Corridor Speed</span>
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {summary?.avgCorridorSpeedKmh ?? 0} km/h
          </p>
          <p className="text-xs text-slate-500">
            Hotspot: <b>{summary?.mostCongestedZone ?? '—'}</b>
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-medium uppercase text-slate-500">
            <Zap className="h-4 w-4 text-amber-600" />
            <span>WLS Grid Loss</span>
          </div>
          <p className="mt-2 text-2xl font-bold text-red-700">
            {summary?.estimatedGridLossPct ?? 0}%
          </p>
          <p className="text-xs text-slate-500">
            {summary?.flaggedEnergyFeeders ?? 0} feeders flagged for faults/theft
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-medium uppercase text-slate-500">
            <AlertTriangle className="h-4 w-4 text-red-600" />
            <span>Critical Smart Bins</span>
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {summary?.criticalBinsCount ?? 0} / {summary?.activeSmartBins ?? 0}
          </p>
          <p className="text-xs text-slate-500">Bins &ge;80% full awaiting pickup</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-medium uppercase text-slate-500">
            <Activity className="h-4 w-4 text-emerald-700" />
            <span>MapReduce Shuffle Saved</span>
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-700">84.2%</p>
          <p className="text-xs text-slate-500">In-Mapper Combining on AWS EMR</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">
            Traffic Kalman State Estimation &amp; Adaptive Signals
          </h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2 pr-2">Corridor</th>
                  <th className="py-2 pr-2">Vehicles</th>
                  <th className="py-2 pr-2">Speed</th>
                  <th className="py-2 pr-2">Status</th>
                  <th className="py-2">Green Split</th>
                </tr>
              </thead>
              <tbody>
                {traffic.map((t) => (
                  <tr key={t.zoneId} className="border-b border-slate-100">
                    <td className="py-2 pr-2 font-medium text-slate-900">{t.corridorName}</td>
                    <td className="py-2 pr-2 text-slate-600">{t.estimatedVehicleCount}</td>
                    <td className="py-2 pr-2 text-slate-600">{t.estimatedSpeedKmh} km/h</td>
                    <td className="py-2 pr-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-semibold ${getCongestionBadge(t.congestionLevel)}`}
                      >
                        {t.congestionLevel}
                      </span>
                    </td>
                    <td className="py-2 font-semibold text-slate-800">
                      {t.recommendedGreenSplitSec}s
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">
            Energy Grid WLS State Estimation &amp; Loss Detection
          </h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2 pr-2">Feeder</th>
                  <th className="py-2 pr-2">Metered</th>
                  <th className="py-2 pr-2">WLS Est.</th>
                  <th className="py-2 pr-2">Voltage</th>
                  <th className="py-2">Alert</th>
                </tr>
              </thead>
              <tbody>
                {energy.map((e) => (
                  <tr key={e.feederId} className="border-b border-slate-100">
                    <td className="py-2 pr-2 font-medium text-slate-900">{e.feederId}</td>
                    <td className="py-2 pr-2 text-slate-600">{e.measuredKw} kW</td>
                    <td className="py-2 pr-2 font-medium text-slate-900">{e.estimatedKw} kW</td>
                    <td className="py-2 pr-2 text-slate-600">{e.estimatedVoltageV} V</td>
                    <td className="py-2">
                      {e.lossOrFaultDetected ? (
                        <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800">
                          LOSS / FAULT
                        </span>
                      ) : (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                          NORMAL
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
