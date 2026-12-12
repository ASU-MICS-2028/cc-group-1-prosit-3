import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { BarChart3, ShieldAlert, Sparkles } from 'lucide-react';

const KPIS = [
  { label: 'MapReduce Shuffle Saved', value: '-97.2%', note: 'In-Mapper Combining (4,847 KB → 135 KB)', accent: 'text-emerald-400' },
  { label: 'Intersection Delay Cut', value: '-56.0%', note: 'Kalman Adaptive Green Splits', accent: 'text-sky-400' },
  { label: 'ML Traffic Forecast', value: '-76.6%', note: '1-hr HistGradientBoosting MAE', accent: 'text-violet-400' },
  { label: 'Waste Route Saved', value: '-31.9%', note: 'Live ≥75% Priority Dispatch', accent: 'text-amber-400' },
];

function ExecutiveOverview(): React.ReactElement {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-white">AMA City Command</h1>
        <p className="text-xs text-slate-400">
          Unified intelligence across Waste (BorlaOps), Power (VoltWatch), and Traffic (LanePulse)
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {KPIS.map((kpi) => (
          <div key={kpi.label} className="rounded-xl border border-white/10 bg-[#0B1221] p-4">
            <p className="text-xs text-slate-400">{kpi.label}</p>
            <p className={`mt-1 font-mono text-2xl font-bold ${kpi.accent}`}>{kpi.value}</p>
            <p className="mt-1 text-[11px] text-slate-400">{kpi.note}</p>
          </div>
        ))}
      </div>
      <div className="rounded-xl border border-white/10 bg-[#0B1221] p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <Sparkles className="h-4 w-4 text-emerald-400" />
          Cross-Domain Waste × Traffic Join &amp; SDG 11 Pulse
        </div>
        <p className="mt-2 text-xs text-slate-400">
          Federated remote <code className="font-mono text-emerald-300">overviewMf</code> mounted cleanly inside AccraPulse Shell. Connect to <code className="font-mono text-sky-300">GET /api/v1/analytics/mapreduce</code> and <code className="font-mono text-sky-300">GET /api/v1/analytics/ablations</code>.
        </p>
      </div>
    </div>
  );
}

function AblationsPage(): React.ReactElement {
  return (
    <div className="rounded-xl border border-white/10 bg-[#0B1221] p-5">
      <div className="flex items-center gap-2 text-base font-bold text-white">
        <BarChart3 className="h-4 w-4 text-emerald-400" />
        AWS EMR MapReduce Ablation Proof
      </div>
      <p className="mt-2 font-mono text-xs text-slate-300">
        In-Mapper Combining: -97.21% shuffle bytes · Composite (intersection_id, hour) key skew: 1.628× → 1.064×
      </p>
    </div>
  );
}

function AuditPage(): React.ReactElement {
  return (
    <div className="rounded-xl border border-white/10 bg-[#0B1221] p-5">
      <div className="flex items-center gap-2 text-base font-bold text-white">
        <ShieldAlert className="h-4 w-4 text-sky-400" />
        AMA RBAC &amp; Immutable Audit Center
      </div>
      <p className="mt-2 text-xs text-slate-400">
        Backed by <code className="font-mono text-sky-300">GET /api/v1/audit</code> (403 enforced for Citizen &amp; Driver roles).
      </p>
    </div>
  );
}

export default function App(): React.ReactElement {
  return (
    <Routes>
      <Route index element={<ExecutiveOverview />} />
      <Route path="ablations" element={<AblationsPage />} />
      <Route path="audit" element={<AuditPage />} />
    </Routes>
  );
}
