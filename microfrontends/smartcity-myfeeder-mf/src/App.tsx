import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { Radio, ShieldAlert, Zap } from 'lucide-react';

function FeederStatusView(): React.ReactElement {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Zap className="h-5 w-5 text-emerald-400" />
        <h1 className="text-xl font-bold text-white">MyFeeder · Neighborhood Power Stability</h1>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-white/10 bg-[#0B1221] p-5">
          <p className="text-xs text-slate-400">East Legon Feeder E-04</p>
          <p className="mt-1 font-mono text-3xl font-bold text-emerald-400">228.4 V</p>
          <p className="mt-1 text-xs text-slate-400">Stable · Within 205V–235V safe band</p>
        </div>
        <div className="rounded-xl border border-rose-500/30 bg-[#0B1221] p-5">
          <p className="text-xs text-slate-400">Makola Commercial Feeder M-01</p>
          <p className="mt-1 font-mono text-3xl font-bold text-rose-400">201.4 V</p>
          <p className="mt-1 text-xs text-rose-300">Voltage Sag Advisory · Protect cold storage &amp; equipment</p>
        </div>
      </div>
    </div>
  );
}

function SagAlertsView(): React.ReactElement {
  return (
    <div className="rounded-xl border border-white/10 bg-[#0B1221] p-5">
      <div className="flex items-center gap-2 text-base font-bold text-white">
        <ShieldAlert className="h-4 w-4 text-amber-400" />
        WLS Voltage-Sag &amp; Maintenance Advisories
      </div>
      <p className="mt-2 text-xs text-slate-400">
        Real-time district power stability fed from VoltWatch WLS state estimation.
      </p>
    </div>
  );
}

function OutageReportView(): React.ReactElement {
  return (
    <div className="rounded-xl border border-white/10 bg-[#0B1221] p-5">
      <div className="flex items-center gap-2 text-base font-bold text-white">
        <Radio className="h-4 w-4 text-rose-400" />
        Report Power Outage or Flicker to ECG
      </div>
      <p className="mt-2 text-xs text-slate-400">
        Dispatches geotagged feeder reports to <code className="font-mono text-sky-300">POST /api/v1/reports</code>.
      </p>
    </div>
  );
}

export default function App(): React.ReactElement {
  return (
    <Routes>
      <Route index element={<FeederStatusView />} />
      <Route path="alerts" element={<SagAlertsView />} />
      <Route path="report" element={<OutageReportView />} />
    </Routes>
  );
}
