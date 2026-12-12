import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { Building2, MessageSquareWarning, Trash2 } from 'lucide-react';

function MyBinView(): React.ReactElement {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Trash2 className="h-5 w-5 text-emerald-400" />
        <h1 className="text-xl font-bold text-white">BorlaPass · My Smart Bin</h1>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-white/10 bg-[#0B1221] p-5">
          <p className="text-xs text-slate-400">BIN-OSU-104 · Ultrasonic Sensor Online</p>
          <p className="mt-1 font-mono text-3xl font-bold text-emerald-400">64% Full</p>
          <p className="mt-1 text-xs text-slate-400">Auto-dispatch triggers at 75% · Fill velocity +4.2%/hr</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#0B1221] p-5">
          <p className="text-xs text-slate-400">Active BorlaPass Plan</p>
          <p className="mt-1 text-lg font-bold text-white">Home Keeper · GHS 45/mo</p>
          <p className="mt-1 font-mono text-xs text-emerald-300">MTN MoMo Auto-Pay Active</p>
        </div>
      </div>
    </div>
  );
}

function BusinessCompoundView(): React.ReactElement {
  return (
    <div className="rounded-xl border border-white/10 bg-[#0B1221] p-5">
      <div className="flex items-center gap-2 text-base font-bold text-white">
        <Building2 className="h-4 w-4 text-amber-400" />
        Commercial Compound · Shop &amp; Stall / Estate Shield
      </div>
      <p className="mt-2 text-xs text-slate-400">
        Multi-bin compound monitoring (2–10 linked bins), bulk pickups &amp; downloadable MoMo receipts.
      </p>
    </div>
  );
}

function WasteReportView(): React.ReactElement {
  return (
    <div className="rounded-xl border border-white/10 bg-[#0B1221] p-5">
      <div className="flex items-center gap-2 text-base font-bold text-white">
        <MessageSquareWarning className="h-4 w-4 text-rose-400" />
        Report Overflowing Bin to AMA
      </div>
      <p className="mt-2 text-xs text-slate-400">
        Submits geotagged sanitation tickets to <code className="font-mono text-sky-300">POST /api/v1/reports</code>.
      </p>
    </div>
  );
}

export default function App(): React.ReactElement {
  return (
    <Routes>
      <Route index element={<MyBinView />} />
      <Route path="business" element={<BusinessCompoundView />} />
      <Route path="report" element={<WasteReportView />} />
    </Routes>
  );
}
