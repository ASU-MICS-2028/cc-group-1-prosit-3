import React, { useEffect, useState } from 'react';
import { Button, Chip, H2, Hero, HeroText, LineChart, Note, Page, Swatch, Table, simClock, usePoll, type CityLive, type Tone } from '@smartcity/design';

const DRAIN_WORD: Record<string, [Tone, string]> = { act: ['act', 'Act now'], watch: ['watch', 'Watch'], good: ['good', 'Good'] };

const HOURS = ['06:00', '08:00', '10:00', '12:00', '14:00', 'Now', '16:00', '17:00', '18:00'];

/** How many simulator readings the chart keeps: the last few sim hours at normal speed. */
const KEEP = 9;

export function Water(): React.ReactElement {
  const [warned, setWarned] = useState(false);
  const [crew, setCrew] = useState(false);
  // While staff run the city simulator, the drains come from it; otherwise the forecast sample below.
  const live = usePoll<CityLive>('/api/v1/city/live', 5000).data;
  const simDrains = live?.simulated ? live.drains : null;
  const odawna = simDrains?.find((d) => d.id === 'ODAWNA');
  // The chart draws the Odawna readings this page has seen since it opened, one point per sim clock step.
  const [seen, setSeen] = useState<Array<{ at: string; level: number }>>([]);
  useEffect(() => {
    if (!odawna || !live) {
      return;
    }
    const at = simClock(live.simTime);
    setSeen((prev) => (prev.length > 0 && prev[prev.length - 1].at === at ? prev : [...prev, { at, level: Math.round(odawna.levelPct) }].slice(-KEEP)));
  }, [odawna, live]);
  const simChart = odawna && seen.length > 0;
  const heroTitle = odawna
    ? odawna.levelPct >= 100
      ? 'Odawna drain is overflowing onto the road'
      : `Odawna drain is ${Math.round(odawna.levelPct)}% full${live && live.rainMmPerHr > 0 ? ` with ${Math.round(live.rainMmPerHr)} mm of rain an hour` : ''}`
    : 'Odawna drain is 78% full and will overflow around 16:30 if 30 mm of rain falls';
  return (
    <Page title="Water and flooding" sub="Drain levels and water supply. Flood sensors and pipe readings are simulated until they join the city API.">
      <Hero eyebrow={odawna && live ? `Simulated city · ${simClock(live.simTime)}` : 'Flood warning · Ghana Meteorological Agency forecast'} title={heroTitle}>
        <HeroText>About 4,200 people live in the low streets of Kokomlemle and Circle.</HeroText>
        <div className="mt-3 flex flex-wrap gap-2.5">
          <Button onClick={() => setWarned(true)} disabled={warned}>
            {warned ? 'SMS sent to 4,200 people' : 'Warn residents by SMS'}
          </Button>
          <Button variant="onDark" onClick={() => setCrew(true)} disabled={crew}>
            {crew ? 'Drain crew booked' : 'Send a drain crew'}
          </Button>
        </div>
      </Hero>

      {/* Laptops and wide monitors: the chart and the drain list side by side. */}
      <div className="grid items-start gap-6 xl:grid-cols-2">
      <figure className="flex flex-col gap-3 rounded-card border border-line p-5">
        <figcaption className="flex flex-wrap justify-between gap-2">
          <span className="text-base font-medium">{simChart ? 'Odawna drain level, simulated' : 'Odawna drain level, today and forecast'}</span>
          <span className="flex flex-wrap gap-4">
            <Swatch color="#0066FF" label="Measured" />
            {simChart ? null : <Swatch color="#7EAEFF" label="Forecast" />}
            <Swatch color="#B0122A" dashed label="Overflow" />
          </span>
        </figcaption>
        {simChart ? (
          <LineChart
            ariaLabel={`Odawna drain went from ${seen[0].level}% at ${seen[0].at} to ${seen[seen.length - 1].level}% at ${seen[seen.length - 1].at} in the simulated city`}
            xLabels={seen.map((p) => p.at)}
            yMax={120}
            unit="%"
            series={[
              { label: 'Overflow', values: seen.map(() => 100), color: '#B0122A', dashed: true },
              { label: 'Measured', values: seen.map((p) => p.level), color: '#0066FF' },
            ]}
            marker={{ series: 1, index: seen.length - 1 }}
          />
        ) : (
        <LineChart
          ariaLabel="Odawna drain rose from 35% at 06:00 to 78% now and is forecast to pass 100% around 16:30"
          xLabels={HOURS}
          yMax={120}
          unit="%"
          series={[
            { label: 'Overflow', values: HOURS.map(() => 100), color: '#B0122A', dashed: true },
            { label: 'Measured', values: [35, 38, 44, 52, 66, 78, null, null, null], color: '#0066FF' },
            { label: 'Forecast', values: [null, null, null, null, null, 78, 96, 108, 101], color: '#7EAEFF' },
          ]}
          marker={{ series: 1, index: 5 }}
        />
        )}
      </figure>

      <section className="flex flex-col gap-3">
        <H2>Drains</H2>
        <Table head={['Drain', 'Level', 'Peak today', 'State']} widths={[38, 16, 22, 24]} minWidth={460}>
          {simDrains ? (
            simDrains.map((d) => (
              <tr key={d.id}>
                <td className="font-medium">{d.name}</td>
                <td>{Math.round(d.levelPct)}%</td>
                <td>{d.peakPct >= 100 ? 'Over 100%' : `${Math.round(d.peakPct)}%`}</td>
                <td><Chip tone={DRAIN_WORD[d.state]?.[0] ?? 'good'}>{DRAIN_WORD[d.state]?.[1] ?? 'Good'}</Chip></td>
              </tr>
            ))
          ) : (
            <>
              <tr><td className="font-medium">Odawna</td><td>78%</td><td>Over 100%</td><td><Chip tone="act">Act now</Chip></td></tr>
              <tr><td className="font-medium">Korle Lagoon outfall</td><td>61%</td><td>84%</td><td><Chip tone="watch">Watch</Chip></td></tr>
              <tr><td className="font-medium">Kaneshie First Light</td><td>44%</td><td>70%</td><td><Chip tone="good">Good</Chip></td></tr>
              <tr><td className="font-medium">Nima, Kawukudi culvert</td><td>39%</td><td>62%</td><td><Chip tone="good">Good</Chip></td></tr>
            </>
          )}
        </Table>
      </section>
      </div>

      <section className="flex flex-col gap-3">
        <H2>Water supply</H2>
        <Table head={['Area', 'Pressure', 'Supply', 'Leaks']} widths={[28, 16, 28, 28]} minWidth={560}>
          <tr><td className="font-medium">Osu</td><td>1.6 bar</td><td>On</td><td><Chip tone="watch">Possible, Cantonments Rd</Chip></td></tr>
          <tr><td className="font-medium">Odawna, Circle</td><td>1.8 bar</td><td>On, lowered by AI</td><td>None</td></tr>
          <tr><td className="font-medium">East Legon</td><td>2.4 bar</td><td>On until 18:00</td><td>None</td></tr>
          <tr><td className="font-medium">Madina</td><td>2.2 bar</td><td>Off Sat 06:00 to 12:00</td><td>None</td></tr>
        </Table>
        <Note>Simulated readings, shaped like the Ghana Water pipe sensors that report every 15 minutes.</Note>
      </section>
    </Page>
  );
}
