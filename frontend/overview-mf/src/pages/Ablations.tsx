import React from 'react';
import { Card, ColumnChart, Fig, Figs, Grid, H2, Note, Page, SAMPLE_ABLATIONS, SAMPLE_ESTIMATION, Table, combineSources, useApi, type Ablations as AblationsData, type StateEstimation } from '@smartcity/design';

const fmt = (n: number): string => n.toLocaleString('en-GB');

/** Bernard's MapReduce and estimation results (AWS EMR), drawn in the design's style. */
export function Ablations(): React.ReactElement {
  const abl = useApi<AblationsData>('/api/v1/analytics/ablations', SAMPLE_ABLATIONS);
  const est = useApi<StateEstimation>('/api/v1/analytics/estimation', SAMPLE_ESTIMATION);
  const c = abl.data.combiner_ablation;
  const s = abl.data.skew_ablation;
  const maxLoad = Math.max(...s.naive_zone_key_loads, ...s.composite_key_loads);

  return (
    <Page
      title="How the data jobs perform"
      sub="Results from the MapReduce jobs that turn raw sensor readings into the figures on every dashboard."
      source={combineSources(abl.source, est.source)}
    >
      <Figs>
        <Fig label="Data moved between machines" value={`−${c.byte_reduction_pct.toFixed(1)}%`} sub={`${fmt(c.raw_shuffle_kb)} KB down to ${fmt(c.in_mapper_shuffle_kb)} KB`} tone="good" />
        <Fig label="Busiest machine against average" value={`${s.composite_max_to_mean_ratio.toFixed(2)}×`} sub={`Was ${s.naive_max_to_mean_ratio.toFixed(2)}× before the key change`} />
        <Fig label="Traffic error after filtering" value={`−${est.data.traffic_rmse_improvement_pct.toFixed(1)}%`} sub="Kalman filter against raw camera counts" tone="good" />
        <Fig label="Waiting at lights" value={`−${est.data.adaptive_signal_efficiency.delay_reduction_pct.toFixed(0)}%`} sub={`${est.data.adaptive_signal_efficiency.fixed_avg_delay_sec} s down to ${est.data.adaptive_signal_efficiency.adaptive_avg_delay_sec} s`} tone="good" />
      </Figs>

      <Grid>
        <Card>
          <H2>Combining before sending</H2>
          <p className="text-sm text-muted">Each machine adds up its own readings before sending them on, so far less data crosses the network. Results are identical: {c.exact_numerical_equivalence ? 'checked number for number' : 'not yet checked'}.</p>
          <Table head={['', 'Records sent', 'Data sent', 'Map time']} widths={[34, 22, 22, 22]} minWidth={420}>
            <tr>
              <td className="font-medium">Without combining</td>
              <td>{fmt(c.raw_records_shuffled)}</td>
              <td>{fmt(c.raw_shuffle_kb)} KB</td>
              <td>{c.map_time_no_combiner_ms} ms</td>
            </tr>
            <tr>
              <td className="font-medium">Combining in the mapper</td>
              <td>{fmt(c.in_mapper_records_shuffled)}</td>
              <td>{fmt(c.in_mapper_shuffle_kb)} KB</td>
              <td>{c.map_time_in_mapper_ms} ms</td>
            </tr>
          </Table>
        </Card>
        <Card>
          <H2>Sharing work evenly</H2>
          <p className="text-sm text-muted">Records handled by each of the {s.num_reducers} reducers. Keying by zone alone overloads one machine; adding the hour spreads the work.</p>
          <ColumnChart
            ariaLabel={`Zone keys: ${s.naive_zone_key_loads.join(', ')} records. Composite keys: ${s.composite_key_loads.join(', ')}.`}
            values={[...s.naive_zone_key_loads, ...s.composite_key_loads]}
            labels={[...s.naive_zone_key_loads.map((_, i) => `Zone ${i + 1}`), ...s.composite_key_loads.map((_, i) => `Mixed ${i + 1}`)]}
            yMax={Math.ceil(maxLoad / 10000) * 10000}
            color={(_, i) => (i < s.naive_zone_key_loads.length ? '#9DB9F0' : '#0066FF')}
            height={200}
          />
        </Card>
      </Grid>

      <section className="flex flex-col gap-3">
        <H2>As the data grows</H2>
        <Table head={['Rows', 'One machine', 'MapReduce', 'Rows a second, one machine', 'Rows a second, MapReduce']} widths={[16, 18, 18, 24, 24]} minWidth={700}>
          {abl.data.scale_ablation.map((r) => (
            <tr key={r.rows}>
              <td className="font-medium">{fmt(r.rows)}</td>
              <td>{r.sequential_sec.toFixed(3)} s</td>
              <td>{r.parallel_mr_in_mapper_sec.toFixed(3)} s</td>
              <td>{fmt(r.seq_rows_per_sec)}</td>
              <td>{fmt(r.mr_rows_per_sec)}</td>
            </tr>
          ))}
        </Table>
        <Note>At pilot size one machine is faster; MapReduce&apos;s fixed start-up cost pays off at city scale, where the job runs on AWS EMR.</Note>
      </section>
    </Page>
  );
}
