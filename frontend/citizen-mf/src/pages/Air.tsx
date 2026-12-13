import React from 'react';
import { CitizenPage, ColumnChart, Note } from '@smartcity/design';

const HOURS = ['12 pm', '3 pm', '6 pm', '9 pm', '12 am'];
const AQI = [86, 92, 78, 58, 44];
const aqiColor = (v: number): string => (v > 100 ? '#B0122A' : v > 70 ? '#C77700' : '#13703A');

export function Air(): React.ReactElement {
  return (
    <CitizenPage title="Air and weather" back={{ to: '/citizen', label: 'Back to home' }}>
      <section className="relative overflow-hidden rounded-card bg-hero p-5 text-white">
        <span aria-hidden="true" className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-[rgba(199,119,0,0.35)]" />
        <p className="relative text-[13px] text-hero-muted">East Legon, now</p>
        <p className="relative mt-2 flex items-baseline gap-3">
          <span className="text-[44px] font-semibold leading-none">86</span>
          <span className="text-lg font-medium">Dusty, take care</span>
        </p>
        <p className="relative mt-2 text-[13px] text-hero-text">Harmattan dust is high. If you have asthma, keep windows shut until the evening.</p>
        <p className="relative mt-3 text-xs text-hero-muted">Air quality index, from 3 sensors near you · sample data</p>
      </section>
      <h2 className="text-[15px] font-medium">Next 12 hours</h2>
      <ColumnChart width={400} height={180} values={AQI} labels={HOURS} yMax={120} color={aqiColor} ariaLabel="Air quality index for the next 12 hours, falling from 86 at noon to 44 at midnight" />
      <div className="rounded-[20px] bg-brand-tint p-4 text-[15px] font-medium text-brand-dark">Best time to go out: after 8 pm</div>
      <dl className="grid grid-cols-2 gap-2.5">
        {[
          ['Temperature', '33°C', ''],
          ['Rain', 'Friday', ''],
          ['Flood risk', 'Watch', 'text-watch'],
          ['Noise', 'Normal', 'text-good'],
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
      <Note>Air readings are sample data until AQ sensors join the telemetry feed.</Note>
    </CitizenPage>
  );
}
