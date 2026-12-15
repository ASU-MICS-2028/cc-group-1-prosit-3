import React, { useState } from 'react';
import { Bar, BatchNote, Button, Card, Chip, Fig, Figs, Grid as Columns, H2, Item, LineChart, Note, Page, SAMPLE_ENERGY, Segmented, Swatch, Table, hourLabel, useApi, useBatch, useDecision, zoneName, type EnergyFeeder } from '@smartcity/design';

const HOURS = ['05:00', '08:00', '10:00', '12:00', '14:00', 'Now', '18:00', '19:30', '21:00'];
const FAIRNESS: Array<[string, number]> = [
  ['Dansoman', 6],
  ['Nima', 5],
  ['East Legon', 5],
  ['Osu', 4],
  ['Korle Bu Teaching Hospital', 0],
];

type View = 'feeders' | 'demand' | 'fairness' | 'unusual';
const VIEWS: ReadonlyArray<{ value: View; label: string }> = [
  { value: 'feeders', label: 'Feeders' },
  { value: 'demand', label: 'Demand today' },
  { value: 'fairness', label: 'Load and fairness' },
  { value: 'unusual', label: 'Unusual hours' },
];

/** MapReduce job 2: area and hour pairs where use swung far more than usual over the whole history. */
function UnusualHours(): React.ReactElement {
  const { data, source } = useBatch();
  const rows = data.job2_top_anomalies;
  return (
    <Card>
      <H2>Hours when use swings far more than usual</H2>
      <Note>
        The nightly data job reads every meter reading and groups them by area and hour of the day. {data.job2_flagged_anomaly_hours} of {data.job2_energy_profiles_count} area hours swing much more than the rest, which often means a fault or an illegal connection.
      </Note>
      {rows.length === 0 ? (
        <p className="text-sm">No area hour stands out in the last run.</p>
      ) : (
        <Table head={['Area', 'Hour', 'Average use', 'Swing', 'Voltage', 'Readings']} widths={[24, 12, 16, 16, 16, 16]} minWidth={640}>
          {rows.map((r) => (
            <tr key={`${r.neighbourhood_id}-${r.hour}`}>
              <td className="font-medium">{zoneName(r.neighbourhood_id)}</td>
              <td>{hourLabel(r.hour)}</td>
              <td>{r.mean_kwh.toFixed(1)} kWh</td>
              <td>± {Math.sqrt(r.variance_kwh).toFixed(1)} kWh</td>
              <td className={r.mean_voltage_v < 212 ? 'font-medium text-act' : ''}>{r.mean_voltage_v.toFixed(0)} V</td>
              <td>{r.readings.toLocaleString('en-GB')}</td>
            </tr>
          ))}
        </Table>
      )}
      <BatchNote data={data} source={source} />
    </Card>
  );
}

const SHARE_COLORS = ['#0066FF', '#13703A', '#C77700', '#B0122A', '#686D76', '#25253D', '#9DB9F0'];

/** Thin-ring share of the estimated load carried by each feeder, with the total in the middle. */
function LoadShare({ feeders }: { feeders: EnergyFeeder[] }): React.ReactElement {
  const total = feeders.reduce((s, f) => s + f.estimatedKw, 0);
  const r = 52;
  const circ = 2 * Math.PI * r;
  let offset = 0;
  return (
    <Card>
      <H2>Who carries the load</H2>
      <div className="flex flex-wrap items-center gap-5">
        <svg viewBox="0 0 140 140" width="140" height="140" role="img" aria-label={`Estimated load ${total.toFixed(1)} kilowatts across ${feeders.length} feeders`}>
          <circle cx="70" cy="70" r={r} fill="none" stroke="#F4F4F4" strokeWidth="14" />
          {feeders.map((f, i) => {
            const len = total > 0 ? (f.estimatedKw / total) * circ : 0;
            const seg = (
              <circle key={f.feederId} cx="70" cy="70" r={r} fill="none" stroke={SHARE_COLORS[i % SHARE_COLORS.length]} strokeWidth="14"
                strokeDasharray={`${Math.max(0, len - 2)} ${circ}`} strokeDashoffset={-offset} transform="rotate(-90 70 70)" />
            );
            offset += len;
            return seg;
          })}
          <text x="70" y="68" textAnchor="middle" fontSize="20" fontWeight="600" fill="#1E1E2D">{total.toFixed(1)}</text>
          <text x="70" y="86" textAnchor="middle" fontSize="11" fill="#686D76">kW now</text>
        </svg>
        <ul className="flex min-w-[180px] flex-1 flex-col gap-1.5 text-[13px]">
          {feeders.map((f, i) => (
            <li key={f.feederId} className="flex items-center justify-between gap-3">
              <Swatch color={SHARE_COLORS[i % SHARE_COLORS.length]} label={zoneName(f.zoneId)} />
              <span className="font-medium">{total > 0 ? Math.round((f.estimatedKw / total) * 100) : 0}%</span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

export function Grid(): React.ReactElement {
  const { data, source } = useApi<EnergyFeeder[]>('/api/v1/energy/state', SAMPLE_ENERGY);
  const [view, setView] = useState<View>('feeders');
  // Approval is kept in the audit log with who gave it, one per day's evening plan.
  const day = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Accra' });
  const plan = useDecision('grid', `Evening peak plan for ${day}`);
  const approved = plan.last?.decision === 'approve';
  const measured = data.reduce((s, f) => s + f.measuredKw, 0);
  const estimated = data.reduce((s, f) => s + f.estimatedKw, 0);
  const lossPct = estimated > 0 ? ((estimated - measured) / estimated) * 100 : 0;
  const low = data.filter((f) => f.estimatedVoltageV < 212);
  const flagged = data.filter((f) => f.lossOrFaultDetected);

  return (
    <Page title="Power grid" sub="With ECG, the AI estimates each feeder's real load from voltage and meters, moves load between feeders and plans fair rotations when supply is short." source={source}>
      <Figs>
        <Fig label="Estimated load, pilot feeders" value={`${estimated.toFixed(1)} kW`} sub={`Meters record ${measured.toFixed(1)} kW`} />
        <Fig label="Not recorded by meters" value={`${lossPct.toFixed(1)}%`} sub="Technical loss or illegal connections" tone={lossPct > 15 ? 'act' : 'watch'} />
        <Fig label="Feeders flagged" value={`${flagged.length}`} sub={flagged.map((f) => zoneName(f.zoneId)).join(', ') || 'None'} to="/power/alarms" />
        <Fig label="Voltage below 212 V" value={`${low.length}`} sub={low.map((f) => zoneName(f.zoneId)).join(', ') || 'All within 205 to 235 V'} />
      </Figs>

      <Card>
        <H2>Plan for the evening peak</H2>
        <div>
          <Item chip="1">Move 9 MW from the Makola feeder to Adabraka B at 18:30. Nobody loses power.</Item>
          <Item chip="2">Ask 40 large buildings on the demand scheme to cut air conditioning by a quarter from 19:00 to 20:00.</Item>
          <Item chip="3" tone="watch">If still short: a 2-hour rotation for Dansoman, using the fairness rule. Residents get an SMS 2 hours before.</Item>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button onClick={() => void plan.decide('approve', 'Approved steps 1 and 2 of the evening peak plan')} disabled={approved || plan.busy}>
            {approved ? 'Steps 1 and 2 approved' : 'Approve steps 1 and 2'}
          </Button>
        </div>
        {plan.last && approved ? (
          <p role="status" className="text-[13px] text-good">
            Approved by {plan.last.by} at {new Date(plan.last.atUtc).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Accra' })}. Kept in the audit log. ECG is not connected, so tell their control room by phone.
          </p>
        ) : null}
        {plan.error ? <p className="text-[13px] text-act">{plan.error}</p> : null}
      </Card>

      <section className="flex flex-col gap-3">
        <Segmented label="Show" options={VIEWS} value={view} onChange={setView} />
        {view === 'feeders' ? (
          <Table head={['Feeder', 'Metered', 'Estimated', 'Voltage', 'Gap against normal', 'State']} widths={[20, 14, 14, 14, 20, 18]} minWidth={760}>
            {[...data]
              .sort((a, b) => b.normalizedResidual - a.normalizedResidual)
              .map((f) => (
                <tr key={f.feederId}>
                  <td className="font-medium">{zoneName(f.zoneId)}</td>
                  <td>{f.measuredKw.toFixed(1)} kW</td>
                  <td>{f.estimatedKw.toFixed(1)} kW</td>
                  <td className={f.estimatedVoltageV < 212 ? 'font-medium text-act' : ''}>{f.estimatedVoltageV.toFixed(1)} V</td>
                  <td>{f.normalizedResidual.toFixed(1)} × normal</td>
                  <td>{f.lossOrFaultDetected ? <Chip tone="act">Loss flagged</Chip> : <Chip tone="good">Normal</Chip>}</td>
                </tr>
              ))}
          </Table>
        ) : view === 'demand' ? (
          <figure className="flex flex-col gap-3 rounded-card border border-line p-5">
            <figcaption className="flex flex-wrap justify-between gap-2">
              <span className="text-base font-medium">Accra demand against supply, today</span>
              <span className="flex flex-wrap gap-4">
                <Swatch color="#0066FF" label="Demand" />
                <Swatch color="#686D76" dashed label="Supply" />
                <Swatch color="#9DB9F0" label="Forecast" />
              </span>
            </figcaption>
            <LineChart
              ariaLabel="Demand rises from 300 MW at dawn to 412 MW now and is forecast to reach 448 MW at 19:30, above supply of 430 MW"
              xLabels={HOURS}
              yMin={280}
              yMax={480}
              unit=" MW"
              series={[
                { label: 'Supply', values: HOURS.map(() => 430), color: '#686D76', dashed: true },
                { label: 'Demand', values: [300, 330, 370, 390, 400, 412, null, null, null], color: '#0066FF' },
                { label: 'Forecast', values: [null, null, null, null, null, 412, 440, 448, 410], color: '#9DB9F0' },
              ]}
              marker={{ series: 1, index: 5 }}
            />
            <Note>City-wide demand is illustrative; the Feeders tab is live from the estimator.</Note>
          </figure>
        ) : view === 'unusual' ? (
          <UnusualHours />
        ) : (
          <Columns>
            <LoadShare feeders={data} />
            <Card>
              <H2>Hours without power this month</H2>
              <Note>The fairness rule keeps every area within 2 hours of the others.</Note>
              <div className="flex flex-col gap-2.5 text-sm">
                {FAIRNESS.map(([name, h]) => (
                  <div key={name} className="flex flex-col gap-1">
                    <div className="flex justify-between">
                      <span>{name}</span>
                      <span>{h === 0 ? '0 h, protected' : `${h} h`}</span>
                    </div>
                    <Bar pct={h * 10} label={`${name}, ${h} hours`} />
                  </div>
                ))}
              </div>
            </Card>
          </Columns>
        )}
      </section>
      <Note>ECG keeps control of the grid; the city only proposes.</Note>
    </Page>
  );
}
