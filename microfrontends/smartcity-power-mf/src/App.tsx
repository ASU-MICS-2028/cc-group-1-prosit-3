import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { BellRing, Zap } from 'lucide-react';

const FEEDERS = [
  { meter: 'MTR-MAK-01', district: 'Makola', voltage: '201.4 V', amps: '18.6 A', power: '3,746 W', status: 'WLS Fault' },
  { meter: 'MTR-MAD-02', district: 'Madina', voltage: '204.8 V', amps: '15.2 A', power: '3,113 W', status: 'WLS Fault' },
  { meter: 'MTR-ELG-04', district: 'East Legon', voltage: '229.1 V', amps: '9.4 A', power: '2,153 W', status: 'Normal' },
];

function PowerScadaView(): React.ReactElement {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Zap className="h-5 w-5 text-rose-400" />
        <h1 className="text-xl font-bold text-white">VoltWatch · ECG Grid SCADA Monitor</h1>
      </div>
      <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#0B1221]">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-white/10 text-slate-400">
            <tr>
              <th className="px-4 py-3">Meter</th>
              <th className="px-4 py-3">District</th>
              <th className="px-4 py-3">Voltage (205V–235V)</th>
              <th className="px-4 py-3">Amperage</th>
              <th className="px-4 py-3">Power</th>
              <th className="px-4 py-3">WLS Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5 font-mono">
            {FEEDERS.map((row) => (
              <tr key={row.meter}>
                <td className="px-4 py-3 text-white">{row.meter}</td>
                <td className="px-4 py-3 font-sans text-slate-300">{row.district}</td>
                <td className="px-4 py-3 text-amber-300">{row.voltage}</td>
                <td className="px-4 py-3 text-sky-300">{row.amps}</td>
                <td className="px-4 py-3 text-slate-200">{row.power}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] ${
                      row.status === 'Normal'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-rose-500/15 text-rose-300'
                    }`}
                  >
                    {row.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function PowerAlarmsView(): React.ReactElement {
  return (
    <div className="rounded-xl border border-rose-500/30 bg-[#0B1221] p-5">
      <div className="flex items-center gap-2 text-base font-bold text-rose-300">
        <BellRing className="h-4 w-4" />
        Active WLS Feeder Alarms (Makola &amp; Madina)
      </div>
      <p className="mt-2 text-xs text-slate-400">
        Connected to <code className="font-mono text-sky-300">POST /api/v1/alarms/:id/ack</code> with ECG role enforcement.
      </p>
    </div>
  );
}

export default function App(): React.ReactElement {
  return (
    <Routes>
      <Route index element={<PowerScadaView />} />
      <Route path="alarms" element={<PowerAlarmsView />} />
    </Routes>
  );
}
