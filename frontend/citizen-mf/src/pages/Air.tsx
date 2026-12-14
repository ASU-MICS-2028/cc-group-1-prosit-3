import React from 'react';
import { CitizenPage, ColumnChart, Note, SAMPLE_AIR_FORECAST, useApi, useArea, type AirForecast } from '@smartcity/design';

const aqiColor = (v: number): string => (v > 100 ? '#B0122A' : v > 70 ? '#C77700' : '#13703A');
const toneFor = (v: string): string => (v === 'High' || v === 'Loud' ? 'text-act' : v === 'Watch' ? 'text-watch' : v === 'Low' || v === 'Normal' ? 'text-good' : '');

const SOURCE_NOTE: Record<string, string> = {
  'open-meteo': 'Readings from the Open-Meteo air-quality model (CAMS), refreshed every 30 minutes.',
  sensor: 'Readings from AMA air-quality sensors.',
  seed: 'Stored readings. Live readings appear once the air-quality feed answers.',
};

export function Air(): React.ReactElement {
  const area = useArea();
  const air = useApi<AirForecast>(`/api/v1/air/forecast?station=${area}`, SAMPLE_AIR_FORECAST);
  const { station, hours, bestTimeToGoOut, conditions } = air.data;
  const values = hours.map((h) => h.aqi);
  const first = values[0] ?? station.aqi;
  const last = values[values.length - 1] ?? station.aqi;
  const sensors = station.source === 'sensor' ? `from ${station.sensorCount} sensor${station.sensorCount === 1 ? '' : 's'} near you` : 'for your area';
  return (
    <CitizenPage title="Air and weather" back={{ to: '/citizen', label: 'Back to home' }} source={air.source}>
      <section className="relative overflow-hidden rounded-card bg-hero p-5 text-white">
        <span aria-hidden="true" className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-[rgba(199,119,0,0.35)]" />
        <p className="relative text-[13px] text-hero-muted">{station.name}, now</p>
        <p className="relative mt-2 flex items-baseline gap-3">
          <span className="text-[44px] font-semibold leading-none">{station.aqi}</span>
          <span className="text-lg font-medium">{station.level}</span>
        </p>
        <p className="relative mt-2 text-[13px] text-hero-text">{station.advice}</p>
        <p className="relative mt-3 text-xs text-hero-muted">Air quality index {sensors} · PM2.5 {station.pm25} µg/m³</p>
      </section>
      <h2 className="text-[15px] font-medium">Next 12 hours</h2>
      <ColumnChart
        width={400}
        height={180}
        values={values}
        labels={hours.map((h) => h.label)}
        yMax={Math.max(120, ...values)}
        color={aqiColor}
        ariaLabel={`Air quality index for the next 12 hours, from ${first} at ${hours[0]?.label ?? 'now'} to ${last} at ${hours[hours.length - 1]?.label ?? 'later'}`}
      />
      <div className="rounded-[20px] bg-brand-tint p-4 text-[15px] font-medium text-brand-dark">Best time to go out: {bestTimeToGoOut.charAt(0).toLowerCase() + bestTimeToGoOut.slice(1)}</div>
      <dl className="grid grid-cols-2 gap-2.5">
        {[
          ['Temperature', `${Math.round(conditions.temperatureC)}°C`, ''],
          ['Rain', conditions.rainOutlook, ''],
          ['Flood risk', conditions.floodRisk, toneFor(conditions.floodRisk)],
          ['Noise', conditions.noise, toneFor(conditions.noise)],
        ].map(([k, v, c]) => (
          <div key={k} className="flex flex-col rounded-[18px] bg-raised p-3.5">
            <dt className="text-xs text-muted">{k}</dt>
            <dd className={`text-lg font-semibold ${c}`}>{v}</dd>
          </div>
        ))}
      </dl>
      <label className="flex items-center justify-between rounded-[18px] border border-line p-4 text-[15px] font-medium">
        SMS me when dust is high
        <input type="checkbox" defaultChecked className="h-6 w-6 shrink-0 accent-brand" />
      </label>
      <Note>{air.source === 'sample' ? 'Sample data. The city API could not be reached.' : SOURCE_NOTE[station.source] ?? SOURCE_NOTE.seed}</Note>
    </CitizenPage>
  );
}
