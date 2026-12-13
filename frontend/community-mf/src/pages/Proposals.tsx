import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ButtonLink, Chip, CitizenPage, SAMPLE_PROPOSALS, Segmented, useApi, type Proposal } from '@smartcity/design';

const closesLabel = (iso: string | null): string => {
  if (!iso) {
    return 'Open';
  }
  const at = new Date(iso);
  const days = Math.ceil((at.getTime() - Date.now()) / 86_400_000);
  if (days < 0) {
    return 'Closed';
  }
  return days <= 6
    ? `Closes ${at.toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'Africa/Accra' })}`
    : `Closes ${at.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Accra' })}`;
};

const noteFor = (p: Proposal): string => {
  if (p.status === 'open') {
    const parts = [`${p.voteCount.toLocaleString('en-GB')} votes so far`, p.myVote ? 'you have voted' : 'results after it closes'];
    if (p.caveat) {
      parts.push(p.caveat.charAt(0).toLowerCase() + p.caveat.slice(1));
    }
    return parts.join(' · ');
  }
  const outcome = p.outcome.charAt(0).toLowerCase() + p.outcome.slice(1);
  return p.yesPct !== null ? `${p.yesPct}% yes · ${outcome}` : p.outcome;
};

export function Proposals(): React.ReactElement {
  const [tab, setTab] = useState<'open' | 'decided'>('open');
  const proposals = useApi<Proposal[]>('/api/v1/proposals', SAMPLE_PROPOSALS);
  const open = proposals.data.filter((p) => p.status === 'open');
  const decided = proposals.data.filter((p) => p.status === 'decided');
  const list = tab === 'open' ? open : decided;
  return (
    <CitizenPage title="Have your say" source={proposals.source} action={<ButtonLink to="/community/ask" variant="secondary" className="h-10 px-3.5 text-[13px]">Ask a question</ButtonLink>}>
      <section className="relative overflow-hidden rounded-card bg-hero p-5 text-white">
        <span aria-hidden="true" className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-[rgba(0,102,255,0.3)]" />
        <p className="relative text-lg font-semibold">You set the rules the city&apos;s AI must follow</p>
        <p className="relative mt-1 text-[13px] text-hero-text">1,240 neighbours in East Legon voted this month. 2 of their rules are live.</p>
        <div className="relative mt-4 flex flex-wrap gap-2">
          <ButtonLink to="/community/neighbourhood" variant="onDark" className="h-9 px-3 text-[13px]">East Legon settings</ButtonLink>
          <ButtonLink to="/community/how-ai-works" variant="ghostDark" className="h-9 px-3 text-[13px]">How the AI decides</ButtonLink>
        </div>
      </section>
      <Segmented label="Show" full value={tab} onChange={setTab} options={[{ value: 'open', label: `Open · ${open.length}` }, { value: 'decided', label: `Decided · ${decided.length}` }]} />
      <ul className="flex flex-col gap-3">
        {list.map((p) => (
          <li key={p.proposalId}>
            <Link to={p.link === '/community/proposal' ? `/community/proposal?id=${encodeURIComponent(p.proposalId)}` : p.link} className="flex flex-col gap-1.5 rounded-[20px] border border-line p-4 hover:bg-raised">
              <span className="flex items-center justify-between gap-2 text-xs text-muted">
                {p.area}
                {p.status === 'open' ? <Chip tone="ai">{closesLabel(p.closesAtUtc)}</Chip> : null}
              </span>
              <span className="text-[15px] font-medium">{p.question}</span>
              <span className="text-xs text-muted">{noteFor(p)}</span>
            </Link>
          </li>
        ))}
      </ul>
      <Link to="/community/challenge" className="text-center text-sm font-medium text-brand-dark">Think an AI decision was wrong? Question it</Link>
    </CitizenPage>
  );
}
