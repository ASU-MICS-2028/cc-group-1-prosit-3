import React, { useEffect, useState } from 'react';
import {
  AlertActions,
  AlertHistory,
  ButtonLink,
  Card,
  Chip,
  EmptyBlock,
  H2,
  Hero,
  HeroText,
  LineChart,
  Note,
  Page,
  Swatch,
  Table,
  simClock,
  useAlertDetail,
  useCityAlerts,
  usePoll,
  type CityLive,
  type SimDrain,
  type Tone,
} from '@smartcity/design';

const DRAIN_WORD: Record<string, [Tone, string]> = { act: ['act', 'Act now'], watch: ['watch', 'Watch'], good: ['good', 'Good'] };

const CREW_WORD: Record<string, string> = { on_the_way: 'Crew on the way', clearing: 'Crew clearing it' };

/** How many simulator readings the chart keeps: the last few sim hours at normal speed. */
const KEEP = 9;

/** The flood alert for one drain: what can be done (a real text, a drain crew in the simulated city) and what was done. */
function FloodAlert({ id }: { id: string }): React.ReactElement {
  const { detail, set } = useAlertDetail(id);
  if (!detail) {
    return <p className="text-sm text-muted">Loading the flood alert…</p>;
  }
  return (
    <div className="flex flex-col gap-4">
      <AlertActions detail={detail} onChange={set} compact />
      <AlertHistory history={detail.history} limit={4} />
    </div>
  );
}

export function Water(): React.ReactElement {
  // Drains come from the city simulator; there are no drain sensors on the city API yet, so nothing is shown when it is off.
  const live = usePoll<CityLive>('/api/v1/city/live', 5000).data;
  const simDrains = live?.simulated ? live.drains : null;
  const floods = useCityAlerts('open').alerts.filter((a) => a.kind === 'flood');
  // The drain this page leads with: the one with an open flood alert, or the fullest.
  const focus: SimDrain | undefined = simDrains
    ? simDrains.find((d) => floods.some((a) => a.id === `flood-${d.id}`)) ?? [...simDrains].sort((a, b) => b.levelPct - a.levelPct)[0]
    : undefined;
  const alertId = focus && floods.some((a) => a.id === `flood-${focus.id}`) ? `flood-${focus.id}` : null;
  // The chart draws the focus drain's readings this page has seen since it opened, one point per sim clock step.
  const [seen, setSeen] = useState<Array<{ id: string; at: string; level: number }>>([]);
  useEffect(() => {
    if (!focus || !live) {
      return;
    }
    const at = simClock(live.simTime);
    setSeen((prev) => {
      const same = prev.filter((p) => p.id === focus.id);
      return same.length > 0 && same[same.length - 1].at === at ? same : [...same, { id: focus.id, at, level: Math.round(focus.levelPct) }].slice(-KEEP);
    });
  }, [focus, live]);

  if (!simDrains || !focus || !live) {
    return (
      <Page title="Water and flooding" sub="Drain levels, flood alerts and drain crews.">
        <Card>
          <EmptyBlock
            title="No drain readings right now"
            sub="Drain sensors are not on the city API yet. Drain levels, flood alerts and drain crews come from the city simulator while it runs."
          />
          <div className="flex justify-center">
            <ButtonLink to="/overview/simulator">Open the city simulator</ButtonLink>
          </div>
        </Card>
        <WaterSupply />
      </Page>
    );
  }

  const heroTitle =
    focus.levelPct >= 100
      ? `${focus.name} drain is overflowing onto the road`
      : `${focus.name} drain is ${Math.round(focus.levelPct)}% full${live.rainMmPerHr > 0 ? ` with ${Math.round(live.rainMmPerHr)} mm of rain an hour` : ''}`;
  return (
    <Page title="Water and flooding" sub="Drain levels, flood alerts and drain crews, from the city simulator while it runs.">
      <Hero eyebrow={`Simulated city · ${simClock(live.simTime)}`} title={heroTitle}>
        <HeroText>
          {focus.crew
            ? `${CREW_WORD[focus.crew] ?? 'Crew at work'}. A crew clears the grates so the drain empties about three times faster.`
            : alertId
              ? 'A flood alert is open for this drain. Text residents nearby or send a drain crew below.'
              : 'No drain needs action right now.'}
        </HeroText>
      </Hero>

      {/* Laptops and wide monitors: the chart and the flood alert side by side. */}
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <figure className="flex flex-col gap-3 rounded-card border border-line p-5">
          <figcaption className="flex flex-wrap justify-between gap-2">
            <span className="text-base font-medium">{focus.name} drain level, simulated</span>
            <span className="flex flex-wrap gap-4">
              <Swatch color="#0066FF" label="Measured" />
              <Swatch color="#B0122A" dashed label="Overflow" />
            </span>
          </figcaption>
          {seen.length > 0 ? (
            <LineChart
              ariaLabel={`${focus.name} drain went from ${seen[0].level}% at ${seen[0].at} to ${seen[seen.length - 1].level}% at ${seen[seen.length - 1].at} in the simulated city`}
              xLabels={seen.map((p) => p.at)}
              yMax={120}
              unit="%"
              series={[
                { label: 'Overflow', values: seen.map(() => 100), color: '#B0122A', dashed: true },
                { label: 'Measured', values: seen.map((p) => p.level), color: '#0066FF' },
              ]}
              marker={{ series: 1, index: seen.length - 1 }}
            />
          ) : null}
        </figure>

        <Card>
          <div className="flex flex-col gap-4">
            <H2>{alertId ? `Flood alert, ${focus.name}` : 'Flood alerts'}</H2>
            {alertId ? (
              <FloodAlert key={alertId} id={alertId} />
            ) : (
              <p className="text-sm text-muted">No flood alert is open. One opens when a drain passes 80% full, and closes when it drops back below 75%.</p>
            )}
          </div>
        </Card>
      </div>

      <section className="flex flex-col gap-3">
        <H2>Drains</H2>
        <Table head={['Drain', 'Level', 'Peak today', 'State', 'Crew']} widths={[30, 13, 17, 18, 22]} minWidth={560}>
          {simDrains.map((d) => (
            <tr key={d.id}>
              <td className="font-medium">{d.name}</td>
              <td>{Math.round(d.levelPct)}%</td>
              <td>{d.peakPct >= 100 ? 'Over 100%' : `${Math.round(d.peakPct)}%`}</td>
              <td>
                <Chip tone={DRAIN_WORD[d.state]?.[0] ?? 'good'}>{DRAIN_WORD[d.state]?.[1] ?? 'Good'}</Chip>
              </td>
              <td>{d.crew ? CREW_WORD[d.crew] ?? 'At work' : 'None'}</td>
            </tr>
          ))}
        </Table>
      </section>

      <WaterSupply />
    </Page>
  );
}

/** Pipe pressure is not on the city API, so this says so instead of listing made-up areas. */
function WaterSupply(): React.ReactElement {
  return (
    <section className="flex flex-col gap-3">
      <H2>Water supply</H2>
      <Note>Ghana Water pipe pressure and leak readings are not connected to the city API yet, so no supply figures are shown here.</Note>
    </section>
  );
}
