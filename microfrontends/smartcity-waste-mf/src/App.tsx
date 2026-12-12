import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Trash2, Truck } from 'lucide-react';

const PRIORITY_BINS = [
  { id: 'BIN-MAK-01', district: 'Makola Market', fill: 94, eta: '6 min', traffic: 'Clear Window' },
  { id: 'BIN-MAD-04', district: 'Madina Zongo', fill: 88, eta: '14 min', traffic: 'Moderate' },
  { id: 'BIN-CIR-02', district: 'Kwame Nkrumah Circle', fill: 81, eta: '19 min', traffic: 'Clear Window' },
  { id: 'BIN-OSU-07', district: 'Osu Oxford St', fill: 77, eta: '24 min', traffic: 'Clear Window' },
];

function BorlaOpsView(): React.ReactElement {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Trash2 className="h-5 w-5 text-emerald-400" />
        <h1 className="text-xl font-bold text-white">BorlaOps · AMA Sanitation Command</h1>
      </div>
      <p className="text-xs text-slate-400">
        City-wide bin heatmap, MapReduce readiness windows, BorlaPass revenue &amp; fleet oversight.
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-white/10 bg-[#0B1221] p-4">
          <p className="text-xs text-slate-400">Urgent Bins (≥75%)</p>
          <p className="mt-1 font-mono text-2xl font-bold text-rose-400">4</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#0B1221] p-4">
          <p className="text-xs text-slate-400">Route Distance Saved</p>
          <p className="mt-1 font-mono text-2xl font-bold text-emerald-400">-31.9%</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#0B1221] p-4">
          <p className="text-xs text-slate-400">Active BorlaPass Plans</p>
          <p className="mt-1 font-mono text-2xl font-bold text-sky-400">1,248</p>
        </div>
      </div>
    </div>
  );
}

function BorlaFleetView(): React.ReactElement {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Truck className="h-5 w-5 text-amber-400" />
        <h1 className="text-xl font-bold text-white">BorlaFleet · Priority Driver Dispatch</h1>
      </div>
      <div className="space-y-2.5">
        {PRIORITY_BINS.map((bin) => (
          <div
            key={bin.id}
            className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0B1221] px-4 py-3"
          >
            <div>
              <p className="text-sm font-semibold text-white">
                {bin.id} · <span className="text-slate-300">{bin.district}</span>
              </p>
              <p className="font-mono text-[11px] text-slate-400">
                ETA {bin.eta} · {bin.traffic}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="rounded-full bg-rose-500/15 px-2.5 py-0.5 font-mono text-xs font-semibold text-rose-300">
                {bin.fill}%
              </span>
              <button
                type="button"
                className="rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/40 hover:bg-emerald-500/30"
              >
                Mark Collected
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function App(): React.ReactElement {
  return (
    <Routes>
      <Route path="ops" element={<BorlaOpsView />} />
      <Route path="driver" element={<BorlaFleetView />} />
      <Route path="*" element={<Navigate to="ops" replace />} />
    </Routes>
  );
}
