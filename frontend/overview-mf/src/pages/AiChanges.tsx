import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Callout, Card, Chip, H2, Hero, HeroText, Note, Page, Table, useDecision } from '@smartcity/design';

interface Change {
  id: string;
  time: string;
  system: string;
  what: string;
  result: string;
  why: string;
  model: string;
  limit: string;
  rule?: string;
  undone?: string;
}

const CHANGES: Change[] = [
  { id: 'c1', time: '14:20', system: 'Traffic lights', what: 'Ring Road at Circle: 66 s green, was 45 s', result: 'Speed 15 to 21 km/h', why: '112 vehicles crossed Circle in 15 minutes, close to the 140 that means a jam, and rain will slow traffic further from 15:00.', model: 'Traffic forecast 1.4.0, 87% accurate last week', limit: 'Green between 20 and 90 s; outside that it asks a person', rule: 'Pedestrians get at least 20 s, voted in November' },
  { id: 'c2', time: '14:20', system: 'Water pressure', what: 'Odawna mains to 1.8 bar, was 2.4', result: 'Drain level steady at 78%', why: 'Lower pressure leaves the Odawna drain room for rain water forecast at 15:00.', model: 'Pressure planner 0.9', limit: 'Not below 1.5 bar at night or 1 bar in the day' },
  { id: 'c3', time: '14:18', system: 'Bin routes', what: 'Circle bins moved before Madina', result: 'Truck arrives 14:50', why: 'Circle bins are 86% full and rubbish there blocks drain grates when it rains.', model: 'Dispatch planner 2.0', limit: 'Reorder stops freely; skipping an area for 2 days needs an officer' },
  { id: 'c4', time: '12:05', system: 'Power grid', what: '2.1 kW moved from Makola to Osu feeder', result: 'Voltage 209 to 216 V', why: 'The Makola feeder carries 10.6 kW more than its meters record, and voltage fell below 210 V.', model: 'Energy estimator 2.1 (WLS)', limit: 'Move load between feeders; never cut clinics or water pumps' },
  { id: 'c5', time: '09:40', system: 'Traffic lights', what: 'Madina Zongo Junction: 58 s green', result: 'Undone by Akosua Mensah', why: 'Queue on the Madina approach, but a funeral procession needed the side road.', model: 'Traffic forecast 1.4.0', limit: 'Green between 20 and 90 s', undone: 'Akosua Mensah' },
];

const SYSTEMS = [
  { name: 'Traffic lights', changes: 12, effect: 'Speed at Circle up 6 km/h since 14:20', to: '/traffic/signals' },
  { name: 'Bin routes', changes: 5, effect: '18% less driving than the fixed route', to: '/waste/routes' },
  { name: 'Power grid', changes: 6, effect: 'Load moved off Makola feeder at peak', to: '/power' },
  { name: 'Water pressure', changes: 4, effect: 'Night pressure lower, leaks down', to: '/overview/water-pressure' },
];

export function AiChanges(): React.ReactElement {
  const [selected, setSelected] = useState<string>('c1');
  // Keep, Undo and Pause are recorded in the audit log with who pressed them; the newest decision on each thing wins.
  const log = useDecision('ai_change', '');
  const latest = (target: string): string | undefined => log.all.find((d) => d.target === target)?.decision;
  const paused: Record<string, boolean> = Object.fromEntries(SYSTEMS.map((s) => [s.name, latest(`${s.name} AI`) === 'pause']));
  const decided: Record<string, 'kept' | 'undone' | undefined> = Object.fromEntries(
    CHANGES.map((c) => {
      const d = latest(`${c.system}: ${c.what}`);
      return [c.id, d === 'keep' ? 'kept' : d === 'undo' ? 'undone' : undefined];
    }),
  );
  const setPause = async (names: string[], pause: boolean): Promise<void> => {
    for (const name of names) {
      await log.decideOn(`${name} AI`, pause ? 'pause' : 'resume', `${pause ? 'Paused' : 'Resumed'} the ${name.toLowerCase()} AI`);
    }
  };
  const allPaused = SYSTEMS.every((s) => paused[s.name]);
  const sel = CHANGES.find((c) => c.id === selected) ?? CHANGES[0];

  return (
    <Page
      title="What the AI changed"
      sub={allPaused ? 'All four systems paused: every change now waits for a person.' : 'All four systems automatic, inside the limits set by the Assembly.'}
      actions={
        <Button variant="secondary" disabled={log.busy} onClick={() => void setPause(SYSTEMS.map((s) => s.name), !allPaused)}>
          {allPaused ? 'Resume everything' : 'Pause everything'}
        </Button>
      }
    >
      <Callout tone="watch">These changes are worked examples of what the AI is allowed to do. It does not change live city systems yet.</Callout>
      <Hero eyebrow="Working together · 14:20" title="Rain is forecast at 15:00, so the AI changed three systems at once to keep Circle moving and dry">
        <div className="mt-2 grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))' }}>
          <HeroText>
            <span className="block font-medium text-white">Water and drains</span>Lowered pressure in Odawna mains so the drain has room
          </HeroText>
          <HeroText>
            <span className="block font-medium text-white">Bin routes</span>Sent truck GR 4821-23 to Circle bins before 15:00, not after
          </HeroText>
          <HeroText>
            <span className="block font-medium text-white">Traffic lights</span>Gave Ring Road 66 s of green, up from 45 s, to clear the jam
          </HeroText>
        </div>
      </Hero>

      <section className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))' }}>
        {SYSTEMS.map((s) => (
          <Card key={s.name} className="gap-2">
            <Link to={s.to} className="text-[15px] font-medium text-ink hover:text-brand-dark">
              {s.name}
            </Link>
            <span className="text-[22px] font-semibold">{s.changes} changes today</span>
            <span className="text-[13px] text-muted">{paused[s.name] ? 'Paused: proposals wait for an officer' : s.effect}</span>
            <div>
              <Button variant="secondary" className="h-9 text-[13px]" disabled={log.busy} onClick={() => void setPause([s.name], !paused[s.name])}>
                {paused[s.name] ? 'Resume' : 'Pause'}
              </Button>
            </div>
          </Card>
        ))}
      </section>

      <div className="grid items-start gap-5" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(420px, 100%), 1fr))' }}>
        <section className="flex flex-col gap-3">
          <H2>Every change today</H2>
          <Table head={['Time', 'System', 'What changed', 'Result so far', '']} widths={[10, 18, 32, 28, 12]} minWidth={620}>
            {CHANGES.map((c) => {
              const on = c.id === selected;
              const cell = on ? 'bg-brand-tint' : '';
              const state = decided[c.id];
              return (
                <tr key={c.id}>
                  <td className={cell}>{c.time}</td>
                  <td className={cell}>{c.system}</td>
                  <td className={cell}>{c.what}</td>
                  <td className={cell}>{state === 'undone' ? 'Undone' : state === 'kept' ? `${c.result}, kept` : c.result}</td>
                  <td className={cell}>
                    <button type="button" onClick={() => setSelected(c.id)} aria-pressed={on} className="min-h-6 font-medium text-brand-dark hover:text-brand-dark">
                      Why?
                    </button>
                  </td>
                </tr>
              );
            })}
          </Table>
        </section>

        <Card>
          <div className="flex items-center justify-between gap-2">
            <H2>Why this?</H2>
            <Chip tone={sel.undone || decided[sel.id] === 'undone' ? 'neutral' : 'ai'}>{sel.undone || decided[sel.id] === 'undone' ? 'Undone' : 'AI changed this'}</Chip>
          </div>
          <p className="text-sm">{sel.why}</p>
          <dl className="flex flex-col text-sm">
            <div className="flex gap-3 border-b border-line py-2.5"><dt className="w-28 shrink-0 text-muted">Model</dt><dd>{sel.model}</dd></div>
            <div className="flex gap-3 border-b border-line py-2.5"><dt className="w-28 shrink-0 text-muted">Limit</dt><dd>{sel.limit}</dd></div>
            {sel.rule ? <div className="flex gap-3 py-2.5"><dt className="w-28 shrink-0 text-muted">Residents&apos; rule</dt><dd>{sel.rule}</dd></div> : null}
          </dl>
          {!sel.undone ? (
            <div className="flex gap-2.5">
              <Button disabled={log.busy} onClick={() => void log.decideOn(`${sel.system}: ${sel.what}`, 'keep', `Kept: ${sel.what}`)}>
                Keep it
              </Button>
              <Button variant="secondary" disabled={log.busy} onClick={() => void log.decideOn(`${sel.system}: ${sel.what}`, 'undo', `Undid: ${sel.what}`)}>
                Undo
              </Button>
            </div>
          ) : null}
          {log.error ? <Callout tone="act">{log.error}</Callout> : null}
          <Note>Keep, Undo and Pause are written to the audit log with the name of whoever pressed them.</Note>
        </Card>
      </div>
    </Page>
  );
}
