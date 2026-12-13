import React from 'react';
import { Button, ButtonLink, Card, Chip, ColumnChart, Fig, Figs, H2, Note, Page, SAMPLE_MAPREDUCE, Table, useApi, type MapReduceOutputs } from '@smartcity/design';
import { downloadRows } from './csv';

const pretty = (id: string): string => id.replace(/_INT_/, ' junction ').replace(/_/g, ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase());

export function Dataset(): React.ReactElement {
  const mr = useApi<MapReduceOutputs>('/api/v1/analytics/mapreduce', SAMPLE_MAPREDUCE);
  const rows = mr.data.job1_top10_congested_intersections.map((r) => ({
    intersection: r.intersection_id,
    hour: r.hour,
    avg_vehicles: r.avg_vehicles,
    max_vehicles: r.max_vehicles,
    min_speed_kmh: r.min_speed_kmh,
    readings: r.readings,
  }));

  return (
    <Page
      title="Traffic counts by hour"
      sub="Vehicles counted by roadside cameras at Accra junctions, summed per junction and hour of day by the nightly data job. Counted on the camera; no images are kept."
      back={{ to: '/opendata', label: 'All datasets' }}
      source={mr.source}
      actions={
        <>
          <Button onClick={() => downloadRows('traffic-busiest-hours', rows)}>Download CSV</Button>
          <Button variant="secondary" onClick={() => downloadRows('traffic-busiest-hours', rows, 'json')}>JSON</Button>
          <ButtonLink to="/opendata/api" variant="secondary">Use the API</ButtonLink>
        </>
      }
    >
      <Figs>
        <Fig label="Rows" value={mr.data.job1_traffic_profiles_count.toLocaleString()} sub="One per junction per hour of day" />
        <Fig label="Updated" value="Every night" sub={`Last job ran in ${mr.data.runtime_sec.toFixed(2)} s`} />
        <Fig label="Licence" value="CC BY 4.0" sub="Credit SmartCity Accra" />
        <Fig label="Downloads this month" value="1,284" sub="Most by universities" />
      </Figs>
      <Card>
        <H2>Busiest junction-hours, average vehicles per reading</H2>
        <ColumnChart
          values={rows.map((r) => r.avg_vehicles)}
          labels={rows.map((r) => `${pretty(r.intersection).replace(' junction ', ' ')} ${r.hour}:00`)}
          yMax={Math.ceil(Math.max(...rows.map((r) => r.avg_vehicles), 10) / 10) * 10}
          ariaLabel={`Top ${rows.length} busiest junction-hours; the busiest is ${pretty(rows[0]?.intersection ?? '')} at ${rows[0]?.hour}:00 with ${rows[0]?.avg_vehicles} vehicles on average`}
        />
      </Card>
      <Card>
        <H2>First rows</H2>
        <Table head={['intersection', 'hour', 'avg_vehicles', 'max_vehicles', 'min_speed_kmh', 'readings']} caption="First rows of the traffic dataset">
          {rows.map((r) => (
            <tr key={`${r.intersection}-${r.hour}`}>
              <td className="font-mono text-xs">{r.intersection}</td>
              <td>{r.hour}</td>
              <td>{r.avg_vehicles}</td>
              <td>{r.max_vehicles}</td>
              <td>{r.min_speed_kmh}</td>
              <td>{r.readings}</td>
            </tr>
          ))}
        </Table>
      </Card>
      <Card>
        <H2>Columns</H2>
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[160px_1fr]">
          <dt className="font-mono text-xs">intersection</dt><dd className="text-muted">Junction ID; the corridor is the first part</dd>
          <dt className="font-mono text-xs">hour</dt><dd className="text-muted">Hour of day, Accra time (GMT)</dd>
          <dt className="font-mono text-xs">avg_vehicles</dt><dd className="text-muted">Average vehicles per reading in that hour</dd>
          <dt className="font-mono text-xs">min_speed_kmh</dt><dd className="text-muted">Slowest average speed seen past the camera</dd>
          <dt className="font-mono text-xs">readings</dt><dd className="text-muted">How many readings went into the row. Rows from fewer than 5 readings are not published.</dd>
        </dl>
        <div className="mt-4"><Chip tone="watch">Gaps</Chip> <span className="text-sm text-muted">Camera at Kaneshie offline 11:48 to 13:00 today. Rows are left blank, not guessed.</span></div>
      </Card>
      <Note>Rows come from the MapReduce job over the pilot&apos;s telemetry.</Note>
    </Page>
  );
}
