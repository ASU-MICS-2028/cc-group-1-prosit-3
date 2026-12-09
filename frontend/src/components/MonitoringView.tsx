import { Activity, AlertTriangle, Check, Pause, Play, Radio, ShieldAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { EnergyFeederState, SmartBin, TrafficCorridorState } from '../types/smartCity';

interface MonitoringViewProps {
  energy: EnergyFeederState[];
  traffic: TrafficCorridorState[];
  bins: SmartBin[];
  onRefresh: () => void;
}

interface TelemetryPoint {
  label: string;
  makolaV: number;
  madinaV: number;
  eastLegonV: number;
  makolaKw: number;
  madinaKw: number;
  eastLegonKw: number;
}

interface AlarmRow {
  id: string;
  originator: string;
  type: string;
  severity: 'Critical' | 'Major';
  acknowledged: boolean;
}

function makeInitialSeries(energy: EnergyFeederState[]): TelemetryPoint[] {
  const mk = energy.find((e) => e.zoneId === 'MAKOLA');
  const md = energy.find((e) => e.zoneId === 'MADINA');
  const el = energy.find((e) => e.zoneId === 'EAST_LEGON');
  const baseMkV = mk?.estimatedVoltageV ?? 209.8;
  const baseMdV = md?.estimatedVoltageV ?? 212.2;
  const baseElV = el?.estimatedVoltageV ?? 219.8;
  const baseMkKw = mk?.estimatedKw ?? 23.8;
  const baseMdKw = md?.estimatedKw ?? 20.9;
  const baseElKw = el?.estimatedKw ?? 12.0;

  return Array.from({ length: 18 }, (_, i) => {
    const wave = Math.sin(i * 0.65);
    const wave2 = Math.cos(i * 0.5);
    const mins = (10 + i * 2) % 60;
    return {
      label: `12:${String(mins).padStart(2, '0')}`,
      makolaV: Number((baseMkV + wave * 3.8).toFixed(1)),
      madinaV: Number((baseMdV + wave2 * 3.2).toFixed(1)),
      eastLegonV: Number((baseElV + wave * 1.6 + 8.5).toFixed(1)),
      makolaKw: Number((baseMkKw + wave * 2.2).toFixed(1)),
      madinaKw: Number((baseMdKw + wave2 * 1.9).toFixed(1)),
      eastLegonKw: Number((baseElKw + Math.abs(wave) * 1.4).toFixed(1)),
    };
  });
}

function buildSmoothPath(
  values: number[],
  minY: number,
  maxY: number,
  w: number,
  h: number,
): string {
  if (values.length < 2) {
    return '';
  }
  const stepX = w / (values.length - 1);
  const pts = values.map((v, i) => {
    const clamped = Math.max(minY, Math.min(maxY, v));
    return {
      x: i * stepX,
      y: h - ((clamped - minY) / (maxY - minY)) * h,
    };
  });

  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const cx = ((prev.x + curr.x) / 2).toFixed(1);
    d += ` C ${cx} ${prev.y.toFixed(1)}, ${cx} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
  }
  return d;
}

function buildSmoothArea(
  topValues: number[],
  baseValues: number[],
  maxY: number,
  w: number,
  h: number,
): string {
  const stepX = w / Math.max(1, topValues.length - 1);
  const topPts = topValues.map((v, i) => ({
    x: i * stepX,
    y: h - (Math.min(maxY, v) / maxY) * h,
  }));
  const basePts = baseValues
    .map((v, i) => ({
      x: i * stepX,
      y: h - (Math.min(maxY, v) / maxY) * h,
    }))
    .reverse();

  let d = `M ${topPts[0].x.toFixed(1)} ${topPts[0].y.toFixed(1)}`;
  for (let i = 1; i < topPts.length; i++) {
    const prev = topPts[i - 1];
    const curr = topPts[i];
    const cx = ((prev.x + curr.x) / 2).toFixed(1);
    d += ` C ${cx} ${prev.y.toFixed(1)}, ${cx} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
  }
  d += ` L ${basePts[0].x.toFixed(1)} ${basePts[0].y.toFixed(1)}`;
  for (let i = 1; i < basePts.length; i++) {
    const prev = basePts[i - 1];
    const curr = basePts[i];
    const cx = ((prev.x + curr.x) / 2).toFixed(1);
    d += ` C ${cx} ${prev.y.toFixed(1)}, ${cx} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
  }
  return `${d} Z`;
}

export function MonitoringView({ energy, traffic, bins, onRefresh }: MonitoringViewProps) {
  const [live, setLive] = useState(true);
  const [series, setSeries] = useState<TelemetryPoint[]>(() => makeInitialSeries(energy));
  const [ackedIds, setAckedIds] = useState<string[]>([]);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  useEffect(() => {
    if (!live || typeof window === 'undefined' || navigator.userAgent.includes('jsdom')) {
      return;
    }
    const timer = window.setInterval(() => {
      setSeries((prev) => {
        const last = prev[prev.length - 1];
        const t = prev.length;
        const now = new Date();
        const label = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
        const next: TelemetryPoint = {
          label,
          makolaV: Number(
            Math.max(202, Math.min(220, last.makolaV + Math.sin(t) * 1.9)).toFixed(1),
          ),
          madinaV: Number(
            Math.max(206, Math.min(224, last.madinaV + Math.cos(t) * 1.6)).toFixed(1),
          ),
          eastLegonV: Number(
            Math.max(222, Math.min(236, last.eastLegonV + Math.sin(t * 0.7) * 1.1)).toFixed(1),
          ),
          makolaKw: Number(
            Math.max(16, Math.min(30, last.makolaKw + Math.sin(t * 0.9) * 1.2)).toFixed(1),
          ),
          madinaKw: Number(
            Math.max(14, Math.min(27, last.madinaKw + Math.cos(t * 0.8) * 1.1)).toFixed(1),
          ),
          eastLegonKw: Number(
            Math.max(9, Math.min(18, last.eastLegonKw + Math.sin(t * 0.5) * 0.8)).toFixed(1),
          ),
        };
        return [...prev.slice(1), next];
      });
    }, 2500);
    return () => window.clearInterval(timer);
  }, [live]);

  const alarms: AlarmRow[] = [
    ...energy
      .filter((e) => e.lossOrFaultDetected)
      .map((e) => ({
        id: `ALM_${e.feederId}`,
        originator: e.feederId,
        type: `WLS Unmetered Load / Voltage Sag (${e.estimatedVoltageV}V)`,
        severity: 'Critical' as const,
        acknowledged: ackedIds.includes(`ALM_${e.feederId}`),
      })),
    ...bins
      .filter((b) => b.fillPct >= 85)
      .map((b) => ({
        id: `ALM_${b.binId}`,
        originator: b.binId,
        type: `Smart Bin Overflow Risk (${b.fillPct}% full)`,
        severity: 'Major' as const,
        acknowledged: ackedIds.includes(`ALM_${b.binId}`),
      })),
    ...traffic
      .filter((t) => t.congestionLevel === 'SEVERE')
      .map((t) => ({
        id: `ALM_${t.zoneId}`,
        originator: t.corridorName,
        type: `Severe Corridor Gridlock (${t.estimatedSpeedKmh} km/h)`,
        severity: 'Major' as const,
        acknowledged: ackedIds.includes(`ALM_${t.zoneId}`),
      })),
  ];

  const activePoint = hoverIdx !== null ? series[hoverIdx] : series[series.length - 1];
  const totalKw = activePoint.makolaKw + activePoint.madinaKw + activePoint.eastLegonKw;
  const pctMk = Math.round((activePoint.makolaKw / Math.max(totalKw, 1)) * 100);
  const pctMd = Math.round((activePoint.madinaKw / Math.max(totalKw, 1)) * 100);
  const pctEl = Math.max(0, 100 - pctMk - pctMd);

  const r = 56;
  const circ = 2 * Math.PI * r;
  const dashMk = (pctMk / 100) * circ;
  const dashMd = (pctMd / 100) * circ;
  const dashEl = (pctEl / 100) * circ;

  const avgMkV = (series.reduce((a, p) => a + p.makolaV, 0) / series.length).toFixed(2);
  const avgMdV = (series.reduce((a, p) => a + p.madinaV, 0) / series.length).toFixed(2);
  const avgElV = (series.reduce((a, p) => a + p.eastLegonV, 0) / series.length).toFixed(2);

  const b1 = series.map((p) => p.eastLegonKw);
  const b2 = series.map((p) => p.eastLegonKw + p.madinaKw);
  const b3 = series.map((p) => p.eastLegonKw + p.madinaKw + p.makolaKw);
  const zeros = series.map(() => 0);

  return (
    <section aria-label="Live IoT Telemetry & Alarms Monitor" className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-400/25 bg-sky-500/15 text-sky-400 shadow-[0_0_20px_rgba(56,189,248,0.18)]">
            <Activity className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-white">
              Real-Time IoT Telemetry &amp; SCADA Monitor
            </h2>
            <p className="text-sm text-slate-400">
              Live Feeder Voltage, WLS Load Estimation, Stacked Demand &amp; Active Urban Alarms
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLive((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
              live
                ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                : 'border-white/[0.1] bg-white/[0.04] text-slate-300'
            }`}
          >
            {live ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{live ? 'Live Stream: ON' : 'Stream Paused'}</span>
          </button>
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/30 bg-sky-500/15 px-3.5 py-2 text-xs font-semibold text-sky-300 transition hover:bg-sky-500/25"
          >
            <Radio className="h-3.5 w-3.5" />
            <span>Pull API State</span>
          </button>
        </div>
      </div>

      {/* Row 1: Voltage Curves | Gradient Stacked Bars | Smart Meters Table */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Card 1: Smooth Glowing Voltage Chart */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#0B1221] p-5 shadow-xl shadow-black/30">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Feeder Voltage (V)</h3>
            <span className="rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono text-[10px] text-slate-400">
              Safe 205–235V
            </span>
          </div>

          <svg
            viewBox="0 0 360 155"
            className="mt-3 h-44 w-full overflow-visible"
            onMouseLeave={() => setHoverIdx(null)}
          >
            <defs>
              <linearGradient id="glowSky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
              </linearGradient>
            </defs>
            {[200, 210, 220, 230, 240].map((v) => {
              const y = 140 - ((v - 200) / 40) * 130;
              return (
                <g key={v}>
                  <line
                    x1={0}
                    y1={y}
                    x2={360}
                    y2={y}
                    stroke="rgba(148,163,184,0.1)"
                    strokeWidth={1}
                  />
                  <text x={2} y={y - 4} fill="#64748b" fontSize={9} fontFamily="JetBrains Mono">
                    {v}V
                  </text>
                </g>
              );
            })}
            <line
              x1={0}
              y1={140 - ((235 - 200) / 40) * 130}
              x2={360}
              y2={140 - ((235 - 200) / 40) * 130}
              stroke="#f59e0b"
              strokeOpacity={0.7}
              strokeWidth={1}
              strokeDasharray="4,4"
            />
            <line
              x1={0}
              y1={140 - ((205 - 200) / 40) * 130}
              x2={360}
              y2={140 - ((205 - 200) / 40) * 130}
              stroke="#f43f5e"
              strokeOpacity={0.75}
              strokeWidth={1}
              strokeDasharray="4,4"
            />

            <path
              fill="none"
              stroke="#38bdf8"
              strokeWidth={2.2}
              strokeLinecap="round"
              d={buildSmoothPath(
                series.map((p) => p.makolaV),
                200,
                240,
                360,
                140,
              )}
            />
            <path
              fill="none"
              stroke="#34d399"
              strokeWidth={2.2}
              strokeLinecap="round"
              d={buildSmoothPath(
                series.map((p) => p.madinaV),
                200,
                240,
                360,
                140,
              )}
            />
            <path
              fill="none"
              stroke="#fb7185"
              strokeWidth={2.2}
              strokeLinecap="round"
              d={buildSmoothPath(
                series.map((p) => p.eastLegonV),
                200,
                240,
                360,
                140,
              )}
            />

            {series.map((p, idx) => {
              const x = (idx / (series.length - 1)) * 360;
              return (
                <rect
                  key={p.label + idx}
                  x={x - 10}
                  y={0}
                  width={20}
                  height={145}
                  fill="transparent"
                  onMouseEnter={() => setHoverIdx(idx)}
                />
              );
            })}
            {hoverIdx !== null && (
              <line
                x1={(hoverIdx / (series.length - 1)) * 360}
                y1={6}
                x2={(hoverIdx / (series.length - 1)) * 360}
                y2={142}
                stroke="rgba(255,255,255,0.28)"
                strokeWidth={1}
                strokeDasharray="2,2"
              />
            )}
          </svg>

          <div className="mt-2 space-y-1.5 border-t border-white/[0.06] pt-3 font-mono text-[11px]">
            <div className="flex justify-between text-sky-300">
              <span>● FDR_MAKOLA</span>
              <span>{hoverIdx !== null ? `${activePoint.makolaV} V` : `avg ${avgMkV} V`}</span>
            </div>
            <div className="flex justify-between text-emerald-300">
              <span>● FDR_MADINA</span>
              <span>{hoverIdx !== null ? `${activePoint.madinaV} V` : `avg ${avgMdV} V`}</span>
            </div>
            <div className="flex justify-between text-rose-300">
              <span>● FDR_EAST_LEGON</span>
              <span>{hoverIdx !== null ? `${activePoint.eastLegonV} V` : `avg ${avgElV} V`}</span>
            </div>
          </div>
        </div>

        {/* Card 2: Sleek Rounded Stacked Bars */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#0B1221] p-5 shadow-xl shadow-black/30">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Feeder Energy Consumption (kW)</h3>
            <span className="font-mono text-[10px] text-slate-400">{activePoint.label}</span>
          </div>
          <svg viewBox="0 0 360 155" className="mt-3 h-44 w-full">
            {[0, 20, 40, 60].map((v) => {
              const y = 140 - (v / 70) * 130;
              return (
                <line
                  key={v}
                  x1={0}
                  y1={y}
                  x2={360}
                  y2={y}
                  stroke="rgba(148,163,184,0.1)"
                  strokeWidth={1}
                />
              );
            })}
            {series.map((p, i) => {
              const x = i * 20 + 5;
              const h1 = (p.eastLegonKw / 70) * 130;
              const h2 = (p.madinaKw / 70) * 130;
              const h3 = (p.makolaKw / 70) * 130;
              const isHot = hoverIdx === i;
              return (
                <g
                  key={p.label + i}
                  opacity={hoverIdx === null || isHot ? 1 : 0.45}
                  onMouseEnter={() => setHoverIdx(i)}
                  onMouseLeave={() => setHoverIdx(null)}
                >
                  <rect x={x} y={140 - h1} width={10} height={h1} fill="#38bdf8" rx={2} />
                  <rect x={x} y={140 - h1 - h2 - 1} width={10} height={h2} fill="#34d399" rx={2} />
                  <rect
                    x={x}
                    y={140 - h1 - h2 - h3 - 2}
                    width={10}
                    height={h3}
                    fill="#fb7185"
                    rx={2}
                  />
                </g>
              );
            })}
          </svg>
          <div className="mt-2 space-y-1.5 border-t border-white/[0.06] pt-3 font-mono text-[11px]">
            <div className="flex justify-between text-rose-300">
              <span>■ Makola Feeder</span>
              <span>{activePoint.makolaKw} kW</span>
            </div>
            <div className="flex justify-between text-emerald-300">
              <span>■ Madina Feeder</span>
              <span>{activePoint.madinaKw} kW</span>
            </div>
            <div className="flex justify-between text-sky-300">
              <span>■ East Legon Feeder</span>
              <span>{activePoint.eastLegonKw} kW</span>
            </div>
          </div>
        </div>

        {/* Card 3: Live WLS Smart Meters Table */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#0B1221] p-5 shadow-xl shadow-black/30">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Accra Smart Meters (WLS Live)</h3>
            <span className="font-mono text-[10px] text-emerald-400">8 online</span>
          </div>
          <div className="mt-3 max-h-60 overflow-y-auto pr-1">
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-white/[0.08] text-[10px] uppercase text-slate-500">
                  <th className="py-2 pr-2">Feeder</th>
                  <th className="py-2 pr-2">Voltage</th>
                  <th className="py-2 pr-2">Meter</th>
                  <th className="py-2 text-right">WLS Est</th>
                </tr>
              </thead>
              <tbody>
                {energy.map((e) => (
                  <tr
                    key={e.feederId}
                    className="border-b border-white/[0.04] transition hover:bg-white/[0.03]"
                  >
                    <td className="py-2.5 pr-2 font-sans text-xs font-medium text-slate-200">
                      {e.feederId}
                    </td>
                    <td
                      className={`py-2.5 pr-2 ${e.estimatedVoltageV < 213 ? 'text-rose-400' : 'text-sky-300'}`}
                    >
                      {e.estimatedVoltageV}V
                    </td>
                    <td className="py-2.5 pr-2 text-slate-400">{e.measuredKw}</td>
                    <td
                      className={`py-2.5 text-right font-semibold ${e.lossOrFaultDetected ? 'text-amber-300' : 'text-emerald-400'}`}
                    >
                      {e.estimatedKw} kW
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Row 2: Donut Share | Smooth Gradient Stacked Area | Active Urban Alarms */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="rounded-2xl border border-white/[0.08] bg-[#0B1221] p-5 shadow-xl shadow-black/30 lg:col-span-3">
          <h3 className="text-sm font-semibold text-white">Feeder Load Share</h3>
          <div className="relative mt-4 flex flex-col items-center">
            <div className="relative flex h-36 w-36 items-center justify-center">
              <svg viewBox="0 0 160 160" className="h-36 w-36 -rotate-90">
                <circle
                  cx={80}
                  cy={80}
                  r={r}
                  fill="none"
                  stroke="rgba(255,255,255,0.06)"
                  strokeWidth={18}
                />
                <circle
                  cx={80}
                  cy={80}
                  r={r}
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth={18}
                  strokeDasharray={`${dashMk} ${circ}`}
                  strokeDashoffset={0}
                />
                <circle
                  cx={80}
                  cy={80}
                  r={r}
                  fill="none"
                  stroke="#34d399"
                  strokeWidth={18}
                  strokeDasharray={`${dashMd} ${circ}`}
                  strokeDashoffset={-dashMk}
                />
                <circle
                  cx={80}
                  cy={80}
                  r={r}
                  fill="none"
                  stroke="#fb7185"
                  strokeWidth={18}
                  strokeDasharray={`${dashEl} ${circ}`}
                  strokeDashoffset={-(dashMk + dashMd)}
                />
              </svg>
              <div className="absolute text-center">
                <p className="font-mono text-lg font-bold text-white">{totalKw.toFixed(1)}</p>
                <p className="text-[10px] uppercase text-slate-400">kW Peak</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap justify-center gap-3 font-mono text-[11px]">
              <span className="text-sky-300">Makola {pctMk}%</span>
              <span className="text-emerald-300">Madina {pctMd}%</span>
              <span className="text-rose-300">E. Legon {pctEl}%</span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#0B1221] p-5 shadow-xl shadow-black/30 lg:col-span-4">
          <h3 className="text-sm font-semibold text-white">Cumulative Feeder Load (kW)</h3>
          <svg viewBox="0 0 360 155" className="mt-3 h-40 w-full">
            <defs>
              <linearGradient id="areaRose" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fb7185" stopOpacity="0.6" />
                <stop offset="100%" stopColor="#fb7185" stopOpacity="0.1" />
              </linearGradient>
              <linearGradient id="areaEmerald" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#34d399" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#34d399" stopOpacity="0.1" />
              </linearGradient>
              <linearGradient id="areaSky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.6" />
                <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.12" />
              </linearGradient>
            </defs>
            {[0, 20, 40, 60].map((v) => {
              const y = 140 - (v / 70) * 130;
              return (
                <line
                  key={v}
                  x1={0}
                  y1={y}
                  x2={360}
                  y2={y}
                  stroke="rgba(148,163,184,0.1)"
                  strokeWidth={1}
                />
              );
            })}
            <path d={buildSmoothArea(b3, b2, 70, 360, 140)} fill="url(#areaRose)" />
            <path d={buildSmoothArea(b2, b1, 70, 360, 140)} fill="url(#areaEmerald)" />
            <path d={buildSmoothArea(b1, zeros, 70, 360, 140)} fill="url(#areaSky)" />
          </svg>
          <p className="mt-2 font-mono text-[11px] text-slate-400">
            Total Monitored Peak: <b className="text-white">{totalKw.toFixed(1)} kW</b> across top 3
            Accra feeders
          </p>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#0B1221] p-5 shadow-xl shadow-black/30 lg:col-span-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-rose-400" />
              <h3 className="text-sm font-semibold text-white">
                Active Urban Alarms ({alarms.filter((a) => !a.acknowledged).length})
              </h3>
            </div>
            <span className="font-mono text-[10px] text-slate-500">WLS · Smart Bins · Traffic</span>
          </div>
          <div className="mt-3 max-h-48 space-y-2 overflow-y-auto pr-1">
            {alarms.map((alm) => (
              <div
                key={alm.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-white/[0.025] px-3.5 py-2.5 text-xs transition hover:border-white/[0.14]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <AlertTriangle
                      className={`h-3.5 w-3.5 shrink-0 ${
                        alm.severity === 'Critical' ? 'text-rose-400' : 'text-amber-400'
                      }`}
                    />
                    <span className="truncate font-mono font-semibold text-white">
                      {alm.originator}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        alm.severity === 'Critical'
                          ? 'bg-rose-500/20 text-rose-300'
                          : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {alm.severity}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-slate-400">{alm.type}</p>
                </div>

                {alm.acknowledged ? (
                  <span className="shrink-0 rounded-lg border border-emerald-500/25 bg-emerald-500/15 px-2.5 py-1 text-[10px] font-semibold text-emerald-300">
                    Ack&apos;d
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAckedIds((prev) => [...prev, alm.id])}
                    aria-label={`Acknowledge ${alm.originator}`}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/[0.1] bg-white/[0.05] px-2.5 py-1 text-[10px] font-semibold text-slate-200 transition hover:border-emerald-400 hover:bg-emerald-500 hover:text-slate-950"
                  >
                    <Check className="h-3 w-3" />
                    <span>Ack</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
