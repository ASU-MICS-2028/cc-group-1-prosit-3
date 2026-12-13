import React, { useState } from 'react';
import { Bus, Car, CarTaxiFront } from 'lucide-react';
import { CitizenPage, LineChart, Note, Segmented, SAMPLE_ML, useApi, type MlForecast } from '@smartcity/design';

const TIMES = ['16:30', '16:45', '17:00', '17:15', '17:30', '17:45', '18:00', '18:15', '18:30'];
/** Illustrative minutes for the trip by trotro; the shape follows the evening peak. */
const MINUTES = [44, 48, 55, 62, 66, 63, 54, 46, 40];

type Mode = 'now' | 'later';

export function Planner(): React.ReactElement {
  const ml = useApi<MlForecast>('/api/v1/analytics/ml-forecast', SAMPLE_ML);
  const [when, setWhen] = useState<Mode>('now');
  const best = MINUTES.indexOf(Math.min(...MINUTES.slice(1)));

  return (
    <CitizenPage title="Get there" back={{ to: '/accramove', label: 'Back to AccraMove' }} source={ml.source}>
      <div className="flex flex-col gap-2 rounded-[20px] border border-line p-4 text-[15px]">
        <span className="flex items-center gap-3"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-brand" />14 Lagos Avenue, East Legon</span>
        <span className="ml-[4px] h-4 w-0.5 bg-line" aria-hidden="true" />
        <span className="flex items-center gap-3"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm bg-ink" />Makola Market</span>
      </div>
      <Segmented label="When" full value={when} onChange={setWhen} options={[{ value: 'now', label: 'Leave now · 4:50 pm' }, { value: 'later', label: 'Best time today' }]} />

      {when === 'now' ? (
        <>
          <section className="flex flex-col gap-1 rounded-card bg-hero p-5 text-white">
            <span className="text-[13px] text-hero-muted">Fastest now</span>
            <span className="flex items-baseline justify-between">
              <span className="text-lg font-semibold">Trotro via Tetteh Quarshie</span>
              <span className="text-[22px] font-semibold">48 min</span>
            </span>
            <span className="text-[13px] text-hero-text">Walk 6 min to Shiashie stop. Avoids Circle, which is flooded. About GH₵ 8.</span>
          </section>
          <h2 className="text-[15px] font-medium">Other ways</h2>
          <ul className="flex flex-col gap-2.5">
            {[
              { icon: CarTaxiFront, t: 'Taxi or ride app', s: 'Via Liberation Road · GH₵ 55 to 70', m: '42 min', warn: false },
              { icon: Bus, t: 'Bus, Metro Mass', s: 'From Okponglo · every 20 min', m: '61 min', warn: false },
              { icon: Car, t: 'Car via Circle', s: 'Flooding, police diversion', m: '85 min', warn: true },
            ].map(({ icon: Icon, t, s, m, warn }) => (
              <li key={t} className="flex items-center gap-3 rounded-[18px] bg-raised p-3.5">
                <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-full bg-white"><Icon className="h-[18px] w-[18px]" /></span>
                <span className="flex flex-1 flex-col">
                  <span className="text-[15px] font-medium">{t}</span>
                  <span className={`text-xs ${warn ? 'text-act' : 'text-muted'}`}>{s}</span>
                </span>
                <span className="text-[15px] font-semibold">{m}</span>
              </li>
            ))}
          </ul>
          <Note>Circle is closed by flooding until about 6 pm. Times use live traffic. Sample routes.</Note>
        </>
      ) : (
        <>
          <div className="flex flex-col gap-1 rounded-[20px] bg-brand-tint p-4 text-brand-dark">
            <span className="text-[15px] font-medium">Leave at {TIMES[best]} and save {MINUTES[3] - MINUTES[best]} min</span>
            <span className="text-[13px]">The trip is slowest around 17:30. After 18:00 the roads clear.</span>
          </div>
          <LineChart width={400}
            series={[{ label: 'Trip by trotro', values: MINUTES, color: '#0066FF' }]}
            xLabels={TIMES}
            yMin={30}
            yMax={70}
            unit=" min"
            marker={{ series: 0, index: best }}
            ariaLabel={`Trip time by departure time, slowest at 17:30 with 66 minutes, best at ${TIMES[best]}`}
          />
          <Note>
            How sure are we? The city&apos;s one-hour forecast is {Math.round(ml.data.mae_improvement_pct)}% more accurate than assuming traffic stays the same{ml.data.test_samples != null ? ` (tested on ${ml.data.test_samples.toLocaleString('en-GB')} past readings)` : ''}. The curve above is illustrative.
          </Note>
        </>
      )}
    </CitizenPage>
  );
}
