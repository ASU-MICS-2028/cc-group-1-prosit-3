import React from 'react';
import { Card, ColumnChart, Fig, Figs, Grid, H2, Note, Page, REPORT_SIGNAL_EFFICIENCY, SAMPLE_ABLATIONS, SAMPLE_ESTIMATION, Table, combineSources, useApi, type Ablations as AblationsData, type StateEstimation } from '@smartcity/design';

const fmt = (n: number): string => n.toLocaleString('en-GB');

/** Bernard's MapReduce and estimation results (AWS EMR), drawn in the design's style. */
export function Ablations(): React.ReactElement {
  const abl = useApi<AblationsData>('/api/v1/analytics/ablations', SAMPLE_ABLATIONS);
  const est = useApi<StateEstimation>('/api/v1/analytics/estimation', SAMPLE_ESTIMATION);
  const c = abl.data.combiner_ablation;
  const s = abl.data.skew_ablation;
  const naiveLoads = s.naive_zone_key_loads ?? [];
  const mixedLoads = s.composite_key_loads ?? [];
  const maxLoad = Math.max(1, ...naiveLoads, ...mixedLoads);
  const eff = est.data.adaptive_signal_efficiency ?? REPORT_SIGNAL_EFFICIENCY;
  const hasCounts = c.raw_records_shuffled != null && c.in_mapper_records_shuffled != null && c.raw_shuffle_kb != null && c.in_mapper_shuffle_kb != null;
  const scale = abl.data.scale_ablation ?? [];

  return (
    <Page
      title="How the data jobs perform"
      sub="Results from the MapReduce jobs that turn raw sensor readings into the figures on every dashboard."
      source={combineSources(abl.source, est.source)}
    >
      <Figs>
        <Fig label="Data moved between machines" value={`−${c.byte_reduction_pct.toFixed(1)}%`} sub={hasCounts ? `${fmt(c.raw_shuffle_kb ?? 0)} KB down to ${fmt(c.in_mapper_shuffle_kb ?? 0)} KB` : `${c.record_reduction_pct.toFixed(1)}% fewer records sent`} tone="good" />
        <Fig label="Busiest machine against average" value={`${s.composite_max_to_mean_ratio.toFixed(2)}×`} sub={`Was ${s.naive_max_to_mean_ratio.toFixed(2)}× before the key change`} />
        <Fig label="Traffic error after filtering" value={`−${est.data.traffic_rmse_improvement_pct.toFixed(1)}%`} sub="Kalman filter against raw camera counts" tone="good" />
        <Fig label="Waiting at lights" value={`−${eff.delay_reduction_pct.toFixed(0)}%`} sub={`${eff.fixed_avg_delay_sec} s down to ${eff.adaptive_avg_delay_sec} s in the test`} tone="good" />
      </Figs>

      <Grid>
        <Card>
          <H2>Combining before sending</H2>
          <p className="text-sm text-muted">Each machine adds up its own readings before sending them on, so far less data crosses the network. Results are identical: {c.exact_numerical_equivalence ? 'checked number for number' : 'not yet checked'}.</p>
          {hasCounts ? (
            <Table head={['', 'Records sent', 'Data sent', 'Map time']} widths={[34, 22, 22, 22]} minWidth={420}>
              <tr>
                <td className="font-medium">Without combining</td>
                <td>{fmt(c.raw_records_shuffled ?? 0)}</td>
                <td>{fmt(c.raw_shuffle_kb ?? 0)} KB</td>
                <td>{c.map_time_no_combiner_ms != null ? `${c.map_time_no_combiner_ms} ms` : 'Not reported'}</td>
              </tr>
              <tr>
                <td className="font-medium">Combining in the mapper</td>
                <td>{fmt(c.in_mapper_records_shuffled ?? 0)}</td>
                <td>{fmt(c.in_mapper_shuffle_kb ?? 0)} KB</td>
                <td>{c.map_time_in_mapper_ms != null ? `${c.map_time_in_mapper_ms} ms` : 'Not reported'}</td>
              </tr>
            </Table>
          ) : (
            <p className="text-sm">Records sent fell by <b className="font-semibold">{c.record_reduction_pct.toFixed(1)}%</b> and data sent by <b className="font-semibold">{c.byte_reduction_pct.toFixed(1)}%</b>. Record counts and timings are in the offline report.</p>
          )}
        </Card>
        <Card>
          <H2>Sharing work evenly</H2>
          <p className="text-sm text-muted">Records handled by each of the {s.num_reducers} reducers. Keying by zone alone overloads one machine; adding the hour spreads the work.</p>
          {naiveLoads.length && mixedLoads.length ? (
            <ColumnChart
              ariaLabel={`Zone keys: ${naiveLoads.join(', ')} records. Composite keys: ${mixedLoads.join(', ')}.`}
              values={[...naiveLoads, ...mixedLoads]}
              labels={[...naiveLoads.map((_, i) => `Zone ${i + 1}`), ...mixedLoads.map((_, i) => `Mixed ${i + 1}`)]}
              yMax={Math.ceil(maxLoad / 10000) * 10000}
              color={(_, i) => (i < naiveLoads.length ? '#7EAEFF' : '#0066FF')}
              height={200}
            />
          ) : (
            <p className="text-sm">The busiest reducer carried <b className="font-semibold">{s.naive_max_to_mean_ratio.toFixed(2)}×</b> the average with zone keys and <b className="font-semibold">{s.composite_max_to_mean_ratio.toFixed(2)}×</b> with zone and hour keys. Per-reducer loads are in the offline report.</p>
          )}
        </Card>
      </Grid>

      <section className="flex flex-col gap-3">
        <H2>As the data grows</H2>
        {scale.length ? (
          <Table head={['Rows', 'One machine', 'MapReduce', 'Rows a second, one machine', 'Rows a second, MapReduce']} widths={[16, 18, 18, 24, 24]} minWidth={700}>
            {scale.map((r) => (
              <tr key={r.rows}>
                <td className="font-medium">{fmt(r.rows)}</td>
                <td>{r.sequential_sec.toFixed(3)} s</td>
                <td>{r.parallel_mr_in_mapper_sec.toFixed(3)} s</td>
                <td>{fmt(r.seq_rows_per_sec)}</td>
                <td>{fmt(r.mr_rows_per_sec)}</td>
              </tr>
            ))}
          </Table>
        ) : (
          <p className="text-sm text-muted">The live API does not send the scale run yet; the timings are in the offline report.</p>
        )}
        <Note>At pilot size one machine is faster; MapReduce&apos;s fixed start-up cost pays off at city scale, where the job runs on AWS EMR.</Note>
      </section>
    </Page>
  );
}
