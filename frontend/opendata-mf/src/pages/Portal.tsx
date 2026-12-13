import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card, Chip, Fig, Figs, Grid, H2, Note, Page, SAMPLE_TRAFFIC, Table, inputClass, useApi, type TrafficCorridor } from '@smartcity/design';
import { downloadRows } from './csv';

type Cat = 'all' | 'traffic' | 'waste' | 'energy' | 'air' | 'water' | 'reports';
const CATS: Array<{ id: Cat; label: string }> = [
  { id: 'all', label: 'All · 12' },
  { id: 'traffic', label: 'Traffic · 3' },
  { id: 'waste', label: 'Waste · 2' },
  { id: 'energy', label: 'Energy · 2' },
  { id: 'air', label: 'Air · 2' },
  { id: 'water', label: 'Water and flooding · 2' },
  { id: 'reports', label: "Residents' reports · 1" },
];
const DATASETS: Array<{ name: string; cat: Cat; updated: string; formats: string; detail: string; to?: string }> = [
  { name: 'Traffic counts by hour', cat: 'traffic', updated: 'Every hour', formats: 'CSV, JSON', detail: '8 corridors, per hour', to: '/opendata/dataset' },
  { name: 'Bin fill by area', cat: 'waste', updated: 'Every hour', formats: 'CSV, JSON', detail: '8 areas, per hour' },
  { name: 'Feeder load and voltage', cat: 'energy', updated: 'Every 15 min', formats: 'CSV', detail: '8 feeders' },
  { name: 'Air readings', cat: 'air', updated: 'Every 15 min', formats: 'CSV, JSON', detail: 'PM2.5, NO₂, CO₂ at 4 stations' },
  { name: 'Drain water levels', cat: 'water', updated: 'Every 15 min', formats: 'CSV', detail: 'Odawna and Korle Lagoon' },
  { name: "Residents' reports by type", cat: 'reports', updated: 'Every day', formats: 'CSV', detail: 'Counts per area, no photos' },
  { name: 'AI decision log', cat: 'traffic', updated: 'Every hour', formats: 'CSV, JSON', detail: 'Every automatic change and who kept it' },
];

export function Portal(): React.ReactElement {
  const traffic = useApi<TrafficCorridor[]>('/api/v1/traffic/state', SAMPLE_TRAFFIC);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<Cat>('all');
  const rows = useMemo(() => DATASETS.filter((d) => (cat === 'all' || d.cat === cat) && d.name.toLowerCase().includes(q.toLowerCase())), [q, cat]);
  const preview = traffic.data.map((t) => ({ corridor: t.corridorName, vehicles: t.estimatedVehicleCount, speed_kmh: Math.round(t.estimatedSpeedKmh) }));

  return (
    <Page title="Accra's city data, free to use" sub="Traffic, bins, power, air and residents' reports from the pilot, updated every hour. Nothing here can identify a person." source={traffic.source} actions={<Chip tone="good">No sign-in needed</Chip>}>
      <Card className="flex flex-col gap-4">
        <form role="search" className="flex gap-2" onSubmit={(e) => e.preventDefault()}>
          <label className="sr-only" htmlFor="ds-search">Search datasets</label>
          <input id="ds-search" className={`${inputClass} min-w-0 flex-1`} placeholder="Search datasets" value={q} onChange={(e) => setQ(e.target.value)} />
          <Button type="submit">Search</Button>
        </form>
        <div className="flex flex-wrap gap-2">
          {CATS.map((c) => (
            <button key={c.id} type="button" aria-pressed={cat === c.id} onClick={() => setCat(c.id)} className={`rounded-full border px-3.5 py-1.5 text-[13px] ${cat === c.id ? 'border-brand bg-brand-tint font-medium text-brand-dark' : 'border-line hover:bg-raised'}`}>{c.label}</button>
          ))}
        </div>
        <Table head={['Dataset', 'Updated', 'Formats', 'Detail']} widths={[34, 18, 16, 32]} caption="Open datasets">
          {rows.map((d) => (
            <tr key={d.name}>
              <td className="font-medium">{d.to ? <Link to={d.to} className="text-brand-dark hover:underline">{d.name}</Link> : d.name}</td>
              <td>{d.updated}</td>
              <td>{d.formats}</td>
              <td>{d.detail}</td>
            </tr>
          ))}
        </Table>
        {rows.length === 0 ? <p className="text-sm text-muted">No dataset matches “{q}”.</p> : null}
        <Note>Free under the Creative Commons Attribution 4.0 licence. Credit “SmartCity Accra, AMA”.</Note>
      </Card>
      <Grid>
        <Card>
          <H2>Traffic counts right now</H2>
          <p className="text-[13px] text-muted">Vehicles counted by roadside sensors on each corridor.</p>
          <pre className="mt-3 overflow-x-auto rounded-[16px] bg-hero p-4 font-mono text-xs leading-5 text-hero-text">
            {['corridor,vehicles,speed_kmh', ...preview.slice(0, 4).map((r) => `${r.corridor},${r.vehicles},${r.speed_kmh}`)].join('\n')}
          </pre>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => downloadRows('traffic-now', preview)}>Download CSV</Button>
            <Button variant="secondary" onClick={() => downloadRows('traffic-now', preview, 'json')}>Download JSON</Button>
          </div>
          <p className="mt-2 font-mono text-xs text-muted">GET /api/v1/traffic/state</p>
        </Card>
        <Card>
          <H2>What we never publish</H2>
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm">
            <li>Names, phone numbers or payment details</li>
            <li>Exact homes: report locations are rounded to 100 m</li>
            <li>Any count below 5, so no one can be picked out</li>
            <li>Camera images: only the counts made from them</li>
          </ul>
          <Link to="/opendata/privacy" className="mt-3 inline-block text-sm font-medium text-brand-dark">The full rules</Link>
        </Card>
      </Grid>
      <Figs>
        <Fig label="SDG 11.6 · Waste collected on time" value="86%" sub="Up from 61% before the pilot" tone="good" to="/opendata/sdg11" />
        <Fig label="SDG 11.6 · Days with good air" value="19 of 30" sub="Across the 4 air stations" tone="watch" to="/opendata/sdg11" />
        <Fig label="SDG 11.2 · Average rush-hour speed" value="30 km/h" sub="On the 8 pilot corridors" to="/opendata/sdg11" />
        <Fig label="SDG 11.3 · Residents who voted" value="2,310" sub="On rules for the city's AI" to="/opendata/sdg11" />
      </Figs>
      <Note>SDG figures are sample figures from the pilot&apos;s seed until the sensors go live.</Note>
    </Page>
  );
}
