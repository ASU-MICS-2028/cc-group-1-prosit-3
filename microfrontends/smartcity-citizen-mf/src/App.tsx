import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { Building2, Home, Navigation, Zap } from 'lucide-react';

function BorlaPassHome(): React.ReactElement {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Home className="h-5 w-5 text-emerald-400" />
        <h1 className="text-xl font-bold text-white">AccraLife · BorlaPass Smart Bin</h1>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-white/10 bg-[#0B1221] p-5">
          <p className="text-xs text-slate-400">My Bin · BIN-OSU-104</p>
          <p className="mt-1 font-mono text-3xl font-bold text-emerald-400">64% Full</p>
          <p className="mt-1 text-xs text-slate-400">
            Auto-dispatch triggers at 75% · Ultrasonic sensor online
          </p>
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

function BusinessCompound(): React.ReactElement {
  return (
    <div className="rounded-xl border border-white/10 bg-[#0B1221] p-5">
      <div className="flex items-center gap-2 text-base font-bold text-white">
        <Building2 className="h-4 w-4 text-amber-400" />
        Makola Commercial Compound · Shop &amp; Stall Tier
      </div>
      <p className="mt-2 text-xs text-slate-400">
        Multi-bin fleet monitoring + Makola feeder voltage-sag protection alerts (&lt;205V).
      </p>
    </div>
  );
}

function AccraMoveView(): React.ReactElement {
  return (
    <div className="rounded-xl border border-white/10 bg-[#0B1221] p-5">
      <div className="flex items-center gap-2 text-base font-bold text-white">
        <Navigation className="h-4 w-4 text-sky-400" />
        AccraMove · 1-Hour ML Trip Planner
      </div>
      <p className="mt-2 text-xs text-slate-300">
        Ring Rd Clear · Spintex Moderate · ML Advice: Leave within 20 mins or use Airport Bypass to save 18 mins.
      </p>
    </div>
  );
}

function MyFeederView(): React.ReactElement {
  return (
    <div className="rounded-xl border border-white/10 bg-[#0B1221] p-5">
      <div className="flex items-center gap-2 text-base font-bold text-white">
        <Zap className="h-4 w-4 text-emerald-400" />
        MyFeeder · Neighborhood Power Stability
      </div>
      <p className="mt-2 font-mono text-xs text-emerald-300">
        East Legon Feeder E-04 · 228.4 V · Stable (205V–235V Normal Band)
      </p>
    </div>
  );
}

export default function App(): React.ReactElement {
  return (
    <Routes>
      <Route index element={<BorlaPassHome />} />
      <Route path="business" element={<BusinessCompound />} />
      <Route path="commute" element={<AccraMoveView />} />
      <Route path="power" element={<MyFeederView />} />
    </Routes>
  );
}
