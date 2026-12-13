import React, { useState } from 'react';
import { Button, ButtonLink, Card, Grid, H2, Item, Note, Page, Segmented } from '@smartcity/design';

type Layer = 'people' | 'flood' | 'trip';
type District = { name: string; col: number; row: number; people: number; flood: number; trip: number };

const DISTRICTS: District[] = [
  { name: 'Kasoa edge', col: 1, row: 3, people: 44, flood: 22, trip: 35 },
  { name: 'Weija', col: 2, row: 3, people: 31, flood: 40, trip: 28 },
  { name: 'Ga South', col: 2, row: 2, people: 38, flood: 18, trip: 30 },
  { name: 'Ablekuma', col: 3, row: 3, people: 18, flood: 26, trip: 20 },
  { name: 'Okaikwei', col: 3, row: 2, people: 9, flood: 15, trip: 14 },
  { name: 'Accra Central', col: 4, row: 3, people: 2, flood: 30, trip: 12 },
  { name: 'Osu', col: 5, row: 3, people: 3, flood: 10, trip: 10 },
  { name: 'Ayawaso', col: 4, row: 2, people: 16, flood: 20, trip: 18 },
  { name: 'East Legon', col: 5, row: 2, people: 14, flood: 8, trip: 16 },
  { name: 'Madina', col: 5, row: 1, people: 29, flood: 6, trip: 26 },
  { name: 'Adenta', col: 6, row: 1, people: 33, flood: 5, trip: 31 },
  { name: 'Tema West', col: 6, row: 2, people: 11, flood: 12, trip: 15 },
];

const LAYERS: Record<Layer, { label: string; unit: string; max: number; legend: string }> = {
  people: { label: 'People', unit: '%', max: 45, legend: 'Change in people, 2025 to 2040' },
  flood: { label: 'Flood risk', unit: '%', max: 45, legend: 'Share of homes on land that floods once in 10 years, 2040' },
  trip: { label: 'Trip time', unit: '%', max: 45, legend: 'Longer rush-hour trips to the centre, 2040' },
};

/** Sequential blue ramp: light for less, dark for more. */
const shade = (v: number, max: number): string => {
  const t = Math.max(0, Math.min(1, v / max));
  const steps = ['#E6F0FF', '#C2D8FF', '#8FB6FF', '#4D8CFF', '#0066FF', '#0047B3'];
  return steps[Math.min(steps.length - 1, Math.floor(t * steps.length))];
};

function downloadDistricts(): void {
  const head = 'district,people_change_pct_2025_2040,homes_flood_risk_pct_2040,longer_trip_pct_2040';
  const csv = [head, ...DISTRICTS.map((d) => [d.name, d.people, d.flood, d.trip].join(','))].join('\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'accra-growth-2040.csv';
  a.click();
  URL.revokeObjectURL(url);
}

export function Growth(): React.ReactElement {
  const [layer, setLayer] = useState<Layer>('people');
  const L = LAYERS[layer];
  return (
    <Page title="Where Accra will grow" sub="Population change by 2040 if today's trends continue. The AI baseline scenario." back={{ to: '/planning', label: 'Back to planning' }} actions={<><Button variant="secondary" onClick={downloadDistricts}>Download data</Button><ButtonLink to="/planning">Test a fix</ButtonLink></>}>
      <Card className="flex flex-col gap-4">
        <Segmented label="Show" value={layer} onChange={setLayer} options={(Object.keys(LAYERS) as Layer[]).map((k) => ({ value: k, label: LAYERS[k].label }))} />
        <p className="text-sm text-muted">{L.legend}</p>
        {/* Phones: the districts as a ranked list, so no name is cut. Wider screens: the tile map. */}
        <ol className="flex flex-col gap-2 sm:hidden" aria-label={L.legend}>
          {[...DISTRICTS].sort((a, b) => b[layer] - a[layer]).map((d) => (
            <li key={d.name} className="flex items-center gap-3">
              <span className="w-28 shrink-0 text-sm">{d.name}</span>
              <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-raised">
                <span className="block h-full rounded-full" style={{ width: `${Math.max(4, (d[layer] / L.max) * 100)}%`, background: shade(d[layer], L.max) }} />
              </span>
              <span className="w-12 shrink-0 text-right text-sm font-medium">+{d[layer]}{L.unit}</span>
            </li>
          ))}
        </ol>
        <div className="hidden sm:block">
        <div className="grid grid-cols-6 grid-rows-3 gap-2" role="list" aria-label={L.legend}>
          {DISTRICTS.map((d) => {
            const v = d[layer];
            const bg = shade(v, L.max);
            const dark = v / L.max > 0.5;
            return (
              <div key={d.name} role="listitem" style={{ gridColumn: d.col, gridRow: d.row, background: bg }} className={`flex min-h-[78px] flex-col justify-between rounded-[14px] p-2.5 ${dark ? 'text-white' : 'text-ink'}`}>
                <span className="text-xs font-medium leading-tight">{d.name}</span>
                <span className="text-lg font-semibold">+{v}{L.unit}</span>
              </div>
            );
          })}
        </div>
        </div>
        <div className="hidden items-center gap-2 text-xs text-muted sm:flex" aria-hidden="true">
          Less
          {['#E6F0FF', '#C2D8FF', '#8FB6FF', '#4D8CFF', '#0066FF', '#0047B3'].map((c) => <span key={c} className="h-3 w-8 rounded" style={{ background: c }} />)}
          More
        </div>
      </Card>
      <Grid>
        <Card>
          <H2>What this means</H2>
          <Item chip="Act now" tone="act">Kasoa edge and Ga South grow fastest but have no clinic within 5 km for 120,000 people.</Item>
          <Item chip="Watch" tone="watch">Adenta and Madina will need 40% more water by 2035. The Kpong line is near its limit.</Item>
          <Item chip="Watch" tone="watch">Weija growth puts 9,000 new homes on land that floods once every 10 years.</Item>
          <Item chip="Good" tone="good">Central Accra stays steady, so schools there have room.</Item>
        </Card>
      </Grid>
      <Note>Sample data. Based on census 2021 and building permits; the range by 2040 is ±9%. Tiles are placed roughly west to east, not to scale.</Note>
    </Page>
  );
}
