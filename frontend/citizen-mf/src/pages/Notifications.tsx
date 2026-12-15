import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CitizenPage, EmptyBlock, Note, Row, Segmented, agoText, residentIncidents, simAge, useArea, useCityLive, usePoll, useReports, type CitizenReport, type Proposal } from '@smartcity/design';
import { Bell, Languages, MessageSquare } from 'lucide-react';

type Kind = 'all' | 'warn' | 'reports' | 'votes';
type Item = { kind: Exclude<Kind, 'all'>; title: string; body: string; when: string; urgent?: boolean; to?: string };

const ago = (iso: string): string => agoText(Math.max(0, Date.now() - new Date(iso).getTime()));

/** What a resident hears about their own report, from its status on the city API. */
const reportItem = (r: CitizenReport): Item => {
  const where = r.place ? ` at ${r.place}` : '';
  if (r.pending) {
    return { kind: 'reports', title: 'Report waiting to send', body: `${r.label}${where}. It goes as soon as you are back online.`, when: ago(r.sentAt), to: '/citizen/reports' };
  }
  if (r.status === 'resolved') {
    return { kind: 'reports', title: 'Your report was fixed', body: `${r.label}${where} is marked resolved by ${r.goesTo}.`, when: ago(r.updatedAt ?? r.sentAt), to: '/citizen/reports' };
  }
  if (r.status === 'assigned') {
    return { kind: 'reports', title: 'Someone is on your report', body: `${r.goesTo} picked up ${r.label.toLowerCase()}${where}.`, when: ago(r.updatedAt ?? r.sentAt), to: '/citizen/reports' };
  }
  return { kind: 'reports', title: 'Report sent', body: `${r.label}${where} went to ${r.goesTo}.`, when: ago(r.sentAt), to: '/citizen/reports' };
};

export function Notifications(): React.ReactElement {
  const [kind, setKind] = useState<Kind>('all');
  const area = useArea();
  const live = useCityLive();
  // Only real things: warnings from the city simulator while it runs, the resident's own reports, and open votes.
  const reports = useReports();
  const proposals = usePoll<Proposal[]>('/api/v1/proposals', 60_000).data ?? [];
  const items: Item[] = [
    ...(live
      ? residentIncidents(live, area).map<Item>((i) => ({
          kind: 'warn',
          title: i.title,
          body: i.residentDetail || i.detail,
          when: `${simAge(live, i)} · simulated`,
          urgent: i.severity === 'act',
          to: i.kind === 'air' ? '/citizen/air' : undefined,
        }))
      : []),
    ...reports.list.slice(0, 10).map(reportItem),
    ...proposals
      .filter((p) => p.status === 'open' && !p.myVote)
      .map<Item>((p) => ({
        kind: 'votes',
        title: p.closesAtUtc ? `Vote open until ${new Date(p.closesAtUtc).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })}` : 'Vote open',
        body: `${p.area}: ${p.question}`,
        when: `${p.voteCount} ${p.voteCount === 1 ? 'vote' : 'votes'}`,
        to: p.link?.startsWith('/') ? p.link : '/community',
      })),
  ];
  const shown = items.filter((i) => kind === 'all' || i.kind === kind);
  return (
    <CitizenPage
      title="Notifications"
      layout="narrow"
      back={{ to: '/citizen', label: 'Back to home' }}
      aside={
        <section className="flex flex-col gap-4 rounded-card border border-line p-6">
          <h2 className="text-base font-medium">How alerts reach you</h2>
          <Row icon={Bell} title="In the app" sub="Everything here, newest first" />
          <Row icon={MessageSquare} title="By text message" sub="Flood, water, power and bin alerts, even without data" to="/citizen/sms" />
          <Row icon={Languages} title="In your language" sub="Pick it in Me" to="/citizen/me" />
        </section>
      }
    >
      <Segmented
        label="Show"
        full
        value={kind}
        onChange={setKind}
        options={[
          { value: 'all', label: 'All' },
          { value: 'warn', label: 'Warnings' },
          { value: 'reports', label: 'My reports' },
          { value: 'votes', label: 'Votes' },
        ]}
      />
      {shown.length === 0 ? (
        <EmptyBlock
          title="Nothing here yet"
          sub={kind === 'reports' ? 'Reports you send show here as the city picks them up.' : 'Warnings for your area, news on your reports and open votes show here.'}
        />
      ) : null}
      <ul className="flex flex-col gap-3">
        {shown.map((n) => {
          const body = (
            <>
              <span className="flex items-start justify-between gap-3">
                <span className="text-[15px] font-medium">{n.title}</span>
                <span className="whitespace-nowrap text-xs text-muted">{n.when}</span>
              </span>
              <span className="text-[13px] text-muted">{n.body}</span>
            </>
          );
          const cls = `flex flex-col gap-1 rounded-[18px] p-4 ${n.urgent ? 'border border-act bg-act-bg' : 'bg-raised'}`;
          return <li key={`${n.kind}-${n.title}`}>{n.to ? <Link to={n.to} className={`${cls} hover:bg-line`}>{body}</Link> : <div className={cls}>{body}</div>}</li>;
        })}
      </ul>
      <Note>Warnings also come by SMS, even without data.</Note>
      <Link to="/citizen/me" className="text-center text-sm font-medium text-brand-dark">Change what you get</Link>
    </CitizenPage>
  );
}
