import React from 'react';
import { Link } from 'react-router-dom';
import {
  AlertActions,
  AlertChip,
  ButtonLink,
  Card,
  EmptyBlock,
  ErrorBlock,
  H2,
  Hero,
  HeroText,
  stepsSinceRaised,
  Note,
  Page,
  Table,
  alertAge,
  alertLink,
  simClock,
  useAlertDetail,
  useCityAlerts,
  usePoll,
  type CityAlert,
  type CityLive,
  type DataSource,
} from '@smartcity/design';

const CREW_WORD: Record<string, string> = { on_the_way: 'On the way', clearing: 'Clearing the grates' };

const clock = (iso: string): string => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Accra' });

/**
 * The emergency page follows the worst open flood alert the API holds. Every figure and step on it comes from that
 * alert and the city simulator; nothing is staged. With no flood alert open it says so.
 */
export function Emergency(): React.ReactElement {
  const { alerts, source, failed, refresh } = useCityAlerts('open');
  const floods = alerts.filter((a) => a.kind === 'flood').sort((a, b) => Number(b.tone === 'act') - Number(a.tone === 'act'));
  const lead = floods[0];

  const call112 = (
    <a href="tel:112" className="inline-flex h-11 items-center rounded-btn bg-raised px-[18px] text-sm font-medium text-ink hover:bg-line">
      Call 112
    </a>
  );

  if (failed) {
    return (
      <Page title="Emergency response" sub="One response across every city system, built from the open flood alert." actions={call112}>
        <ErrorBlock title="The city API did not answer" message="No emergency is shown because the alerts could not be read." onRetry={refresh} />
      </Page>
    );
  }
  if (!lead) {
    return (
      <Page title="Emergency response" sub="One response across every city system, built from the open flood alert." source={source} actions={call112}>
        <Card>
          <EmptyBlock
            title={source === 'loading' ? 'Checking for flood alerts…' : 'No emergency right now'}
            sub="This page opens a response when a drain passes 80% full. Drain readings come from the city simulator, so a rainstorm there brings one up."
          />
          <div className="flex justify-center">
            <ButtonLink to="/overview/simulator" variant="secondary">
              Open the city simulator
            </ButtonLink>
          </div>
        </Card>
      </Page>
    );
  }
  return <Response key={lead.id} lead={lead} others={alerts.filter((a) => a.id !== lead.id && (a.zoneId === lead.zoneId || a.kind === 'flood'))} actions={call112} source={source} />;
}

function Response({ lead, others, actions, source }: { lead: CityAlert; others: CityAlert[]; actions: React.ReactNode; source: DataSource }): React.ReactElement {
  const { detail, set } = useAlertDetail(lead.id);
  const live = usePoll<CityLive>('/api/v1/city/live', 5000).data;
  const drain = live?.drains.find((d) => `flood-${d.id}` === lead.id);
  const history = stepsSinceRaised(detail?.history ?? []);
  const texts = history.filter((h) => h.action === 'warn_sms');
  const crewSent = history.some((h) => h.action === 'dispatch_crew');
  const steps = history.length;
  const log = (detail?.history ?? []).slice(0, history.length + 1); // with the step that raised it

  return (
    <Page title="Emergency response" sub="One response across every city system, built from the open flood alert. Every step is kept with who took it." source={source} actions={actions}>
      <Hero
        eyebrow={`${lead.tone === 'act' ? 'Act now' : 'Watch'} · raised ${alertAge(lead.firstSeenUtc)}${lead.assignedTo ? ` · with ${lead.mine ? 'you' : lead.assignedTo}` : ''}${live?.simulated ? ` · simulated city ${simClock(live.simTime)}` : ''}`}
        title={lead.title}
      >
        <HeroText>{lead.detail}</HeroText>
        <div className="mt-2 flex flex-wrap gap-6 text-[13px] text-hero-text">
          <span>
            <span className="block text-[22px] font-semibold text-white">{drain ? `${Math.round(drain.levelPct)}%` : 'Unknown'}</span>drain level
          </span>
          <span>
            <span className="block text-[22px] font-semibold text-white">{live ? `${Math.round(live.rainMmPerHr)} mm` : 'Unknown'}</span>rain an hour
          </span>
          <span>
            <span className="block text-[22px] font-semibold text-white">{steps}</span>
            {steps === 1 ? 'step taken' : 'steps taken'}
          </span>
          <span>
            <span className="block text-[22px] font-semibold text-white">{alertAge(lead.firstSeenUtc).replace(' ago', '')}</span>since it started
          </span>
        </div>
      </Hero>

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Card>
          <H2>What to do now</H2>
          {detail ? <AlertActions detail={detail} onChange={set} /> : <p className="text-sm text-muted">Loading…</p>}
        </Card>
        <Card>
          <H2>Where each part stands</H2>
          <dl className="flex flex-col text-sm">
            <div className="flex gap-3 border-b border-line py-2.5">
              <dt className="w-32 shrink-0 text-muted">Texts to residents</dt>
              <dd>{texts.length > 0 ? texts[0].text : `Not sent yet to residents signed up in ${lead.place}.`}</dd>
            </div>
            <div className="flex gap-3 border-b border-line py-2.5">
              <dt className="w-32 shrink-0 text-muted">Drain crew</dt>
              <dd>{drain?.crew ? CREW_WORD[drain.crew] ?? 'At work' : crewSent ? 'Finished' : 'Not sent'}</dd>
            </div>
            <div className="flex gap-3 py-2.5">
              <dt className="w-32 shrink-0 text-muted">Other alerts</dt>
              <dd className="flex flex-col gap-1.5">
                {others.length === 0
                  ? `No other open alerts in ${lead.place}, and no other drain is flagged.`
                  : others.map((o) => (
                      <Link key={o.id} to={o.kind === 'report' ? `/overview/alerts?id=${o.id}` : alertLink(o.kind)} className="flex items-center gap-2 text-ink hover:text-brand-dark">
                        <AlertChip alert={o} />
                        <span>
                          {o.title} · {o.place}
                        </span>
                      </Link>
                    ))}
              </dd>
            </div>
          </dl>
        </Card>
      </div>

      <section className="flex flex-col gap-3">
        <H2>Step log</H2>
        <Table head={['Time', 'Step', 'By']} widths={[14, 60, 26]} minWidth={560}>
          {log.map((h, i) => (
            <tr key={`${h.atUtc}-${i}`}>
              <td>{clock(h.atUtc)}</td>
              <td>{h.text}</td>
              <td>{h.by}</td>
            </tr>
          ))}
        </Table>
      </section>
      <Note>Shelters, power cuts and evacuations need a person on the phone. Nothing on this page orders them.</Note>
    </Page>
  );
}
