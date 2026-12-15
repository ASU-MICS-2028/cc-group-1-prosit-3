import React from 'react';
import { Button, Callout, Card, Chip, Fig, Figs, Grid, H2, Note, Page, Table, useDecision, type Tone } from '@smartcity/design';

interface Zone {
  name: string;
  now: string;
  night: string;
  billed: string;
  state: string;
  tone: Tone;
}

const ZONES: Zone[] = [
  { name: 'Madina', now: '1.1 bar', night: 'Off, too low', billed: 'Not measured', state: 'Pump down', tone: 'act' },
  { name: 'Adenta', now: '2.4 bar', night: '1.6 bar at night', billed: '68%', state: 'Possible leak', tone: 'watch' },
  { name: 'East Legon', now: '2.8 bar', night: '1.8 bar at night', billed: '79%', state: 'Normal', tone: 'good' },
  { name: 'Dansoman', now: '2.6 bar', night: '1.7 bar at night', billed: '74%', state: 'Normal', tone: 'good' },
  { name: 'Osu and Labone', now: '3.0 bar', night: '2.0 bar at night', billed: '82%', state: 'Normal', tone: 'good' },
  { name: 'Kaneshie', now: '2.2 bar', night: 'Off, market cleaning', billed: '71%', state: 'Normal', tone: 'good' },
];

const LOG = [
  { time: '14:20', change: 'Odawna mains to 1.8 bar, was 2.4', reason: 'Room in the drain for rain forecast at 15:00' },
  { time: '13:55', change: 'Moved 30% more water from Adenta to Madina', reason: 'Madina booster pump 2 stopped at 13:52' },
  { time: '05:00', change: 'Night plan ended in 9 zones', reason: 'Morning demand' },
  { time: '00:00', change: 'Night plan started in 9 zones', reason: 'Lower pressure at night cuts leaks' },
];


function downloadLog(): void {
  const rows = [['time', 'change', 'reason'], ...LOG.map((l) => [l.time, l.change, l.reason])];
  const csv = rows.map((r) => r.map((v) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'water-pressure-log.csv';
  a.click();
  URL.revokeObjectURL(url);
}

/** D3 · AI service: water pressure and leaks, run with Ghana Water. */
export function WaterPressure(): React.ReactElement {
  // Ghana Water is not connected, so these decisions are only recorded in the audit log, with who made them.
  const system = useDecision('water', 'Water pressure AI');
  const leak = useDecision('water', 'Possible leak in Adenta');
  const paused = system.last?.decision === 'pause';
  const at = (iso: string): string => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Accra' });
  const crewSent = leak.last?.decision === 'send_crew' ? at(leak.last.atUtc) : null;
  const watching = leak.last?.decision === 'watch';

  return (
    <Page
      title="Water pressure and leaks"
      sub="With Ghana Water, the AI lowers pressure at night to cut leaks and finds pipes that are losing water."
      back={{ to: '/overview/ai', label: 'What the AI changed' }}
      actions={
        <div className="flex flex-wrap gap-2.5">
          <Button variant="secondary" disabled={system.busy} onClick={() => void system.decide(paused ? 'resume' : 'pause', paused ? 'Resumed the water pressure AI' : 'Paused the water pressure AI')}>{paused ? 'Resume this system' : 'Pause this system'}</Button>
          <Button onClick={downloadLog}>Download log</Button>
        </div>
      }
    >
      <Callout tone="watch">Example page. Ghana Water pipe sensors are not connected to the city API yet, so the figures below are worked examples. Buttons only record your decision in the audit log.</Callout>
      {paused ? (
        <p role="status" className="rounded-[18px] bg-watch-bg p-3.5 text-sm text-watch">
          Paused. Pressure stays where it is now; the AI&apos;s proposals wait for a Ghana Water engineer.
        </p>
      ) : null}

      <Figs>
        <Fig label="Water lost to leaks" value="31%" sub="Down from 38% in June" tone="good" />
        <Fig label="Zones on night pressure" value="9 of 14" sub="00:00 to 05:00" />
        <Fig label="Leaks found this month" value="17" sub="11 already repaired" />
        <Fig label="Areas with low pressure" value="Madina" sub="Since 14:00, a pump is down" tone="act" />
      </Figs>

      <section className="flex flex-col gap-3">
        <H2>Supply zones</H2>
        <Table head={['Zone', 'Pressure now', 'Night plan', 'Water in against water billed', 'State']} widths={[22, 16, 20, 24, 18]} minWidth={720}>
          {ZONES.map((z) => (
            <tr key={z.name}>
              <td className="font-medium">{z.name}</td>
              <td>{z.now}</td>
              <td>{z.night}</td>
              <td>{z.billed}</td>
              <td>
                <Chip tone={z.name === 'Adenta' && crewSent ? 'ai' : z.tone}>{z.name === 'Adenta' && crewSent ? 'Crew on the way' : z.state}</Chip>
              </td>
            </tr>
          ))}
        </Table>
      </section>

      <Grid min={380}>
        <Card>
          <H2>Possible leak in Adenta</H2>
          <p className="text-sm">
            Night flow has risen 18% in 3 weeks while use in the day stayed the same. The pattern points to the main along the Adenta–Dodowa road near SSNIT Flats.
          </p>
          {crewSent ? (
            <p role="status" className="text-sm text-good">Leak crew requested by {leak.last?.by} at {crewSent}. Recorded in the audit log; Ghana Water is not connected, so call their district office.</p>
          ) : watching ? (
            <p role="status" className="text-sm text-muted">{leak.last?.by} chose to watch night flow for one more week. Recorded in the audit log.</p>
          ) : null}
          <div className="flex flex-wrap gap-2.5">
            <Button disabled={!!crewSent || leak.busy} onClick={() => void leak.decide('send_crew', 'Asked for a leak crew on the Adenta main')}>{crewSent ? 'Leak crew sent' : 'Send leak crew'}</Button>
            {!crewSent ? (
              <Button variant="secondary" disabled={watching || leak.busy} onClick={() => void leak.decide('watch', 'Chose to watch Adenta night flow one more week')}>Watch 1 more week</Button>
            ) : null}
          </div>
        </Card>
        <Card>
          <H2>Madina pump</H2>
          <p className="text-sm">
            Pump 2 at the Kpong line booster stopped at 13:52. The AI has moved 30% more water from the Adenta zone, which is why Adenta pressure is lower too.
          </p>
          <Note>2,400 households were sent an SMS: water may be low until 20:00.</Note>
        </Card>
      </Grid>

      <section className="flex flex-col gap-3">
        <H2>Changes today</H2>
        <Table head={['Time', 'What changed', 'Why']} widths={[12, 44, 44]} minWidth={560}>
          {LOG.map((l) => (
            <tr key={l.time + l.change}>
              <td>{l.time}</td>
              <td className="font-medium">{l.change}</td>
              <td>{l.reason}</td>
            </tr>
          ))}
        </Table>
      </section>
      <Note>Sample data.</Note>
    </Page>
  );
}
