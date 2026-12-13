import React, { useState } from 'react';
import { Button, Chip, Fig, Figs, H2, Hero, HeroText, Note, Page, REPORT_SIGNAL_EFFICIENCY, SAMPLE_ESTIMATION, SAMPLE_TRAFFIC, Table, combineSources, useApi, type StateEstimation, type Tone, type TrafficCorridor } from '@smartcity/design';

type Decision = 'waiting' | 'approved' | 'rejected';
const LOG: Array<[string, string, string, string, Tone, string]> = [
  ['16:05', 'Tetteh Quarshie Interchange', '+8 s green, Motorway exit', 'Slow traffic, 30 km/h', 'ai', 'AI, alone'],
  ['15:20', '37 Military Hospital', 'Bus priority on', '3 buses late', 'ai', 'AI, alone'],
  ['13:10', 'Osu Oxford Street', '−6 s green, side road', 'Football crowd ended', 'good', 'Officer K. Owusu'],
  ['11:48', 'Kaneshie First Light', 'Reverted to fixed timing', 'Camera offline', 'neutral', 'Safety rule'],
  ['08:15', 'Achimota Mall', '+10 s green, N1', 'Morning peak', 'act', 'Undone by officer'],
];

export function Signals(): React.ReactElement {
  const [decision, setDecision] = useState<Decision>('waiting');
  const [paused, setPaused] = useState(false);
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
        <Button variant="secondary" onClick={() => setPaused((p) => !p)}>
          {paused ? 'Resume the AI' : 'Pause the AI'}
        </Button>
      }
    >
      <Figs>
        <Fig label="Junctions run by the AI" value="46 of 112" sub={paused ? 'Paused: all on fixed timings now' : 'The rest are on fixed timings'} />
        <Fig label="Changes today" value="12" sub="3 waited for an officer" />
        <Fig label="Waiting at lights" value={`−${Math.round(eff.delay_reduction_pct)}%`} sub={`${eff.fixed_avg_delay_sec} s down to ${eff.adaptive_avg_delay_sec} s on average in the test`} tone="good" />
        <Fig label="Camera error after filtering" value={`−${est.data.traffic_rmse_improvement_pct.toFixed(0)}%`} sub="Kalman filter fills camera dropouts" />
      </Figs>

      <Hero
        eyebrow={decision === 'waiting' ? 'Waiting for an officer · proposed 16:42' : decision === 'approved' ? 'Approved by you · applied 16:44' : 'Rejected by you · fixed timing kept'}
        title={`Give Ring Road West ${extra} s more green at Kwame Nkrumah Circle`}
      >
        <HeroText>
          Queues reach back 900 m towards Kaneshie{circle ? ` and traffic is moving at ${Math.round(circle.estimatedSpeedKmh)} km/h` : ''}. Giving more green here adds about 40 s for traffic from Nima Road, which is light. The change is bigger than the 10 s the AI may make alone, so it needs a person.
        </HeroText>
        {decision === 'waiting' ? (
          <div className="mt-2 flex flex-wrap gap-2.5">
            <Button onClick={() => setDecision('approved')}>Approve</Button>
            <Button variant="ghostDark" onClick={() => setDecision('rejected')}>
              Reject
            </Button>
          </div>
        ) : (
          <div className="mt-2">
            <Button variant="onDark" onClick={() => setDecision('waiting')}>
              Undo my decision
            </Button>
          </div>
        )}
      </Hero>

      <section className="flex flex-col gap-3">
        <H2>Every change today</H2>
        <Table head={['Time', 'Junction', 'Change', 'Why', 'Who']} widths={[10, 26, 24, 24, 16]} minWidth={760}>
          <tr>
            <td>16:42</td>
            <td className="font-medium">Kwame Nkrumah Circle</td>
            <td>+{extra} s green, Ring Road West</td>
            <td>Queue 900 m</td>
            <td>
              <Chip tone={decision === 'approved' ? 'good' : decision === 'rejected' ? 'act' : 'watch'}>
                {decision === 'approved' ? 'Approved by you' : decision === 'rejected' ? 'Rejected by you' : 'Waiting'}
              </Chip>
            </td>
          </tr>
          {LOG.map((r) => (
            <tr key={r[0] + r[1]}>
              <td>{r[0]}</td>
              <td className="font-medium">{r[1]}</td>
              <td>{r[2]}</td>
              <td>{r[3]}</td>
              <td>
                <Chip tone={r[4]}>{r[5]}</Chip>
              </td>
            </tr>
          ))}
        </Table>
        <Note>Every change is logged for 7 years and published as open data each night.</Note>
      </section>
    </Page>
  );
}
