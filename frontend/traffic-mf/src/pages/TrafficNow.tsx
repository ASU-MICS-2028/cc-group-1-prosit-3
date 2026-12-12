import React, { useState } from 'react';
import { Chip, Fig, Figs, H2, LineChart, Note, Page, SAMPLE_TRAFFIC, Segmented, Swatch, Table, congestion, useApi, ReportsQueue, type TrafficCorridor } from '@smartcity/design';

type Range = 'today' | 'week' | 'month';
const HOURS = ['05:00', '07:00', '08:00', '10:00', '12:00', '14:00', '16:00', '17:00', '18:00', '21:00'];

export function TrafficNow(): React.ReactElement {
  const [range, setRange] = useState<Range>('today');
  const { data, source } = useApi<TrafficCorridor[]>('/api/v1/traffic/state', SAMPLE_TRAFFIC);
  const rows = [...data].sort((a, b) => a.estimatedSpeedKmh - b.estimatedSpeedKmh);
  const worst = rows[0];
  const avg = data.reduce((s, r) => s + r.estimatedSpeedKmh, 0) / Math.max(1, data.length);
  const vehicles15 = data.reduce((s, r) => s + r.estimatedVehicleCount, 0);

  return (
    <Page
      title="Traffic"
      sub="Speeds and counts from roadside cameras on the pilot corridors, with the green time the AI recommends."
      source={source}
      actions={
        <Segmented
          label="Time range"
          value={range}
          onChange={setRange}
          options={[
            { value: 'today', label: 'Today' },
            { value: 'week', label: '7 days' },
            { value: 'month', label: '30 days' },
          ]}
        />
      }
    >
      <Figs>
        <Fig label={`Average speed, ${data.length} corridors`} value={`${Math.round(avg)} km/h`} sub="5 km/h slower than last Friday" />
        {worst ? <Fig label="Worst now" value={worst.corridorName.replace('Kwame Nkrumah ', '')} sub={<span className="font-medium text-act">{congestion(worst.congestionLevel).label}, {Math.round(worst.estimatedSpeedKmh)} km/h</span>} /> : null}
        <Fig label="Vehicles in the last hour" value={Math.round(vehicles15 * 4).toLocaleString('en-GB')} sub="Counted by roadside cameras" />
        <Fig label="Light changes by the AI today" value="12" sub={<span className="font-medium text-brand-dark">See each change</span>} to="/traffic/signals" />
      </Figs>

      <figure className="flex flex-col gap-3 rounded-card border border-line p-5">
        <figcaption className="flex flex-wrap justify-between gap-2">
          <span className="text-base font-medium">Speed by hour at Kwame Nkrumah Circle</span>
          <span className="flex gap-4">
            <Swatch color="#0066FF" label="Today" />
            <Swatch color="#686D76" dashed label="Last Friday" />
          </span>
        </figcaption>
        <LineChart
          ariaLabel="Speed at Circle falls from 40 km/h at 05:00 to 15 km/h at 17:00; last Friday it fell to 22 km/h"
          xLabels={HOURS}
          yMax={60}
          unit=" km/h"
          series={[
            { label: 'Last Friday', values: [44, 40, 28, 26, 30, 31, 32, 22, 36, 40], color: '#686D76', dashed: true },
            { label: 'Today', values: [40, 36, 22, 18, 24, 26, 27, 15, null, null], color: '#0066FF' },
          ]}
          marker={{ series: 1, index: 7 }}
        />
      </figure>

      <section className="flex flex-col gap-3">
        <H2>Corridors</H2>
        <Table head={['Corridor', 'Vehicles, 15 min', 'Speed', 'State', 'Green time now']} widths={[30, 16, 14, 18, 22]} minWidth={720}>
          {rows.map((r) => {
            const c = congestion(r.congestionLevel);
            const byAi = r.recommendedGreenSplitSec !== 45;
            return (
              <tr key={r.zoneId}>
                <td className="font-medium">{r.corridorName}</td>
                <td>{Math.round(r.estimatedVehicleCount)}</td>
                <td>{Math.round(r.estimatedSpeedKmh)} km/h</td>
                <td>
                  <Chip tone={c.tone}>{c.label}</Chip>
                </td>
                <td>
                  {r.recommendedGreenSplitSec} s{byAi ? ', set by AI' : ''}
                </td>
              </tr>
            );
          })}
        </Table>
        <Note>Cameras count vehicles on the device; no images of people or number plates leave the camera.</Note>
      </section>
      <ReportsQueue domain="traffic" title="Reports from commuters" />
    </Page>
  );
}
