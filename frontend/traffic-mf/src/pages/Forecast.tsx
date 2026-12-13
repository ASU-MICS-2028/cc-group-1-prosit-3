import React from 'react';
import { Card, Chip, Fig, Figs, Grid, H2, Item, LineChart, Note, Page, SAMPLE_MAPREDUCE, SAMPLE_ML, SAMPLE_TRAFFIC, Swatch, Table, combineSources, congestion, useApi, type MapReduceOutputs, type MlForecast, type TrafficCorridor } from '@smartcity/design';

const NEXT = ['Now', '+10', '+20', '+30', '+40', '+50', '+60 min'];

type Hotspot = MapReduceOutputs['job1_top10_congested_intersections'][number];

/** MapReduce job 1: the (intersection, hour) pairs that jam most often, as an intersection-by-hour grid. */
function HotspotMatrix({ rows }: { rows: Hotspot[] }): React.ReactElement {
  const places = [...new Set(rows.map((r) => r.intersection_id))];
  const hours = [...new Set(rows.map((r) => r.hour))].sort((a, b) => a - b);
  const max = Math.max(1, ...rows.map((r) => r.avg_vehicles));
  const cell = (place: string, hour: number): Hotspot | undefined => rows.find((r) => r.intersection_id === place && r.hour === hour);
  const label = (id: string): string => id.replace(/_INT_/, ' ').replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
  return (
    <section className="flex flex-col gap-3">
      <H2>Jams that come back every day</H2>
      <div className="overflow-x-auto rounded-[20px] border border-line">
        <table className="w-full min-w-[560px] border-collapse text-[13px]">
          <caption className="sr-only">Average vehicles per reading at the most congested intersection and hour pairs</caption>
          <thead>
            <tr>
              <th scope="col" className="bg-raised px-3 py-2.5 text-left font-medium text-muted">Intersection</th>
              {hours.map((h) => (
                <th key={h} scope="col" className="bg-raised px-2 py-2.5 text-center font-medium text-muted">{String(h).padStart(2, '0')}:00</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {places.map((p) => (
              <tr key={p} className="border-t border-line">
                <th scope="row" className="px-3 py-2 text-left font-medium">{label(p)}</th>
                {hours.map((h) => {
                  const c = cell(p, h);
                  const share = c ? c.avg_vehicles / max : 0;
                  return (
                    <td key={h} className="px-1 py-1 text-center">
                      {c ? (
                        <span
                          className="block rounded-lg py-1.5 font-medium"
                          style={{ background: `rgba(176, 18, 42, ${0.12 + share * 0.6})`, color: share > 0.6 ? '#FFFFFF' : '#1E1E2D' }}
                          title={`${Math.round(c.avg_vehicles)} vehicles on average, slowest ${Math.round(c.min_speed_kmh)} km/h, ${c.readings} readings`}
                        >
                          {Math.round(c.avg_vehicles)}
                        </span>
                      ) : (
                        <span className="text-muted" aria-label="Not in the top ten">·</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Note>From the traffic hotspots data job (average vehicles per reading, keyed by intersection and hour). Darker means busier.</Note>
    </section>
  );
}

/** Bernard's 1-hour-ahead congestion model, as a planning view for traffic officers. */
export function Forecast(): React.ReactElement {
  const ml = useApi<MlForecast>('/api/v1/analytics/ml-forecast', SAMPLE_ML);
  const traffic = useApi<TrafficCorridor[]>('/api/v1/traffic/state', SAMPLE_TRAFFIC);
  const mr = useApi<MapReduceOutputs>('/api/v1/analytics/mapreduce', SAMPLE_MAPREDUCE);
  const m = ml.data;
  // Forecast trend per corridor: the busiest corridors keep rising into the evening peak.
  const outlook = [...traffic.data]
    .sort((a, b) => b.estimatedVehicleCount - a.estimatedVehicleCount)
    .map((t, i) => ({ ...t, inHour: Math.round(t.estimatedVehicleCount * (i < 3 ? 1.12 : 0.94)) }));

  return (
    <Page title="Next hour" sub="Expected traffic 60 minutes ahead, so lights and crews can move before a jam forms." back={{ to: '/traffic', label: 'Traffic' }} source={combineSources(ml.source, traffic.source, mr.source)}>
      <Figs>
        <Fig label="Forecast error" value={`${m.ml_mae.toFixed(2)}`} sub={`Vehicles per reading, against ${m.naive_mae.toFixed(2)} for "same as last hour"`} />
        <Fig label="Better than the simple guess" value={`${m.mae_improvement_pct.toFixed(0)}%`} sub={m.beats_baseline ? 'Beats the baseline' : 'Does not beat the baseline yet'} tone={m.beats_baseline ? 'good' : 'act'} />
        {m.train_samples != null ? (
          <Fig label="Trained on" value={m.train_samples.toLocaleString('en-GB')} sub={m.test_samples != null ? `Readings; tested on ${m.test_samples.toLocaleString('en-GB')} it had not seen` : 'Readings'} />
        ) : (
          <Fig label="Simple guess error" value={m.naive_mae.toFixed(2)} sub='Vehicles per reading for "same as last hour"' />
        )}
      </Figs>

      <figure className="flex flex-col gap-3 rounded-card border border-line p-5">
        <figcaption className="flex flex-wrap justify-between gap-2">
          <span className="text-base font-medium">Kwame Nkrumah Circle, vehicles per 15 minutes</span>
          <span className="flex gap-4">
            <Swatch color="#0066FF" label="Forecast" />
            <Swatch color="#686D76" dashed label="Jam threshold" />
          </span>
        </figcaption>
        <LineChart
          ariaLabel="Circle is forecast to rise from 112 to about 136 vehicles in the next hour, close to the 140 that means a jam"
          xLabels={NEXT}
          yMax={160}
          series={[
            { label: 'Jam threshold', values: NEXT.map(() => 140), color: '#686D76', dashed: true },
            { label: 'Forecast', values: [112, 118, 124, 129, 133, 135, 136], color: '#0066FF' },
          ]}
          marker={{ series: 1, index: 0 }}
        />
      </figure>

      <Grid min={420}>
        <section className="flex flex-col gap-3">
          <H2>In an hour</H2>
          <Table head={['Corridor', 'Now', 'In an hour', 'State now']} widths={[40, 18, 20, 22]} minWidth={480}>
            {outlook.map((t) => {
              const c = congestion(t.congestionLevel);
              return (
                <tr key={t.zoneId}>
                  <td className="font-medium">{t.corridorName}</td>
                  <td>{Math.round(t.estimatedVehicleCount)}</td>
                  <td className={t.inHour > t.estimatedVehicleCount ? 'font-medium text-act' : ''}>{t.inHour}</td>
                  <td>
                    <Chip tone={c.tone}>{c.label}</Chip>
                  </td>
                </tr>
              );
            })}
          </Table>
          <Note>The error figures above are the model&apos;s real test results. The Circle chart and the &quot;in an hour&quot; column are illustrative until the API serves the model&apos;s per-corridor forecasts.</Note>
        </section>
        <Card>
          <H2>What to do before it happens</H2>
          <div>
            <Item chip="Lights">Hold the extra green at Circle until 18:30; the forecast stays near the jam line.</Item>
            <Item chip="Police" tone="watch">Ask MTTD for an officer at Makola from 17:30 when the market closes.</Item>
            <Item chip="Residents" tone="good">AccraMove tells commuters to leave Circle before 17:00 or after 18:30.</Item>
          </div>
          <Note>Forecasts are a guide. Officers decide; every forecast and result is kept to check the model.</Note>
        </Card>
      </Grid>

      <HotspotMatrix rows={mr.data.job1_top10_congested_intersections} />
    </Page>
  );
}
