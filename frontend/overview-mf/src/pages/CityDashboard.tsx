import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Car, Droplets, Trash2, Wind, Zap, Waves } from 'lucide-react';
import {
  Chip,
  H2,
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
  zoneName,
  type CitySummary,
  type EnergyFeeder,
  type SmartBin,
  type TrafficCorridor,
} from '@smartcity/design';

type Area = 'all' | 'EAST_LEGON' | 'MAKOLA';
const AREAS: ReadonlyArray<{ value: Area; label: string }> = [
  { value: 'all', label: 'All of Accra' },
  { value: 'EAST_LEGON', label: 'East Legon pilot' },
  { value: 'MAKOLA', label: 'Makola' },
];

/* Air, water and flood sensors are not in the API yet: simulated, as the design notes. */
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

const congestionTone = (level: string): Tone =>
  level === 'SEVERE' ? 'act' : level === 'HIGH' ? 'watch' : 'good';

function Tile({ icon: Icon, name, tone, label, value, text, to }: { icon: React.ComponentType<{ className?: string }>; name: string; tone: Tone; label: string; value: string; text: string; to: string }): React.ReactElement {
  return (
    <Link to={to} className="flex flex-col gap-2 rounded-card border border-line p-[18px] text-ink hover:border-brand-soft">
      <span className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm font-medium">
          <Icon className="h-[18px] w-[18px]" />
          {name}
        </span>
        <Chip tone={tone}>{label}</Chip>
      </span>
      <span className="text-[28px] font-semibold leading-tight">{value}</span>
      <span className="text-[13px] text-muted">{text}</span>
    </Link>
  );
}

export function CityDashboard(): React.ReactElement {
  const [area, setArea] = useState<Area>('all');
  const summary = useApi<CitySummary>('/api/v1/analytics/summary', SAMPLE_SUMMARY);
  const traffic = useApi<TrafficCorridor[]>('/api/v1/traffic/state', SAMPLE_TRAFFIC);
  const energy = useApi<EnergyFeeder[]>('/api/v1/energy/state', SAMPLE_ENERGY);
  const bins = useApi<SmartBin[]>('/api/v1/waste/bins', SAMPLE_BINS);
  const source = combineSources(summary.source, traffic.source, energy.source, bins.source);

  const inArea = <T extends { zoneId: string }>(rows: T[]): T[] => (area === 'all' ? rows : rows.filter((r) => r.zoneId === area));
  const worstRoad = [...inArea(traffic.data)].sort((a, b) => a.estimatedSpeedKmh - b.estimatedSpeedKmh)[0];
  const fullestBin = [...inArea(bins.data)].sort((a, b) => b.fillPct - a.fillPct)[0];
  const lossFeeder = [...inArea(energy.data)].sort((a, b) => b.normalizedResidual - a.normalizedResidual)[0];
  const binsFull = bins.data.filter((b) => b.fillPct >= 80).length;
  const flagged = energy.data.filter((e) => e.lossOrFaultDetected);
  const severe = worstRoad?.congestionLevel === 'SEVERE';
  const needsYou = (flagged.length > 0 ? 1 : 0) + 1 + (severe ? 1 : 0);
  const zones = Array.from(new Set(traffic.data.map((t) => t.zoneId))).filter((z) => area === 'all' || z === area);

  return (
    <Page
      title="Good evening, Akosua"
      sub="Accra right now, across every system."
      source={source}
      actions={<Segmented label="Area" options={AREAS} value={area} onChange={setArea} />}
    >
      <Hero eyebrow="Accra right now" title={`${needsYou} things need you`}>
        <HeroText>
          {flagged.length > 0 ? `A suspected illegal connection in ${zoneName(flagged[0].zoneId)}, ` : ''}flood water rising at Odawna
          {worstRoad ? `, and ${worstRoad.corridorName} at ${Math.round(worstRoad.estimatedSpeedKmh)} km/h.` : '.'}
        </HeroText>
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

      <section className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(300px, 100%), 1fr))' }}>
        {worstRoad ? (
          <Tile icon={Car} name="Traffic" tone={congestionTone(worstRoad.congestionLevel)} label={worstRoad.congestionLevel === 'SEVERE' ? 'Act now' : worstRoad.congestionLevel === 'HIGH' ? 'Watch' : 'Good'} value={`${Math.round(worstRoad.estimatedSpeedKmh)} km/h`} text={`${worstRoad.corridorName}. AI suggests ${worstRoad.recommendedGreenSplitSec} s green.`} to="/traffic" />
        ) : null}
        {fullestBin ? (
          <Tile icon={Trash2} name="Waste" tone={fullestBin.fillPct >= 90 ? 'act' : fullestBin.fillPct >= 75 ? 'watch' : 'good'} label={fullestBin.fillPct >= 90 ? 'Act now' : fullestBin.fillPct >= 75 ? 'Watch' : 'Good'} value={`${Math.round(fullestBin.fillPct)}%`} text={`Fullest bin, ${zoneName(fullestBin.zoneId)}. Full in ${fullestBin.hoursToFull <= 0 ? 'now' : `${fullestBin.hoursToFull.toFixed(1)} h`}.`} to="/waste/ops" />
        ) : null}
        {lossFeeder ? (
          <Tile icon={Zap} name="Energy" tone={lossFeeder.lossOrFaultDetected ? 'act' : 'good'} label={lossFeeder.lossOrFaultDetected ? 'Act now' : 'Good'} value={`${(lossFeeder.estimatedKw - lossFeeder.measuredKw).toFixed(1)} kW`} text={lossFeeder.lossOrFaultDetected ? `Unmetered on the ${zoneName(lossFeeder.zoneId)} feeder.` : `Metered and estimated load agree in ${zoneName(lossFeeder.zoneId)}.`} to="/power/alarms" />
        ) : null}
        <Tile icon={Droplets} name="Water" tone="good" label="Good" value="2.4 bar" text="Pressure normal in all 8 zones. No leaks found today." to="/overview/water" />
        <Tile icon={Waves} name="Flooding" tone="act" label="Act now" value="78%" text="Odawna drain full. Heavy rain expected from 15:00." to="/overview/emergency" />
        <Tile icon={Wind} name="Air" tone="watch" label="Watch" value="AQI 112" text="Kaneshie Market. Unhealthy for children and older people." to="/overview/impact" />
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <H2>Needs attention</H2>
          <Link to="/overview/alerts" className="text-sm font-medium text-brand hover:text-brand-dark">
            See all
          </Link>
        </div>
        <div className="flex flex-col rounded-card border border-line px-5">
          {flagged.slice(0, 1).map((f) => (
            <AttentionRow key={f.feederId} tone="act" title="Suspected unmetered load" meta={`Energy · ${zoneName(f.zoneId)} · 6 h`} to="/power/alarms" />
          ))}
          <AttentionRow tone="act" title="Drain at 78%, rain coming" meta="Flooding · Odawna · 40 min" to="/overview/emergency" />
          {worstRoad ? <AttentionRow tone="watch" title={`${worstRoad.corridorName} slow, AI gave ${worstRoad.recommendedGreenSplitSec} s green`} meta={`Traffic · ${zoneName(worstRoad.zoneId)} · 12 min`} to="/traffic/signals" action="Review" /> : null}
          <AttentionRow tone="watch" title={`${binsFull} bins over 80% full`} meta={`Waste · ${bins.data.filter((b) => b.fillPct >= 80).map((b) => zoneName(b.zoneId)).join(', ')}`} to="/waste/ops" />
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <H2>Area by area</H2>
        <Table head={['Area', 'Traffic', 'Fullest bin', 'Power', 'Flood', 'Air', 'Reports today']} widths={[22, 12, 13, 15, 11, 11, 16]} minWidth={760}>
          {zones.map((z) => {
            const t = traffic.data.find((r) => r.zoneId === z);
            const b = bins.data.filter((r) => r.zoneId === z).sort((p, q) => q.fillPct - p.fillPct)[0];
            const e = energy.data.find((r) => r.zoneId === z);
            const sim = SIMULATED[z] ?? { flood: 'Low', air: 60, reports: 0 };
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
        <p className="text-xs text-muted">Traffic, bins and power come from the city API. Air, water and flood readings are simulated until those sensors go live.</p>
      </section>
    </Page>
  );
}

function AttentionRow({ tone, title, meta, to, action = 'Open' }: { tone: Tone; title: string; meta: string; to: string; action?: string }): React.ReactElement {
  return (
    <div className="flex items-center gap-3 border-b border-line py-3.5 last:border-b-0">
      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${tone === 'act' ? 'bg-act' : 'bg-watch-dot'}`} aria-hidden="true" />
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

