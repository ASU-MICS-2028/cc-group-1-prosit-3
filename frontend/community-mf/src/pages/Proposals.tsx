import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ButtonLink, Chip, CitizenPage, Segmented } from '@smartcity/design';

const OPEN = [
  { area: 'Traffic lights · Circle', closes: 'Closes Fri', q: 'Should buses get the first green at Circle?', note: '412 votes so far · results after it closes', to: '/community/proposal' },
  { area: 'Bin routes · Madina', closes: 'Closes 20 Dec', q: 'May bin trucks work at night to avoid traffic?', note: '226 votes so far · trucks are loud after 22:00', to: '/community/discussion' },
  { area: 'Water · All areas', closes: 'Closes 3 Jan', q: 'May the AI lower water pressure at night to cut leaks?', note: '98 votes so far · upstairs taps may run slower', to: '/community/discussion' },
];
const DECIDED = [
  { area: 'Traffic lights · 8 junctions', q: 'Pedestrians always get at least 20 seconds to cross', note: '68% yes · live since 25 Nov', to: '/community/result' },
  { area: 'Bin routes · All areas', q: 'Bins near schools emptied first', note: 'Live', to: '/community/result' },
  { area: 'Power · All areas', q: 'No AI power cuts to clinics', note: 'Live', to: '/community/result' },
  { area: 'Flood SMS · East Legon', q: 'Quiet flood SMS at night unless severe', note: '64% yes · live since 9 Dec', to: '/community/neighbourhood' },
  { area: 'Building · Adabraka', q: 'Allow 6 storeys in Adabraka', note: '41% yes · not adopted', to: '/community/result' },
];

export function Proposals(): React.ReactElement {
  const [tab, setTab] = useState<'open' | 'decided'>('open');
  const list = tab === 'open' ? OPEN : DECIDED;
  return (
    <CitizenPage title="Have your say" action={<ButtonLink to="/community/ask" variant="secondary" className="h-10 px-3.5 text-[13px]">Ask a question</ButtonLink>}>
      <section className="relative overflow-hidden rounded-card bg-hero p-5 text-white">
        <span aria-hidden="true" className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-[rgba(0,102,255,0.3)]" />
        <p className="relative text-lg font-semibold">You set the rules the city&apos;s AI must follow</p>
        <p className="relative mt-1 text-[13px] text-hero-text">1,240 neighbours in East Legon voted this month. 2 of their rules are live.</p>
        <div className="relative mt-4 flex flex-wrap gap-2">
          <ButtonLink to="/community/neighbourhood" variant="onDark" className="h-9 px-3 text-[13px]">East Legon settings</ButtonLink>
          <ButtonLink to="/community/how-ai-works" variant="ghostDark" className="h-9 px-3 text-[13px]">How the AI decides</ButtonLink>
        </div>
      </section>
      <Segmented label="Show" full value={tab} onChange={setTab} options={[{ value: 'open', label: 'Open · 3' }, { value: 'decided', label: 'Decided · 5' }]} />
      <ul className="flex flex-col gap-3">
        {list.map((p) => (
          <li key={p.q}>
            <Link to={p.to} className="flex flex-col gap-1.5 rounded-[20px] border border-line p-4 hover:bg-raised">
              <span className="flex items-center justify-between gap-2 text-xs text-muted">
                {p.area}
                {'closes' in p ? <Chip tone="ai">{(p as (typeof OPEN)[number]).closes}</Chip> : null}
              </span>
              <span className="text-[15px] font-medium">{p.q}</span>
              <span className="text-xs text-muted">{p.note}</span>
            </Link>
          </li>
        ))}
      </ul>
      <Link to="/community/challenge" className="text-center text-sm font-medium text-brand">Think an AI decision was wrong? Question it</Link>
    </CitizenPage>
  );
}
