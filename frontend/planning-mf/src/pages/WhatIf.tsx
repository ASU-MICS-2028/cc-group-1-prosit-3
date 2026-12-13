import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, ButtonLink, Card, H2, Hero, HeroText, Note, Page, Segmented, Table } from '@smartcity/design';
import { saveScenario } from '../scenarios';

type Change = 'bus' | 'market' | 'drain' | 'solar';
type Year = '2030' | '2035' | '2040';

const CHANGES: Array<{ id: Change; title: string; sub: string }> = [
  { id: 'bus', title: 'Bus lane on Ring Road', sub: 'Circle to Tetteh Quarshie, 6.5 km' },
  { id: 'market', title: 'New market at Kaneshie', sub: 'Moves 30% of Makola traders' },
  { id: 'drain', title: 'Wider Odawna drain', sub: 'Doubles capacity from Circle to Korle Lagoon' },
  { id: 'solar', title: 'Solar on 2,000 roofs in Madina', sub: 'About 6 MW at midday' },
];

const YEAR_FACTOR: Record<Year, number> = { '2030': 1, '2035': 1.18, '2040': 1.37 };

function Corridor({ label, speed, lane }: { label: string; speed: string; lane?: boolean }): React.ReactElement {
  return (
    <figure className="flex flex-col gap-2 rounded-[20px] bg-raised p-4">
      <div className="flex items-center justify-between text-xs text-muted"><span>Circle</span><span>Tetteh Quarshie</span></div>
      <div aria-hidden="true" className="relative h-6 rounded-full bg-line">
        <span className={`absolute inset-y-1 left-1 right-1 rounded-full ${lane ? 'bg-watch-dot' : 'bg-act'}`} />
        {lane ? <span className="absolute inset-x-1 bottom-0 h-1.5 rounded-full bg-brand" /> : null}
      </div>
      <figcaption className="text-[13px]">{label}: {speed}</figcaption>
    </figure>
  );
}

export function WhatIf(): React.ReactElement {
  const [change, setChange] = useState<Change>('bus');
  const [year, setYear] = useState<Year>('2030');
  const [growth, setGrowth] = useState(4);
  const k = YEAR_FACTOR[year] * (growth / 4);
  const without = Math.round(56 * k);
  const withIt = Math.round(38 * Math.sqrt(k));
  const [saved, setSaved] = useState<string | null>(null);
  const [savedWhere, setSavedWhere] = useState<'api' | 'browser'>('api');
  const title = CHANGES.find((c) => c.id === change)?.title ?? 'Scenario';
  const save = async (): Promise<void> => {
    const where = await saveScenario({ name: title, year, result: change === 'bus' ? `Circle to Airport ${withIt} min at rush hour, not ${without}` : `Modelled to ${year} at ${growth}% growth a year` });
    setSavedWhere(where);
    setSaved(`${title}, ${year}`);
  };

  return (
    <Page
      title="What if?"
      sub="Model a change and see Accra in the year you pick, with and without it."
      actions={
        <>
          <Button variant="secondary" onClick={() => void save()}>{saved === `${title}, ${year}` ? 'Saved' : 'Save scenario'}</Button>
          <ButtonLink to="/community/proposal">Ask residents</ButtonLink>
        </>
      }
    >
      {saved ? (
        <p role="status" className="rounded-[18px] bg-good-bg p-3.5 text-sm text-good">
          Saved &ldquo;{saved}&rdquo;{savedWhere === 'browser' ? ' in this browser, as the city API could not be reached' : ''}. <Link to="/planning/saved" className="font-medium underline">See saved scenarios</Link>
        </p>
      ) : null}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
        <Card className="flex flex-col gap-4 self-start">
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-[15px] font-medium">The change</legend>
            {CHANGES.map((c) => (
              <label key={c.id} className={`flex cursor-pointer flex-col rounded-[16px] border p-3 ${change === c.id ? 'border-brand bg-brand-tint' : 'border-line hover:bg-raised'}`}>
                <input type="radio" name="change" className="sr-only" checked={change === c.id} onChange={() => setChange(c.id)} />
                <span className="text-sm font-medium">{c.title}</span>
                <span className="text-xs text-muted">{c.sub}</span>
              </label>
            ))}
          </fieldset>
          <Segmented label="Year" full value={year} onChange={setYear} options={[{ value: '2030', label: '2030' }, { value: '2035', label: '2035' }, { value: '2040', label: '2040' }]} />
          <label className="flex flex-col gap-2 text-sm font-medium">
            Population growth {growth}% a year
            <input type="range" min={2} max={6} step={0.5} value={growth} onChange={(e) => setGrowth(Number(e.target.value))} className="h-6 accent-brand" />
            <span className="text-xs font-normal text-muted">4% is Accra&apos;s rate today, from the Ghana Statistical Service.</span>
          </label>
        </Card>
        <div className="flex min-w-0 flex-col gap-5">
          {change === 'bus' ? (
            <>
              <Hero eyebrow={`Accra in ${year} with the bus lane`} title={`The trip from Circle to Airport takes ${withIt} min at rush hour, not ${without}`}>
                <HeroText>Likely between {withIt - 5} and {withIt + 6} min. Cars on Ring Road lose one lane, so side streets in Osu get 9% busier.</HeroText>
              </Hero>
              <div className="grid gap-3 sm:grid-cols-2">
                <Corridor label={`${year} without`} speed="jammed, 14 km/h" />
                <Corridor label={`${year} with`} speed="slow but moving, 24 km/h; blue is the bus lane" lane />
              </div>
              <Card>
                <H2>Today, without and with</H2>
                <Table head={['Measure', 'Today', `${year} without`, `${year} with`, 'Change']} caption="Bus lane scenario results">
                  <tr><td>Circle to Airport at rush hour</td><td>42 min</td><td>{without} min</td><td>{withIt} min</td><td className="text-good">{without - withIt} min faster</td></tr>
                  <tr><td>People moved per hour on Ring Road</td><td>9,400</td><td>9,100</td><td>14,800</td><td className="text-good">+63%</td></tr>
                  <tr><td>Air on Ring Road</td><td>AQI 104</td><td>AQI 121</td><td>AQI 98</td><td className="text-good">Better</td></tr>
                  <tr><td>Traffic in Osu side streets</td><td>58 vehicles</td><td>66 vehicles</td><td>72 vehicles</td><td className="text-watch">9% busier</td></tr>
                </Table>
              </Card>
            </>
          ) : (
            <Hero eyebrow={`Accra in ${year}`} title={`${CHANGES.find((c) => c.id === change)?.title}: run the model to see results`}>
              <HeroText>Only the bus lane has been modelled in this prototype. A run takes about 4 minutes.</HeroText>
              <ButtonLink to="/planning/new" variant="onDark" className="mt-4 h-10">Set up and run</ButtonLink>
            </Hero>
          )}
          <Note>Urban growth model 0.3, trained on the 2021 census, satellite images from 2015 to 2025 and a year of pilot traffic counts. Example figures until the model is validated.</Note>
        </div>
      </div>
    </Page>
  );
}
