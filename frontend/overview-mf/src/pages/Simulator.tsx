import React, { Suspense, lazy, useMemo, useState } from 'react';
import { ArrowRight, CloudRain, MessageSquare, Play, RotateCcw, Square, Truck } from 'lucide-react';
import {
  Button,
  Chip,
  H2,
  Note,
  Page,
  SIM_ICON,
  Segmented,
  ApiError,
  postJson,
  simClock,
  usePoll,
  type SimDrain,
  type SimPipeline,
  type SimulatorState,
  type SimZone,
  type Tone,
} from '@smartcity/design';

/*
 * The city simulator. A pretend Accra runs in the API and writes readings through the same paths
 * real sensors use, so every screen in the app moves with it. Staff pick a scenario, start it,
 * and drop events in while it runs. "City runs itself" lets the city choose its own normal and
 * abnormal periods. The city shows in 3D (three.js, loaded only when this page opens) or as a flat map.
 */

const City3D = lazy(() => import('../components/City3D').then((m) => ({ default: m.City3D })));
const VIEWS = [
  { value: '3d', label: '3D city' },
  { value: 'map', label: 'Flat map' },
] as const;
type View = (typeof VIEWS)[number]['value'];
const ROUTES = [
  { value: 'api', label: 'Straight to the API' },
  { value: 'cloud', label: 'Through the cloud' },
] as const;
type Route = (typeof ROUTES)[number]['value'];

const COLOR = { good: '#13703A', watch: '#C77700', act: '#B0122A', blue: '#0066FF', line: '#E8E8EC', muted: '#686D76', ink: '#1E1E2D' };
const SPEEDS = [
  { value: 'slow', label: '1 min a tick' },
  { value: 'normal', label: '4 min a tick' },
  { value: 'fast', label: '12 min a tick' },
] as const;
type Speed = (typeof SPEEDS)[number]['value'];

// Roads drawn between the eight corridors, coloured by how fast traffic moves on them.
const ROADS: Array<[string, string]> = [
  ['CIRCLE', 'MAKOLA'], ['MAKOLA', 'OSU'], ['CIRCLE', 'AIRPORT'], ['OSU', 'AIRPORT'], ['AIRPORT', 'EAST_LEGON'],
  ['EAST_LEGON', 'MADINA'], ['AIRPORT', 'MADINA'], ['AIRPORT', 'SPINTEX'], ['SPINTEX', 'TEMA'], ['EAST_LEGON', 'SPINTEX'],
];
// A schematic map: real neighbours and the coast, spaced out so every place is readable.
const ZONE_XY: Record<string, [number, number, 'above' | 'below']> = {
  CIRCLE: [215, 300, 'above'],
  MAKOLA: [215, 470, 'below'],
  OSU: [420, 470, 'below'],
  AIRPORT: [430, 280, 'below'],
  EAST_LEGON: [610, 205, 'below'],
  MADINA: [565, 75, 'below'],
  SPINTEX: [760, 300, 'below'],
  TEMA: [915, 215, 'below'],
};
const DRAIN_XY: Record<string, [number, number]> = { ODAWNA: [300, 225], KANESHIE: [90, 360], KORLE: [80, 515], NIMA: [320, 385] };
const COAST = 'M0,575 C180,560 360,552 520,520 S760,420 1000,345';

const W = 1000;
const H = 600;
const zoneXY = (id: string): [number, number] => {
  const p = ZONE_XY[id];
  return p ? [p[0], p[1]] : [W / 2, H / 2];
};
const dist = (a: { lat: number; lng: number }, b: { lat: number; lng: number }): number => Math.hypot(a.lat - b.lat, a.lng - b.lng);

const speedColor = (kmh: number): string => (kmh < 12 ? COLOR.act : kmh < 22 ? COLOR.watch : COLOR.good);
const stateColor = (s: string): string => (s === 'act' ? COLOR.act : s === 'watch' ? COLOR.watch : COLOR.good);
const toneOf = (s: string): Tone => (s === 'act' ? 'act' : s === 'watch' ? 'watch' : s === 'good' ? 'good' : 'neutral');
const word = (s: string): string => (s === 'act' ? 'Act now' : s === 'watch' ? 'Watch' : 'Good');

function CityMap({ state, selected, onSelect }: { state: SimulatorState; selected: string | null; onSelect: (id: string) => void }): React.ReactElement {
  const zones = useMemo(() => new Map(state.zones.map((z) => [z.id, z])), [state.zones]);
  const rain = Math.min(1, state.rainMmPerHr / 38);
  const t = state.truck;
  // Place the truck between the bin it last emptied and the one it is driving to.
  let truckXY = zoneXY(t.zoneId);
  const from = zones.get(t.zoneId);
  const to = t.headingTo ? zones.get(t.headingTo) : undefined;
  if (from && to && t.headingTo) {
    const total = dist(from, to) || 1;
    const f = Math.min(1, Math.max(0, 1 - dist(t, to) / total));
    const [ax, ay] = zoneXY(from.id);
    const [bx, by] = zoneXY(to.id);
    truckXY = [ax + (bx - ax) * f, ay + (by - ay) * f];
  }
  const incidentXY = (i: SimulatorState['incidents'][number]): [number, number] => {
    if (i.kind === 'flood') {
      const d = [...state.drains].sort((a, b) => dist(a, i) - dist(b, i))[0];
      if (d && DRAIN_XY[d.id]) return DRAIN_XY[d.id];
    }
    return zoneXY(i.zoneId);
  };
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Map of the simulated city" className="block h-auto w-full">
      <defs>
        <pattern id="sim-rain" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(18)">
          <line x1="0" y1="0" x2="0" y2="8" stroke="#0066FF" strokeWidth="1.4" strokeLinecap="round" />
        </pattern>
        <radialGradient id="sim-rain-fade">
          <stop offset="0%" stopColor="white" stopOpacity="1" />
          <stop offset="100%" stopColor="white" stopOpacity="0" />
        </radialGradient>
        <mask id="sim-rain-mask">
          <circle cx="250" cy="330" r="300" fill="url(#sim-rain-fade)" />
        </mask>
      </defs>

      <rect width={W} height={H} fill="#F4F4F4" />
      <path d={`${COAST} L${W},${H} L0,${H} Z`} fill="#E6F0FF" />
      <path d={COAST} fill="none" stroke="#B9D3FF" strokeWidth="3" />
      <text x="720" y="540" fill="#5B8FE0" fontSize="16" fontStyle="italic" textAnchor="middle">Gulf of Guinea</text>

      {rain > 0 ? (
        <rect width={W} height={H} fill="url(#sim-rain)" mask="url(#sim-rain-mask)" opacity={0.15 + 0.45 * rain}>
          <animate attributeName="y" from="-14" to="0" dur="0.6s" repeatCount="indefinite" />
        </rect>
      ) : null}

      {ROADS.map(([a, b]) => {
        const za = zones.get(a);
        const zb = zones.get(b);
        if (!za || !zb) return null;
        const kmh = (za.speedKmh + zb.speedKmh) / 2;
        const [x1, y1] = zoneXY(a);
        const [x2, y2] = zoneXY(b);
        return (
          <g key={`${a}-${b}`}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#FFFFFF" strokeWidth="16" strokeLinecap="round" />
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={speedColor(kmh)} strokeWidth="7" strokeLinecap="round" opacity="0.85">
              <title>{`${za.name} to ${zb.name}: about ${Math.round(kmh)} km/h`}</title>
            </line>
          </g>
        );
      })}

      {state.drains.map((d) => (
        <DrainMarker key={d.id} d={d} />
      ))}

      {state.incidents
        .filter((i) => !i.resolvedAt && i.severity === 'act')
        .map((i) => (
          <circle key={i.id} cx={incidentXY(i)[0]} cy={incidentXY(i)[1]} r="22" fill="none" stroke={COLOR.act} strokeWidth="3">
            <animate attributeName="r" from="22" to="46" dur="1.6s" repeatCount="indefinite" />
            <animate attributeName="opacity" from="0.9" to="0" dur="1.6s" repeatCount="indefinite" />
          </circle>
        ))}

      {state.zones.map((z) => {
        const Icon = SIM_ICON[state.incidents.find((i) => !i.resolvedAt && i.zoneId === z.id)?.kind ?? ''];
        const on = selected === z.id;
        const [x, y, side] = ZONE_XY[z.id] ?? [W / 2, H / 2, 'below'];
        const ty = side === 'above' ? -52 : 46;
        return (
          <g key={z.id} transform={`translate(${x},${y})`} className="cursor-pointer" onClick={() => onSelect(z.id)} role="button" tabIndex={0} aria-label={`${z.name}, ${word(z.state)}`} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelect(z.id)}>
            <circle r={on ? 25 : 21} fill="#FFFFFF" stroke={on ? COLOR.blue : stateColor(z.state)} strokeWidth={on ? 5 : 4} />
            {Icon ? <Icon x={-10} y={-10} width={20} height={20} color={stateColor(z.state)} /> : <circle r="7" fill={stateColor(z.state)} />}
            <text y={ty} textAnchor="middle" fontSize="17" fontWeight="600" fill={COLOR.ink} stroke="#F4F4F4" strokeWidth="4" paintOrder="stroke">{z.name}</text>
            <text y={ty + 18} textAnchor="middle" fontSize="14" fill={COLOR.muted} stroke="#F4F4F4" strokeWidth="4" paintOrder="stroke">{Math.round(z.speedKmh)} km/h · AQI {z.aqi}</text>
          </g>
        );
      })}

      <g style={{ transform: `translate(${truckXY[0]}px, ${truckXY[1]}px)`, transition: 'transform 1s linear' }}>
        <rect x="-16" y="-38" width="32" height="26" rx="8" fill="#25253D" />
        <Truck x={-9} y={-34} width={18} height={18} color="#FFFFFF" />
        <title>{`Truck ${t.plate}${t.headingTo ? `, heading to ${zones.get(t.headingTo)?.name ?? t.headingTo}` : ''}`}</title>
      </g>
    </svg>
  );
}

function DrainMarker({ d }: { d: SimDrain }): React.ReactElement {
  const level = Math.min(100, d.levelPct);
  const color = stateColor(d.state);
  const [x, y] = DRAIN_XY[d.id] ?? [0, 0];
  return (
    <g transform={`translate(${x},${y})`}>
      <title>{`${d.name} drain ${Math.round(d.levelPct)}% full`}</title>
      <rect x="-9" y="-26" width="18" height="32" rx="5" fill="#FFFFFF" stroke={color} strokeWidth="2" />
      <rect x="-6" y={3 - (26 * level) / 100} width="12" height={(26 * level) / 100} rx="2" fill={d.levelPct >= 100 ? COLOR.act : COLOR.blue} />
      <text x="15" y="-10" fontSize="14" fontWeight="600" fill={color} stroke="#F4F4F4" strokeWidth="4" paintOrder="stroke">{Math.round(d.levelPct)}%</text>
      <text x="15" y="6" fontSize="12" fill={COLOR.muted} stroke="#F4F4F4" strokeWidth="4" paintOrder="stroke">{d.name.split(/[ ,]/)[0]} drain</text>
    </g>
  );
}

const ago = (iso: string | null): string => {
  if (!iso) return 'not yet';
  const secs = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));
  return secs < 60 ? `${secs} s ago` : `${Math.round(secs / 60)} min ago`;
};

/** Where the city's readings are on their way into the app. */
function Pipeline({ p, running }: { p: SimPipeline; running: boolean }): React.ReactElement {
  const cloud = p.route === 'cloud';
  const hops: Array<{ name: string; sub: string; tone: 'good' | 'watch' | 'neutral' }> = cloud
    ? [
        { name: 'Simulated city', sub: `${p.readingsSent.toLocaleString()} readings sent`, tone: p.readingsSent > 0 ? 'good' : 'neutral' },
        {
          name: 'Edge gateways',
          sub: p.gatewayConnected ? `Connected, ${p.readingsPickedUp.toLocaleString()} picked up` : p.gatewaySeenAt ? `Last seen ${ago(p.gatewaySeenAt)}` : 'Not connected',
          tone: p.gatewayConnected ? 'good' : running ? 'watch' : 'neutral',
        },
        { name: 'IoT Core', sub: 'Ireland, MQTT over TLS', tone: 'neutral' },
        { name: 'Kinesis', sub: 'Cape Town, then the data lake', tone: 'neutral' },
        { name: 'Ingest Lambda', sub: 'Posts to the API', tone: 'neutral' },
        {
          name: 'API and app',
          sub: p.readingsArrived > 0 ? `${p.readingsArrived.toLocaleString()} arrived${p.secondsToArrive != null ? `, ${p.secondsToArrive.toFixed(1)} s on the way` : ''}` : 'Nothing arrived yet',
          tone: p.readingsArrived > 0 ? 'good' : running ? 'watch' : 'neutral',
        },
      ]
    : [
        { name: 'Simulated city', sub: `${p.readingsSent.toLocaleString()} readings sent`, tone: p.readingsSent > 0 ? 'good' : 'neutral' },
        { name: 'API and app', sub: `Written straight in, last ${ago(p.lastArrivedAt)}`, tone: p.readingsArrived > 0 ? 'good' : 'neutral' },
      ];
  const command = `python -m generator.edge_gateway --certs ../deploy/terraform/.certs --endpoint <IoT endpoint> --from-sim ${typeof window === 'undefined' ? '<this address>' : window.location.origin}`;
  return (
    <section className="flex flex-col gap-3 rounded-card border border-line p-4" aria-label="How readings reach the app">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <H2>How readings reach the app</H2>
        <span className="text-[13px] text-muted">{p.environment}</span>
      </div>
      <ol className="flex flex-wrap items-stretch gap-2">
        {hops.map((h, i) => (
          <li key={h.name} className="flex items-center gap-2">
            <span className={`flex min-w-[120px] flex-col rounded-2xl border px-3 py-2 ${h.tone === 'good' ? 'border-good bg-good-bg' : h.tone === 'watch' ? 'border-watch-dot bg-watch-bg' : 'border-line bg-raised'}`}>
              <span className="text-sm font-medium">{h.name}</span>
              <span className="text-[12px] text-muted">{h.sub}</span>
            </span>
            {i < hops.length - 1 ? <ArrowRight className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" /> : null}
          </li>
        ))}
      </ol>
      {cloud && !p.gatewayConnected ? (
        <div className="flex flex-col gap-1.5 text-[13px] text-muted">
          <span>The gateways run on a laptop that holds the IoT certificates. From the analytics folder:</span>
          <code className="block overflow-x-auto whitespace-pre rounded-xl bg-raised px-3 py-2 text-[12px] text-ink">{command}</code>
        </div>
      ) : null}
    </section>
  );
}

function ZoneDetail({ z }: { z: SimZone }): React.ReactElement {
  const gap = z.loadKw > 0 ? Math.round(((z.loadKw - z.meterKw) / z.loadKw) * 100) : 0;
  const rows: Array<[string, string]> = [
    ['Traffic', `${Math.round(z.speedKmh)} km/h, ${Math.round(z.vehicles)} cars at the junction`],
    ['Bin', `${Math.round(z.binFillPct)}% full`],
    ['Power', `Line ${z.loadKw.toFixed(1)} kW, meter ${z.meterKw.toFixed(1)} kW${gap > 15 ? `, ${gap}% missing` : ''}`],
    ['Air', `Index ${z.aqi}, PM2.5 ${z.pm25.toFixed(0)}`],
  ];
  return (
    <div className="flex flex-col gap-3 rounded-card border border-line p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="flex flex-col">
          <span className="text-base font-medium">{z.name}</span>
          <span className="text-[13px] text-muted">{z.corridor}</span>
        </span>
        <Chip tone={toneOf(z.state)}>{word(z.state)}</Chip>
      </div>
      <dl className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
        {rows.map(([k, v]) => (
          <div key={k} className="flex flex-col rounded-2xl bg-raised p-3">
            <dt className="text-xs text-muted">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function Simulator(): React.ReactElement {
  const sim = usePoll<SimulatorState>('/api/v1/simulator', 2000);
  const [scenario, setScenario] = useState<string | null>(null);
  const [speedPick, setSpeed] = useState<Speed | null>(null);
  const [textsPick, setTexts] = useState<boolean | null>(null);
  const [routePick, setRoute] = useState<Route | null>(null);
  const [view, setView] = useState<View>('3d');
  const [selected, setSelected] = useState<string | null>('CIRCLE');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const act = async (path: string, body: unknown): Promise<void> => {
    setBusy(true);
    setError(null);
    try {
      sim.set(await postJson<SimulatorState>(path, body));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'The city API did not answer. Is it running?');
    } finally {
      setBusy(false);
    }
  };

  const s = sim.data;
  if (!s) {
    return (
      <Page title="City simulator" sub="A pretend Accra that sends live readings to the whole app, for demos and testing.">
        <Note>{sim.failed ? 'The city API did not answer, so the simulator cannot load. It runs inside the API.' : 'Loading the simulated city…'}</Note>
      </Page>
    );
  }

  // Before anyone has run it, offer the self-running city first.
  const chosen = scenario ?? (s.ticks === 0 && !s.running ? 'auto' : s.scenario);
  const route = routePick ?? ((s.pipeline?.route ?? 'api') as Route);
  const speed = speedPick ?? (s.speed as Speed);
  const texts = textsPick ?? s.sendTexts;
  const zone = s.zones.find((z) => z.id === selected);
  const open = s.incidents.filter((i) => !i.resolvedAt);
  const worstDrain = [...s.drains].sort((a, b) => b.levelPct - a.levelPct)[0];
  const slowest = [...s.zones].sort((a, b) => a.speedKmh - b.speedKmh)[0];
  const worstAir = [...s.zones].sort((a, b) => b.aqi - a.aqi)[0];
  const minsLeft = s.stopsAtUtc ? Math.max(0, Math.round((Date.parse(s.stopsAtUtc) - Date.now()) / 60000)) : null;

  return (
    <Page
      title="City simulator"
      sub="A pretend Accra that sends live readings to the whole app, through the same paths real sensors use. Nothing runs while it is stopped."
      actions={
        <span className={`inline-flex h-9 items-center gap-2 rounded-full px-3 text-[13px] font-medium ${s.running ? 'bg-good-bg text-good' : 'bg-raised text-muted'}`}>
          <span className={`h-2 w-2 rounded-full ${s.running ? 'animate-pulse bg-good' : 'bg-muted'}`} aria-hidden="true" />
          {s.running ? `Running · stops by itself in ${minsLeft} min` : 'Stopped'}
        </span>
      }
    >
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex min-w-0 flex-col gap-4">
          <figure className="overflow-hidden rounded-card border border-line">
            <figcaption className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-line bg-white px-5 py-3 text-sm">
              <span className="text-2xl font-semibold tabular-nums">{simClock(s.simTime)}</span>
              <span className="flex flex-col">
                <span className="font-medium">{s.phase}</span>
                <span className="text-[13px] text-muted">{s.phaseNote}</span>
              </span>
              <span className={`inline-flex h-7 items-center rounded-full px-2.5 text-[12px] font-medium ${s.abnormal ? 'bg-act-bg text-act' : 'bg-good-bg text-good'}`}>
                {s.abnormal ? `Abnormal · ${s.events.filter((e) => e.active).map((e) => e.name).join(', ')}` : 'Normal'}
              </span>
              <span className="text-muted">{s.scenarios.find((x) => x.id === s.scenario)?.name}</span>
              {s.rainMmPerHr > 0 ? (
                <span className="inline-flex items-center gap-1.5 text-brand-dark">
                  <CloudRain className="h-4 w-4" aria-hidden="true" /> {s.rainMmPerHr.toFixed(0)} mm of rain an hour
                </span>
              ) : null}
              <span className="ml-auto flex flex-wrap gap-3 text-[13px] text-muted">
                <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-5 rounded-full bg-good" />Moving</span>
                <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-5 rounded-full bg-watch-dot" />Slow</span>
                <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-5 rounded-full bg-act" />Jammed</span>
              </span>
            </figcaption>
            {view === '3d' ? (
              <Suspense fallback={<div className="flex aspect-video items-center justify-center bg-[#0B1430] text-sm text-white/80">Building the 3D city…</div>}>
                <City3D state={s} selected={selected} onSelect={setSelected} />
              </Suspense>
            ) : (
              <CityMap state={s} selected={selected} onSelect={setSelected} />
            )}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-white px-5 py-2.5 text-[13px] text-muted">
              <span>{s.autonomous && s.lastDecision ? s.lastDecision : view === '3d' ? 'Drag to turn the city, scroll to zoom, click an area for its readings.' : 'Click an area for its readings.'}</span>
              <span className="w-56">
                <Segmented label="View" full options={VIEWS} value={view} onChange={setView} />
              </span>
            </div>
          </figure>

          {s.pipeline ? <Pipeline p={s.pipeline} running={s.running} /> : null}

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: 'Slowest road', value: `${Math.round(slowest.speedKmh)} km/h`, sub: slowest.name, tone: slowest.speedKmh < 12 ? 'act' : slowest.speedKmh < 22 ? 'watch' : 'good' },
              { label: 'Fullest drain', value: `${Math.round(worstDrain.levelPct)}%`, sub: worstDrain.name, tone: worstDrain.state },
              { label: 'Worst air', value: `Index ${worstAir.aqi}`, sub: worstAir.name, tone: worstAir.aqi > 150 ? 'act' : worstAir.aqi > 100 ? 'watch' : 'good' },
              { label: 'Truck', value: `${s.truck.binsToday} ${s.truck.binsToday === 1 ? 'bin' : 'bins'} emptied`, sub: s.truck.headingTo ? `Heading to ${s.zones.find((z) => z.id === s.truck.headingTo)?.name}` : 'Waiting for a full bin', tone: 'neutral' },
            ].map((f) => (
              <div key={f.label} className="flex flex-col gap-1 rounded-card border border-line p-4">
                <span className="text-[13px] text-muted">{f.label}</span>
                <span className="text-lg font-semibold" style={{ color: f.tone === 'neutral' ? undefined : stateColor(f.tone) }}>{f.value}</span>
                <span className="truncate text-[13px] text-muted">{f.sub}</span>
              </div>
            ))}
          </div>

          {zone ? <ZoneDetail z={zone} /> : null}

          <section className="flex flex-col gap-3">
            <H2>What happened</H2>
            <ol className="flex max-h-[360px] flex-col overflow-y-auto rounded-card border border-line">
              {s.feed.map((f) => (
                <li key={f.seq} className="flex items-start gap-3 border-b border-line px-4 py-2.5 text-sm last:border-b-0">
                  <span className="w-12 shrink-0 tabular-nums text-muted">{simClock(f.at)}</span>
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: f.tone === 'act' ? COLOR.act : f.tone === 'watch' ? COLOR.watch : f.tone === 'good' ? COLOR.good : COLOR.line }} aria-hidden="true" />
                  <span>{f.text}</span>
                </li>
              ))}
            </ol>
            <Note>Readings go to the same API routes as the real sensors, so traffic, bins, power, air and the resident app all move with the simulation. It stops by itself after 30 minutes.</Note>
          </section>
        </div>

        <aside className="flex flex-col gap-4">
          <section className="flex flex-col gap-4 rounded-card border border-line p-5">
            <H2>Run the city</H2>
            <fieldset className="flex flex-col gap-2" disabled={busy}>
              <legend className="mb-2 text-[13px] text-muted">Scenario</legend>
              {s.scenarios.map((o) => (
                <label key={o.id} className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3 ${chosen === o.id ? 'border-brand bg-brand-tint' : 'border-line hover:bg-raised'}`}>
                  <input type="radio" name="scenario" className="mt-1 accent-brand" checked={chosen === o.id} onChange={() => setScenario(o.id)} />
                  <span className="flex flex-col">
                    <span className="text-sm font-medium">{o.name}</span>
                    <span className="text-[13px] text-muted">{o.sub}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            <div className="flex flex-col gap-2">
              <span className="text-[13px] text-muted">Speed</span>
              <Segmented label="Speed" full options={SPEEDS} value={speed} onChange={setSpeed} />
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-[13px] text-muted">Readings go</span>
              <Segmented label="Readings go" full options={ROUTES} value={route} onChange={setRoute} />
              <span className="text-[12px] text-muted">
                {route === 'cloud'
                  ? 'Through the edge gateways, IoT Core, Kinesis and the ingest Lambda, like real sensors. A few US cents an hour while it runs.'
                  : 'Written straight into the API. Free, and works without the cloud.'}
              </span>
            </div>
            <label className="flex cursor-pointer items-start gap-3 text-sm">
              <input type="checkbox" className="mt-1 accent-brand" checked={texts} onChange={(e) => setTexts(e.target.checked)} />
              <span className="flex flex-col">
                <span className="font-medium">Send real texts</span>
                <span className="text-[13px] text-muted">Urgent flood, power and air alerts text people signed up in that area. Use test numbers only.</span>
              </span>
            </label>
            <div className="flex flex-wrap gap-2.5">
              <Button disabled={busy} onClick={() => void act('/api/v1/simulator/start', { scenario: chosen, speed, sendTexts: texts, route })}>
                <Play className="h-4 w-4" aria-hidden="true" />
                {s.running ? (chosen !== s.scenario ? 'Switch scenario' : 'Apply') : 'Start'}
              </Button>
              {s.running ? (
                <Button variant="secondary" disabled={busy} onClick={() => void act('/api/v1/simulator/stop', {})}>
                  <Square className="h-4 w-4" aria-hidden="true" /> Stop
                </Button>
              ) : (
                <Button variant="secondary" disabled={busy || s.ticks === 0} onClick={() => void act('/api/v1/simulator/reset', {})}>
                  <RotateCcw className="h-4 w-4" aria-hidden="true" /> Reset
                </Button>
              )}
            </div>
            {error ? <p role="alert" className="text-sm text-act">{error}</p> : null}
          </section>

          <section className="flex flex-col gap-3 rounded-card border border-line p-5">
            <H2>Add an event</H2>
            <div className="grid grid-cols-2 gap-2">
              {s.events.map((e) => {
                const Icon = SIM_ICON[{ rainstorm: 'flood', circle_jam: 'traffic', makola_fault: 'power', harmattan: 'air' }[e.id] ?? ''] ?? CloudRain;
                return (
                  <button
                    key={e.id}
                    type="button"
                    title={e.sub}
                    disabled={!s.running || busy}
                    onClick={() => void act('/api/v1/simulator/events', { event: e.id })}
                    className={`flex min-h-[64px] flex-col items-start gap-1 rounded-2xl border p-3 text-left text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50 ${e.active ? 'border-brand bg-brand-tint text-brand-dark' : 'border-line hover:border-brand'}`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    {e.name}
                    {e.active ? <span className="text-xs font-normal">Happening now</span> : null}
                  </button>
                );
              })}
            </div>
            {!s.running ? <p className="text-[13px] text-muted">Start the simulator to add events.</p> : null}
          </section>

          <section className="flex flex-col gap-3 rounded-card border border-line p-5">
            <div className="flex items-center justify-between">
              <H2>Open alerts</H2>
              <span className="text-[13px] text-muted">{open.length}</span>
            </div>
            {open.length === 0 ? <p className="text-sm text-muted">Nothing needs anyone right now.</p> : null}
            <ul className="flex flex-col gap-2">
              {open.slice(0, 6).map((i) => {
                const Icon = SIM_ICON[i.kind] ?? CloudRain;
                return (
                  <li key={i.id} className="flex items-start gap-3">
                    <Icon className="mt-0.5 h-4 w-4 shrink-0" color={stateColor(i.severity)} aria-hidden="true" />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-sm font-medium">{i.title}</span>
                      <span className="text-[13px] text-muted">
                        {i.detail}
                        {i.texted ? (
                          <span className="ml-1 inline-flex items-center gap-1 text-brand-dark">
                            <MessageSquare className="h-3 w-3" aria-hidden="true" /> Texted
                          </span>
                        ) : null}
                      </span>
                    </span>
                    <Chip tone={toneOf(i.severity)}>{word(i.severity)}</Chip>
                  </li>
                );
              })}
            </ul>
          </section>
        </aside>
      </div>

    </Page>
  );
}
