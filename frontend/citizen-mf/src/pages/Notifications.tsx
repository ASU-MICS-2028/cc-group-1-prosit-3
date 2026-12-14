import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CitizenPage, Note, Row, Segmented, residentIncidents, simAge, useArea, useCityLive } from '@smartcity/design';
import { Bell, Languages, MessageSquare } from 'lucide-react';

type Kind = 'all' | 'warn' | 'reports' | 'votes';
type Item = { kind: Exclude<Kind, 'all'>; title: string; body: string; when: string; urgent?: boolean; to?: string };

/** Samples. While the simulator runs, its warnings take the place of the two sample warnings. */
const ITEMS: Item[] = [
  { kind: 'warn', title: 'Flood warning, Boundary Road', body: 'Heavy rain from 2 pm. Move cars off low roads. Odawna drain is 80% full.', when: '12 min ago', urgent: true },
  { kind: 'reports', title: 'Crew booked for your report', body: 'Blocked drain on Boundary Road, tomorrow 8 to 11 am.', when: '1 h ago', to: '/citizen/reports' },
  { kind: 'warn', title: 'Dusty air today', body: 'Air index 86. Keep windows shut if you have asthma.', when: '7:02 am', to: '/citizen/air' },
  { kind: 'votes', title: 'East Legon vote closes Friday', body: 'Power rotation: choose morning, afternoon or night.', when: 'Yesterday', to: '/community/proposal' },
  { kind: 'reports', title: 'Bins collected', body: 'Lagos Avenue bins were emptied at 6:40 am.', when: 'Yesterday', to: '/borlapass' },
];

export function Notifications(): React.ReactElement {
  const [kind, setKind] = useState<Kind>('all');
  const area = useArea();
  const live = useCityLive();
  const items: Item[] = live
    ? [
        ...residentIncidents(live, area).map<Item>((i) => ({
          kind: 'warn',
          title: i.title,
          body: i.residentDetail || i.detail,
          when: `${simAge(live, i)} · simulated`,
          urgent: i.severity === 'act',
          to: i.kind === 'air' ? '/citizen/air' : undefined,
        })),
        ...ITEMS.filter((i) => i.kind !== 'warn'),
      ]
    : ITEMS;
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
