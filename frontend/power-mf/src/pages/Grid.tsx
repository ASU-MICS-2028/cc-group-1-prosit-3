import React, { useState } from 'react';
import { Bar, Button, Card, Chip, Fig, Figs, Grid as Columns, H2, Item, LineChart, Note, Page, SAMPLE_ENERGY, Swatch, Table, useApi, zoneName, type EnergyFeeder } from '@smartcity/design';

const HOURS = ['05:00', '08:00', '10:00', '12:00', '14:00', 'Now', '18:00', '19:30', '21:00'];
const FAIRNESS: Array<[string, number]> = [
  ['Dansoman', 6],
  ['Nima', 5],
  ['East Legon', 5],
  ['Osu', 4],
  ['Korle Bu Teaching Hospital', 0],
];

export function Grid(): React.ReactElement {
  const { data, source } = useApi<EnergyFeeder[]>('/api/v1/energy/state', SAMPLE_ENERGY);
  const [approved, setApproved] = useState(false);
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
        <Note>City-wide demand is illustrative; the feeder table below is live from the estimator.</Note>
      </figure>

      <section className="flex flex-col gap-3">
        <H2>Feeders</H2>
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
      </section>

      <Columns>
        <Card>
          <H2>Plan for the evening peak</H2>
          <div>
            <Item chip="1">Move 9 MW from the Makola feeder to Adabraka B at 18:30. Nobody loses power.</Item>
            <Item chip="2">Ask 40 large buildings on the demand scheme to cut air conditioning by a quarter from 19:00 to 20:00.</Item>
            <Item chip="3" tone="watch">If still short: a 2-hour rotation for Dansoman, using the fairness rule. Residents get an SMS 2 hours before.</Item>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Button onClick={() => setApproved(true)} disabled={approved}>
              {approved ? 'Steps 1 and 2 approved' : 'Approve steps 1 and 2'}
            </Button>
            <Button variant="secondary">Send to ECG control room</Button>
          </div>
        </Card>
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
      <Note>ECG keeps control of the grid; the city only proposes.</Note>
    </Page>
  );
}
