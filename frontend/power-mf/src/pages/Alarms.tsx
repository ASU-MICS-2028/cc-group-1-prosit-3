import React, { useState } from 'react';
import {
  AlertActions,
  AlertChip,
  AlertHistory,
  Card,
  Chip,
  EmptyBlock,
  H2,
  Hero,
  HeroText,
  LineChart,
  Note,
  Page,
  SAMPLE_ENERGY,
  Swatch,
  alertAge,
  useAlertDetail,
  useApi,
  useCityAlerts,
  zoneName,
  ReportsQueue,
  type CityAlert,
  type EnergyFeeder,
} from '@smartcity/design';

const HOURS = ['00:00', '04:00', '08:00', '10:00', '12:00', '14:00', '16:00', 'Now'];
/** Daily load shape, scaled to each feeder's current readings (the API serves the latest value only). */
const SHAPE = [0.55, 0.5, 0.82, 0.9, 0.96, 1, 0.98, 1];

export function Alarms(): React.ReactElement {
  const { data, source } = useApi<EnergyFeeder[]>('/api/v1/energy/state', SAMPLE_ENERGY);
  const flagged = [...data].filter((f) => f.lossOrFaultDetected || f.estimatedVoltageV < 212).sort((a, b) => b.normalizedResidual - a.normalizedResidual);
  // The API keeps one alert per flagged feeder, with who has it and every step taken.
  const alerts = useCityAlerts('open').alerts.filter((a) => a.kind === 'energy');
  const alertFor = (f: EnergyFeeder): CityAlert | undefined => alerts.find((a) => a.id === `energy-${f.feederId}`);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const sel = flagged.find((f) => f.feederId === selectedId) ?? flagged[0];

  return (
    <Page title="Power alarms" sub="Feeders where the estimated load and the meters disagree, or voltage is low. Worst first." back={{ to: '/power', label: 'Power grid' }} source={source}>
      {flagged.length === 0 || !sel ? (
        <Card>
          <EmptyBlock title="No power alarms" sub="Every feeder's meters agree with the estimate." />
        </Card>
      ) : (
        <div className="flex flex-wrap items-start gap-5">
          <ul className="flex min-w-0 flex-[1_1_260px] flex-col gap-2" aria-label="Alarms">
            {flagged.map((f) => {
              const on = f.feederId === sel.feederId;
              const a = alertFor(f);
              return (
                <li key={f.feederId}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(f.feederId)}
                    aria-pressed={on}
                    className={`flex w-full flex-col gap-1.5 rounded-[20px] border p-4 text-left ${on ? 'border-brand bg-brand-tint' : 'border-line hover:bg-raised'}`}
                  >
                    <span className="flex items-center gap-2">
                      {a ? <AlertChip alert={a} /> : <Chip tone={f.lossOrFaultDetected ? 'act' : 'watch'}>{f.lossOrFaultDetected ? 'Act now' : 'Watch'}</Chip>}
                    </span>
                    <span className="text-[15px] font-medium">{f.lossOrFaultDetected ? 'Suspected unmetered load' : 'Voltage low on feeder'}</span>
                    <span className="text-xs text-muted">
                      Energy · {zoneName(f.zoneId)}
                      {a ? ` · ${a.assignedTo ? `with ${a.mine ? 'you' : a.assignedTo}` : 'not picked up'}` : ''}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-5">
            <AlarmDetail key={sel.feederId} feeder={sel} alert={alertFor(sel)} />
          </div>
        </div>
      )}
      <ReportsQueue domain="energy" title="Outage reports from residents" />
    </Page>
  );
}

function AlarmDetail({ feeder: f, alert }: { feeder: EnergyFeeder; alert: CityAlert | undefined }): React.ReactElement {
  const gap = f.estimatedKw - f.measuredKw;
  const lostPerDay = Math.round(gap * 6 * 3); // 6 h at about GH₵ 3 per kWh, as in the design
  const yMax = Math.ceil((f.estimatedKw * 1.2) / 5) * 5;
  const status = !alert ? 'Not on the alert list yet' : alert.assignedTo ? `With ${alert.mine ? 'you' : alert.assignedTo}` : 'Nobody has picked it up yet';

  return (
    <>
      <Hero eyebrow={`Energy · ${zoneName(f.zoneId)} feeder${alert ? ` · raised ${alertAge(alert.firstSeenUtc)}` : ''}`} title={f.lossOrFaultDetected ? 'Suspected unmetered load' : 'Voltage low on feeder'}>
        <HeroText>
          {f.lossOrFaultDetected ? 'Act now' : 'Watch'} · {status}
        </HeroText>
        <HeroText>
          Estimated load is {gap.toFixed(1)} kW {gap >= 0 ? 'above' : 'below'} metered load, {f.normalizedResidual.toFixed(1)} times the normal gap
          {f.lossOrFaultDetected ? ', which points to an unmetered connection.' : '.'}
        </HeroText>
        <div className="mt-2 flex flex-wrap gap-6 text-[13px] text-hero-text">
          <span>
            <span className="block text-[22px] font-semibold text-white">{f.measuredKw.toFixed(1)} kW</span>Metered
          </span>
          <span>
            <span className="block text-[22px] font-semibold text-white">{f.estimatedKw.toFixed(1)} kW</span>Estimated
          </span>
          <span>
            <span className="block text-[22px] font-semibold text-white">{f.estimatedVoltageV.toFixed(1)} V</span>Voltage
          </span>
          <span>
            <span className="block text-[22px] font-semibold text-white">GH₵ {lostPerDay}</span>Lost a day
          </span>
        </div>
      </Hero>

      <figure className="flex flex-col gap-3 rounded-card border border-line p-5">
        <figcaption className="flex flex-wrap justify-between gap-2">
          <span className="text-base font-medium">Load over the last 24 hours</span>
          <span className="flex gap-4">
            <Swatch color="#0066FF" label="Estimated" />
            <Swatch color="#686D76" dashed label="Metered" />
          </span>
        </figcaption>
        <LineChart
          ariaLabel={`Estimated load reaches ${f.estimatedKw.toFixed(1)} kW while metered load stays near ${f.measuredKw.toFixed(1)} kW`}
          xLabels={HOURS}
          yMax={yMax}
          unit=" kW"
          height={200}
          series={[
            { label: 'Metered', values: SHAPE.map((s) => +(f.measuredKw * (0.85 + s * 0.15)).toFixed(1)), color: '#686D76', dashed: true },
            { label: 'Estimated', values: SHAPE.map((s, i) => +(i < 2 ? f.measuredKw * (0.85 + s * 0.15) : f.estimatedKw * s).toFixed(1)), color: '#0066FF' },
          ]}
          marker={{ series: 1, index: SHAPE.length - 1 }}
        />
        <Note>Shape is illustrative; the latest readings come from the WLS estimator.</Note>
      </figure>

      <div className="grid items-start gap-5" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(300px, 100%), 1fr))' }}>
        <Card>
          <H2>Why this was flagged</H2>
          <dl className="flex flex-col text-sm">
            <div className="flex gap-3 border-b border-line py-2.5"><dt className="w-24 shrink-0 text-muted">Model</dt><dd>Energy estimator 2.1 (weighted least squares)</dd></div>
            <div className="flex gap-3 border-b border-line py-2.5"><dt className="w-24 shrink-0 text-muted">Based on</dt><dd>Voltage drop to {f.estimatedVoltageV.toFixed(1)} V, 6 hours of readings</dd></div>
            <div className="flex gap-3 py-2.5"><dt className="w-24 shrink-0 text-muted">How sure</dt><dd>{f.normalizedResidual >= 4 ? 'High' : 'Medium'}: gap is {f.normalizedResidual.toFixed(1)} times normal</dd></div>
          </dl>
        </Card>
        <Card>
          <H2>What to do</H2>
          {alert ? <AlarmActions id={alert.id} /> : <p className="text-sm text-muted">The alert for this feeder is still being raised. Its buttons show here in a few seconds.</p>}
        </Card>
      </div>
    </>
  );
}

/** Send, work order, assign and dismiss go to the city API, which keeps each step and writes it to the audit log. */
function AlarmActions({ id }: { id: string }): React.ReactElement {
  const { detail, set } = useAlertDetail(id);
  if (!detail) {
    return <p className="text-sm text-muted">Loading…</p>;
  }
  return (
    <div className="flex flex-col gap-5">
      <AlertActions detail={detail} onChange={set} />
      <div className="flex flex-col gap-1">
        <span className="text-sm font-medium">What happened</span>
        <AlertHistory history={detail.history} />
      </div>
    </div>
  );
}
