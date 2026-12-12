import React from 'react';
import { Link } from 'react-router-dom';
import { Bar, ButtonLink, Chip, CitizenPage, LoadingBlock, Note, SAMPLE_ENERGY, useApi, zoneName, type EnergyFeeder, type Tone } from '@smartcity/design';

const ZONE = 'EAST_LEGON';
const NOMINAL = 230;

export function feederState(f: EnergyFeeder): { label: string; tone: Tone; say: string } {
  if (f.lossOrFaultDetected) return { label: 'Fault found', tone: 'act', say: 'The grid found a fault or power loss on this line. ECG has been told.' };
  if (f.estimatedVoltageV < 212) return { label: 'Low voltage', tone: 'watch', say: 'Voltage is low. Unplug fridges and TVs if lights dim.' };
  return { label: 'Normal', tone: 'good', say: 'Power is steady on your line.' };
}

export function Status(): React.ReactElement {
  const energy = useApi<EnergyFeeder[]>('/api/v1/energy/state', SAMPLE_ENERGY);
  const mine = energy.data.find((f) => f.zoneId === ZONE) ?? energy.data[0];
  const others = energy.data.filter((f) => f !== mine);

  return (
    <CitizenPage title="MyFeeder" back={{ to: '/citizen/services', label: 'Back to services' }} source={energy.source}>
      {energy.source === 'loading' || !mine ? (
        <LoadingBlock />
      ) : (
        (() => {
          const s = feederState(mine);
          const pct = Math.max(0, Math.min(100, ((mine.estimatedVoltageV - 190) / (250 - 190)) * 100));
          return (
            <section className="relative overflow-hidden rounded-card bg-hero p-5 text-white">
              <span aria-hidden="true" className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-[rgba(0,102,255,0.3)]" />
              <p className="relative text-[13px] text-hero-muted">My power line · {mine.feederId}, {zoneName(mine.zoneId)}</p>
              <p className="relative mt-2 flex items-baseline gap-2">
                <span className="text-[44px] font-semibold leading-none">{Math.round(mine.estimatedVoltageV)}</span>
                <span className="text-[15px] text-hero-text">volts</span>
                <span className="ml-auto"><Chip tone={s.tone}>{s.label}</Chip></span>
              </p>
              <div className="relative mt-3">
                <Bar pct={pct} color={s.tone === 'good' ? '#3D85FF' : s.tone === 'watch' ? '#C77700' : '#B0122A'} label="Voltage from 190 to 250 volts" />
              </div>
              <p className="relative mt-1 flex justify-between text-[11px] text-hero-muted"><span>190 V</span><span>Normal {NOMINAL} V</span><span>250 V</span></p>
              <p className="relative mt-3 text-[13px] text-hero-text">{s.say}</p>
            </section>
          );
        })()
      )}
      <div className="flex flex-col gap-1 rounded-[20px] bg-brand-tint p-4 text-brand-dark">
        <span className="text-[15px] font-medium">Planned work Saturday, 9 am to 1 pm</span>
        <span className="text-[13px]">ECG is replacing a transformer on Lagos Avenue. Charge phones on Friday night.</span>
      </div>
      <ButtonLink to="/myfeeder/report" className="h-12">My power is off</ButtonLink>
      <h2 className="text-[15px] font-medium">Other areas</h2>
      <ul className="flex flex-col gap-2.5">
        {others.map((f) => {
          const s = feederState(f);
          return (
            <li key={f.feederId} className="flex items-center justify-between rounded-[18px] bg-raised p-3.5">
              <span className="flex flex-col">
                <span className="text-[15px] font-medium">{zoneName(f.zoneId)}</span>
                <span className="text-xs text-muted">{Math.round(f.estimatedVoltageV)} V · {f.feederId}</span>
              </span>
              <Chip tone={s.tone}>{s.label}</Chip>
            </li>
          );
        })}
      </ul>
      <Link to="/myfeeder/alerts" className="text-center text-sm font-medium text-brand">See all power advisories</Link>
      <Note>Voltage is estimated from meters across the grid every 15 minutes.</Note>
    </CitizenPage>
  );
}
