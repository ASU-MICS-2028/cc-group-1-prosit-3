import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { AlertCircle, Clock, Navigation } from 'lucide-react';

const CORRIDORS = [
  { name: 'Ring Road Central', speed: '42 km/h', status: 'Clear', advice: 'Good to go now' },
  { name: 'Spintex Road', speed: '19 km/h', status: 'Heavy', advice: 'Use Airport Bypass (-18 min)' },
  { name: 'Madina – Legon', speed: '28 km/h', status: 'Moderate', advice: 'Leave within 20 mins' },
];

function CorridorsView(): React.ReactElement {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Navigation className="h-5 w-5 text-sky-400" />
        <h1 className="text-xl font-bold text-white">AccraMove · Live Commute &amp; Trip Planner</h1>
      </div>
      <div className="space-y-2.5">
        {CORRIDORS.map((corridor) => (
          <div
            key={corridor.name}
            className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0B1221] px-4 py-3"
          >
            <div>
              <p className="text-sm font-semibold text-white">{corridor.name}</p>
              <p className="text-xs text-slate-400">{corridor.advice}</p>
            </div>
            <div className="text-right font-mono">
              <p className="text-sm font-bold text-sky-300">{corridor.speed}</p>
              <p className="text-[11px] text-slate-400">{corridor.status}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function PlannerView(): React.ReactElement {
  return (
    <div className="rounded-xl border border-white/10 bg-[#0B1221] p-5">
      <div className="flex items-center gap-2 text-base font-bold text-white">
        <Clock className="h-4 w-4 text-violet-400" />
        1-Hour-Ahead ML Departure Planner
      </div>
      <p className="mt-2 text-xs text-slate-400">
        Powered by <code className="font-mono text-sky-300">GET /api/v1/analytics/ml-forecast</code> (HistGradientBoosting, -76.6% MAE).
      </p>
    </div>
  );
}

function TrafficReportView(): React.ReactElement {
  return (
    <div className="rounded-xl border border-white/10 bg-[#0B1221] p-5">
      <div className="flex items-center gap-2 text-base font-bold text-white">
        <AlertCircle className="h-4 w-4 text-amber-400" />
        Report Broken Traffic Light or Gridlock
      </div>
      <p className="mt-2 text-xs text-slate-400">
        Routes commuter alerts directly to Urban Roads / MTTD inside LanePulse Ops.
      </p>
    </div>
  );
}

export default function App(): React.ReactElement {
  return (
    <Routes>
      <Route index element={<CorridorsView />} />
      <Route path="planner" element={<PlannerView />} />
      <Route path="report" element={<TrafficReportView />} />
    </Routes>
  );
}
