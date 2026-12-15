import React from 'react';
import { Button, Chip, Fig, Figs, H2, Hero, HeroText, Note, Page, REPORT_SIGNAL_EFFICIENCY, SAMPLE_ESTIMATION, SAMPLE_TRAFFIC, Table, combineSources, useApi, useDecision, type StateEstimation, type StaffDecision, type Tone, type TrafficCorridor } from '@smartcity/design';

const CHANGE = 'Kwame Nkrumah Circle, Ring Road West green';

const clock = (iso: string): string => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Accra' });

const WORD: Record<string, [Tone, string]> = {
  approve: ['good', 'Approved'],
  reject: ['act', 'Rejected'],
  reopen: ['watch', 'Opened again'],
  pause: ['neutral', 'AI paused'],
  resume: ['ai', 'AI resumed'],
};

export function Signals(): React.ReactElement {
  // Officers' decisions are kept in the audit log with who made them, so every officer sees the same state.
  const change = useDecision('signals', CHANGE);
  const ai = useDecision('signals', 'Traffic light AI');
  const decision = change.last?.decision === 'approve' ? 'approved' : change.last?.decision === 'reject' ? 'rejected' : 'waiting';
  const paused = ai.last?.decision === 'pause';
  const today = new Date().toDateString();
  const todays: StaffDecision[] = change.all.filter((d) => new Date(d.atUtc).toDateString() === today);
  const traffic = useApi<TrafficCorridor[]>('/api/v1/traffic/state', SAMPLE_TRAFFIC);
  const est = useApi<StateEstimation>('/api/v1/analytics/estimation', SAMPLE_ESTIMATION);
  const circle = traffic.data.find((t) => t.zoneId === 'CIRCLE');
  const eff = est.data.adaptive_signal_efficiency ?? REPORT_SIGNAL_EFFICIENCY;
  const extra = circle ? circle.recommendedGreenSplitSec - 54 : 12;

  return (
    <Page
      title="Traffic lights"
      sub="The AI retimes the pilot junctions every 5 minutes from camera counts. Officers can undo any change."
      back={{ to: '/traffic', label: 'Traffic' }}
      source={combineSources(traffic.source, est.source)}
      actions={
        <Button variant="secondary" disabled={ai.busy} onClick={() => void ai.decide(paused ? 'resume' : 'pause')}>
          {paused ? 'Resume the AI' : 'Pause the AI'}
        </Button>
      }
    >
      <Figs>
        <Fig label="Junctions run by the AI" value="46 of 112" sub={paused ? 'Paused: all on fixed timings now' : 'The rest are on fixed timings'} />
        <Fig label="Officer decisions today" value={`${todays.length}`} sub="Kept in the audit log" />
        <Fig label="Waiting at lights" value={`−${Math.round(eff.delay_reduction_pct)}%`} sub={`${eff.fixed_avg_delay_sec} s down to ${eff.adaptive_avg_delay_sec} s on average in the test`} tone="good" />
        <Fig label="Camera error after filtering" value={`−${est.data.traffic_rmse_improvement_pct.toFixed(0)}%`} sub="Kalman filter fills camera dropouts" />
      </Figs>

      <Hero
        eyebrow={
          change.last && decision !== 'waiting'
            ? `${decision === 'approved' ? 'Approved' : 'Rejected'} by ${change.last.by} at ${clock(change.last.atUtc)}${decision === 'rejected' ? ' · fixed timing kept' : ''}`
            : 'Waiting for an officer'
        }
        title={`Give Ring Road West ${extra} s more green at Kwame Nkrumah Circle`}
      >
        <HeroText>
          Queues reach back 900 m towards Kaneshie{circle ? ` and traffic is moving at ${Math.round(circle.estimatedSpeedKmh)} km/h` : ''}. Giving more green here adds about 40 s for traffic from Nima Road, which is light. The change is bigger than the 10 s the AI may make alone, so it needs a person.
        </HeroText>
        {decision === 'waiting' ? (
          <div className="mt-2 flex flex-wrap gap-2.5">
            <Button disabled={change.busy} onClick={() => void change.decide('approve', `Approved +${extra} s green on Ring Road West at Circle`)}>
              Approve
            </Button>
            <Button variant="ghostDark" disabled={change.busy} onClick={() => void change.decide('reject', `Rejected +${extra} s green on Ring Road West at Circle`)}>
              Reject
            </Button>
          </div>
        ) : (
          <div className="mt-2">
            <Button variant="onDark" disabled={change.busy} onClick={() => void change.decide('reopen', 'Opened the Circle change again')}>
              Undo this decision
            </Button>
          </div>
        )}
        {change.error || ai.error ? <HeroText>{change.error ?? ai.error}</HeroText> : null}
      </Hero>

      <section className="flex flex-col gap-3">
        <H2>Officer decisions</H2>
        {change.all.length === 0 ? (
          <Note>No officer has decided on a traffic light change yet.</Note>
        ) : (
          <Table head={['Time', 'What', 'Decision', 'Who']} widths={[12, 50, 18, 20]} minWidth={640}>
            {change.all.map((d) => (
              <tr key={d.id}>
                <td>{clock(d.atUtc)}</td>
                <td>{d.text}</td>
                <td>
                  <Chip tone={WORD[d.decision]?.[0] ?? 'neutral'}>{WORD[d.decision]?.[1] ?? d.decision}</Chip>
                </td>
                <td>{d.by}</td>
              </tr>
            ))}
          </Table>
        )}
        <Note>Every decision here is written to the audit log with who made it.</Note>
      </section>
    </Page>
  );
}
