import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { Activity, TrafficCone } from 'lucide-react';

function TrafficOpsView(): React.ReactElement {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <TrafficCone className="h-5 w-5 text-sky-400" />
        <h1 className="text-xl font-bold text-white">LanePulse · Adaptive Traffic Control</h1>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-white/10 bg-[#0B1221] p-4">
          <p className="text-xs text-slate-400">Kalman RMSE (20% Dropouts)</p>
          <p className="mt-1 font-mono text-2xl font-bold text-sky-400">-23.3%</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#0B1221] p-4">
          <p className="text-xs text-slate-400">Adaptive Signal Delay Cut</p>
          <p className="mt-1 font-mono text-2xl font-bold text-emerald-400">-56.0%</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#0B1221] p-4">
          <p className="text-xs text-slate-400">1-hr ML Forecast MAE</p>
          <p className="mt-1 font-mono text-2xl font-bold text-violet-400">-76.6%</p>
        </div>
      </div>
    </div>
  );
}

function ForecastView(): React.ReactElement {
  return (
    <div className="rounded-xl border border-white/10 bg-[#0B1221] p-5">
      <div className="flex items-center gap-2 text-base font-bold text-white">
        <Activity className="h-4 w-4 text-violet-400" />
        HistGradientBoosting 1-Hour-Ahead Congestion Forecast
      </div>
      <p className="mt-2 text-xs text-slate-400">
        Backed by <code className="font-mono text-sky-300">GET /api/v1/analytics/ml-forecast</code> and commuter advisory push to AccraMove.
      </p>
    </div>
  );
}

export default function App(): React.ReactElement {
  return (
    <Routes>
      <Route index element={<TrafficOpsView />} />
      <Route path="forecast" element={<ForecastView />} />
    </Routes>
  );
}
