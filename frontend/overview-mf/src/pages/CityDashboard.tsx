import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { OctagonAlert, TriangleAlert } from 'lucide-react';
import {
  Chip,
  CityLiveAlerts,
  Hero,
  HeroText,
  Page,
  Segmented,
  Table,
  type Tone,
  combineSources,
  SAMPLE_BINS,
  SAMPLE_ENERGY,
  SAMPLE_SUMMARY,
  SAMPLE_TRAFFIC,
  useApi,
  useCityLive,
  worstAir,
  worstDrain,
  zoneName,
  type CitySummary,
  type EnergyFeeder,
  type SmartBin,
  type TrafficCorridor,
} from '@smartcity/design';

type Area = 'all' | 'EAST_LEGON' | 'MAKOLA';
type View = 'attention' | 'areas';
const VIEWS: ReadonlyArray<{ value: View; label: string }> = [
  { value: 'attention', label: 'Needs attention' },
  { value: 'areas', label: 'Area by area' },
];
const AREAS: ReadonlyArray<{ value: Area; label: string }> = [
  { value: 'all', label: 'All of Accra' },
  { value: 'EAST_LEGON', label: 'East Legon pilot' },
  { value: 'MAKOLA', label: 'Makola' },
];

/* Air, water and flood samples, shown until a staff member starts the city simulator. */
const SIMULATED: Record<string, { flood: string; air: number; reports: number }> = {
  MAKOLA: { flood: 'Low', air: 96, reports: 7 },
  CIRCLE: { flood: '78%', air: 104, reports: 5 },
  MADINA: { flood: 'Low', air: 88, reports: 4 },
  EAST_LEGON: { flood: 'Low', air: 54, reports: 2 },
  OSU: { flood: 'Low', air: 61, reports: 3 },
  SPINTEX: { flood: 'Low', air: 66, reports: 1 },
  AIRPORT: { flood: 'Low', air: 58, reports: 1 },
  TEMA: { flood: 'Low', air: 72, reports: 2 },
};

export function CityDashboard(): React.ReactElement {
  const [area, setArea] = useState<Area>('all');
  const [view, setView] = useState<View>('attention');
  const summary = useApi<CitySummary>('/api/v1/analytics/summary', SAMPLE_SUMMARY);
  const traffic = useApi<TrafficCorridor[]>('/api/v1/traffic/state', SAMPLE_TRAFFIC);
  const energy = useApi<EnergyFeeder[]>('/api/v1/energy/state', SAMPLE_ENERGY);
  const bins = useApi<SmartBin[]>('/api/v1/waste/bins', SAMPLE_BINS);
  const source = combineSources(summary.source, traffic.source, energy.source, bins.source);
  // While the simulator runs, flood and air follow it instead of the samples.
  const live = useCityLive();
  const drain = live ? worstDrain(live) : undefined;
  const air = live ? worstAir(live) : undefined;
  const flood: { title: string; meta: string; tone: Tone; glance: string } | null = live
    ? drain && drain.levelPct >= 75
      ? {
          title: drain.levelPct >= 100 ? `${drain.name} drain is overflowing` : `${drain.name} drain at ${Math.round(drain.levelPct)}%${live.rainMmPerHr > 1 ? ', still raining' : ''}`,
          meta: `Flooding · ${zoneName(drain.zoneId)} · rain ${Math.round(live.rainMmPerHr)} mm an hour`,
          tone: drain.levelPct >= 90 ? 'act' : 'watch',
          glance: `${drain.name} drain ${Math.round(drain.levelPct)}%`,
        }
      : null
    : { title: 'Drain at 78%, rain coming', meta: 'Flooding · Odawna · 40 min', tone: 'act', glance: 'Odawna drain 78%, rain from 15:00' };
  const airRow: { title: string; meta: string; tone: Tone; glance: string } | null = live
    ? air && air.aqi > 100
      ? {
          title: air.aqi > 150 ? `Air unhealthy in ${air.name}` : `Air unhealthy for children in ${air.name}`,
          meta: `Air · AQI ${air.aqi} · simulated`,
          tone: air.aqi > 200 ? 'act' : 'watch',
          glance: `AQI ${air.aqi} in ${air.name}`,
        }
      : null
    : { title: 'Air unhealthy for children at Kaneshie Market', meta: 'Air · AQI 112 · simulated', tone: 'watch', glance: 'AQI 112 at Kaneshie Market' };
  const glanceFlood = flood ?? { glance: drain ? `Fullest drain ${drain.name}, ${Math.round(drain.levelPct)}%` : 'No drain data', tone: 'good' as Tone };
  const glanceAir = airRow ?? { glance: air ? `Worst AQI ${air.aqi} in ${air.name}` : 'No air data', tone: 'good' as Tone };

  const inArea = <T extends { zoneId: string }>(rows: T[]): T[] => (area === 'all' ? rows : rows.filter((r) => r.zoneId === area));
  const worstRoad = [...inArea(traffic.data)].sort((a, b) => a.estimatedSpeedKmh - b.estimatedSpeedKmh)[0];
  const binsFull = bins.data.filter((b) => b.fillPct >= 80).length;
  const flagged = energy.data.filter((e) => e.lossOrFaultDetected);
  const severe = worstRoad?.congestionLevel === 'SEVERE';
  const needsYou = (flagged.length > 0 ? 1 : 0) + (flood?.tone === 'act' ? 1 : 0) + (severe ? 1 : 0);
  const zones = Array.from(new Set(traffic.data.map((t) => t.zoneId))).filter((z) => area === 'all' || z === area);

  return (
    <Page
      title="Good evening, Akosua"
      sub="Accra right now, across every system."
      source={source}
      actions={<Segmented label="Area" options={AREAS} value={area} onChange={setArea} />}
    >
      <Hero eyebrow="Accra right now" title={needsYou === 0 ? 'Nothing needs you now' : `${needsYou} ${needsYou === 1 ? 'thing needs' : 'things need'} you`}>
        <HeroText>{heroLine([
          flagged.length > 0 ? `A suspected illegal connection in ${zoneName(flagged[0].zoneId)}` : null,
          flood ? (live ? `${drain?.name ?? 'a'} drain at ${Math.round(drain?.levelPct ?? 0)}%` : 'flood water rising at Odawna') : null,
          worstRoad ? `${worstRoad.corridorName} at ${Math.round(worstRoad.estimatedSpeedKmh)} km/h` : null,
        ])}</HeroText>
        <div className="mt-2 flex flex-wrap gap-6 text-[13px] text-hero-text">
          <span>
            <span className="block text-[22px] font-semibold text-white">{Math.round(summary.data.avgCorridorSpeedKmh)} km/h</span>
            Average speed
          </span>
          <span>
            <span className="block text-[22px] font-semibold text-white">
              {binsFull} of {bins.data.length}
            </span>
            Bins full
          </span>
          <span>
            <span className="block text-[22px] font-semibold text-white">{Math.round(summary.data.estimatedGridLossPct)}%</span>
            Grid loss
          </span>
          <span>
            <span className="block text-[22px] font-semibold text-white">27</span>
            AI changes today
          </span>
        </div>
      </Hero>

      <CityLiveAlerts staff limit={4} />

      {/* Laptops and wide monitors: the list on the left, every system at a glance on the right. */}
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <section className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Segmented label="Show" options={VIEWS} value={view} onChange={setView} />
          <Link to="/overview/alerts" className="text-sm font-medium text-brand-dark hover:text-brand-dark">
            All alerts
          </Link>
        </div>
        {view === 'attention' ? (
          <div className="flex flex-col rounded-card border border-line px-5">
            {flagged.slice(0, 1).map((f) => (
              <AttentionRow key={f.feederId} tone="act" title="Suspected unmetered load" meta={`Energy · ${zoneName(f.zoneId)} · 6 h`} to="/power/alarms" />
            ))}
            {flood ? <AttentionRow tone={flood.tone} title={flood.title} meta={flood.meta} to="/overview/emergency" /> : null}
            {worstRoad ? <AttentionRow tone="watch" title={`${worstRoad.corridorName} slow, AI gave ${worstRoad.recommendedGreenSplitSec} s green`} meta={`Traffic · ${zoneName(worstRoad.zoneId)} · 12 min`} to="/traffic/signals" action="Review" /> : null}
            {binsFull > 0 ? (
              <AttentionRow tone="watch" title={`${binsFull} ${binsFull === 1 ? 'bin' : 'bins'} over 80% full`} meta={`Waste · ${bins.data.filter((b) => b.fillPct >= 80).map((b) => zoneName(b.zoneId)).join(', ')}`} to="/waste/ops" />
            ) : null}
            {airRow ? <AttentionRow tone={airRow.tone} title={airRow.title} meta={airRow.meta} to="/overview/impact" /> : null}
          </div>
        ) : (
          <>
            <Table head={['Area', 'Traffic', 'Fullest bin', 'Power', 'Flood', 'Air', 'Reports today']} widths={[22, 12, 13, 15, 11, 11, 16]} minWidth={760}>
              {zones.map((z) => {
                const t = traffic.data.find((r) => r.zoneId === z);
                const b = bins.data.filter((r) => r.zoneId === z).sort((p, q) => q.fillPct - p.fillPct)[0];
                const e = energy.data.find((r) => r.zoneId === z);
                const sample = SIMULATED[z] ?? { flood: 'Low', air: 60, reports: 0 };
                const zoneDrain = live ? live.drains.filter((d) => d.zoneId === z).sort((p, q) => q.levelPct - p.levelPct)[0] : undefined;
                const zoneAir = live?.zones?.find((r) => r.id === z);
                const sim = {
                  flood: live ? (zoneDrain ? (zoneDrain.levelPct >= 75 ? `${Math.round(zoneDrain.levelPct)}%` : 'Low') : '—') : sample.flood,
                  air: zoneAir ? zoneAir.aqi : sample.air,
                  reports: sample.reports,
                };
                return (
                  <tr key={z}>
                    <td className="font-medium">{t?.corridorName.startsWith('Kwame') ? 'Kwame Nkrumah Circle' : zoneName(z)}</td>
                    <td>{t ? `${Math.round(t.estimatedSpeedKmh)} km/h` : '—'}</td>
                    <td>{b ? `${Math.round(b.fillPct)}%` : '—'}</td>
                    <td>{e ? e.lossOrFaultDetected ? <Chip tone="act">Loss flagged</Chip> : 'Normal' : '—'}</td>
                    <td>{sim.flood}</td>
                    <td>AQI {sim.air}</td>
                    <td>{sim.reports}</td>
                  </tr>
                );
              })}
            </Table>
            <p className="text-xs text-muted">
              {live
                ? 'Traffic, bins and power come from the city API. Air and flood follow the city simulator.'
                : 'Traffic, bins and power come from the city API. Air, water and flood readings are samples until the simulator runs or those sensors go live.'}
            </p>
          </>
        )}
      </section>
      <SystemsGlance
        speed={worstRoad ? `${worstRoad.corridorName}, ${Math.round(worstRoad.estimatedSpeedKmh)} km/h` : 'No data'}
        roadTone={severe ? 'act' : 'watch'}
        binsFull={binsFull}
        binsTotal={bins.data.length}
        flagged={flagged.map((f) => zoneName(f.zoneId))}
        flood={glanceFlood}
        air={glanceAir}
      />
      </div>
    </Page>
  );
}

/** "A, B, and C." from the parts that are there; a quiet line when none are. */
const heroLine = (parts: Array<string | null>): string => {
  const have = parts.filter((p): p is string => Boolean(p));
  if (have.length === 0) {
    return 'Every system is running normally.';
  }
  const text = have.length === 1 ? have[0] : `${have.slice(0, -1).join(', ')}, and ${have[have.length - 1]}`;
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
};

const WORD: Record<string, string> = { act: 'Act now', watch: 'Watch', good: 'Normal' };

function SystemsGlance({
  speed,
  roadTone,
  binsFull,
  binsTotal,
  flagged,
  flood,
  air,
}: {
  speed: string;
  roadTone: Tone;
  binsFull: number;
  binsTotal: number;
  flagged: string[];
  flood: { glance: string; tone: Tone };
  air: { glance: string; tone: Tone };
}): React.ReactElement {
  const rows: Array<{ name: string; state: string; tone: Tone; word: string; to: string }> = [
    { name: 'Traffic', state: `Slowest: ${speed}`, tone: roadTone, word: roadTone === 'act' ? 'Jammed' : 'Slow', to: '/traffic' },
    { name: 'Flooding', state: flood.glance, tone: flood.tone, word: WORD[flood.tone] ?? 'Watch', to: '/overview/water' },
    { name: 'Power', state: flagged.length > 0 ? `Loss flagged in ${flagged.join(', ')}` : 'No feeder flagged', tone: flagged.length > 0 ? 'act' : 'good', word: flagged.length > 0 ? 'Act now' : 'Normal', to: '/power' },
    { name: 'Waste', state: `${binsFull} of ${binsTotal} bins over 80%`, tone: binsFull > 0 ? 'watch' : 'good', word: binsFull > 0 ? 'Watch' : 'Normal', to: '/waste/ops' },
    { name: 'Water supply', state: 'Possible leak near Osu', tone: 'watch', word: 'Watch', to: '/overview/water-pressure' },
    { name: 'Air', state: air.glance, tone: air.tone, word: WORD[air.tone] ?? 'Watch', to: '/overview/impact' },
  ];
  return (
    <section aria-labelledby="glance" className="flex flex-col gap-3">
      <h2 id="glance" className="text-base font-medium">Each system</h2>
      <ul className="flex flex-col rounded-card border border-line px-5">
        {rows.map((r) => (
          <li key={r.name} className="border-b border-line last:border-b-0">
            <Link to={r.to} className="flex items-center justify-between gap-3 py-3 hover:text-brand-dark">
              <span className="flex min-w-0 flex-col">
                <span className="text-sm font-medium">{r.name}</span>
                <span className="text-xs text-muted">{r.state}</span>
              </span>
              <Chip tone={r.tone}>{r.word}</Chip>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function AttentionRow({ tone, title, meta, to, action = 'Open' }: { tone: Tone; title: string; meta: string; to: string; action?: string }): React.ReactElement {
  return (
    <div className="flex items-center gap-3 border-b border-line py-3.5 last:border-b-0">
      {/* Word and shape as well as colour (brand kit): an octagon to act now, a triangle to watch. */}
      {tone === 'act' ? (
        <OctagonAlert className="h-[18px] w-[18px] shrink-0 text-act" aria-label="Act now" />
      ) : (
        <TriangleAlert className="h-[18px] w-[18px] shrink-0 text-watch-dot" aria-label="Watch" />
      )}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[15px] font-medium">{title}</span>
        <span className="text-xs text-muted">{meta}</span>
      </span>
      <Link to={to} className={`rounded-[14px] px-3.5 py-2 text-[13px] font-medium ${action === 'Open' ? 'bg-brand text-white hover:bg-brand-dark' : 'bg-raised text-ink hover:bg-line'}`}>
        {action}
      </Link>
    </div>
  );
}

