import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Bus, Car } from 'lucide-react';
import {
  Button, Callout, CitizenPage, Note, REPORT_SIGNAL_EFFICIENCY, SAMPLE_ESTIMATION, SAMPLE_PROPOSALS,
  combineSources, postJson, useApi, type Proposal, type StateEstimation,
} from '@smartcity/design';

const CHOICES: Array<[string, string]> = [['yes', 'Yes, buses first'], ['no', 'No, keep it as it is'], ['not_sure', 'Not sure']];

export function ProposalDetail(): React.ReactElement {
  const [params] = useSearchParams();
  const id = params.get('id') ?? 'circle-bus-priority';
  const sample = SAMPLE_PROPOSALS.find((p) => p.proposalId === id) ?? SAMPLE_PROPOSALS[0];
  const est = useApi<StateEstimation>('/api/v1/analytics/estimation', SAMPLE_ESTIMATION);
  const proposal = useApi<Proposal>(`/api/v1/proposals/${encodeURIComponent(id)}`, sample);
  const [vote, setVote] = useState<string | null>(null);
  const [sent, setSent] = useState<Proposal | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const p = sent ?? proposal.data;
  const live = proposal.source === 'live';
  const chosen = vote ?? p.myVote;
  const closes = p.closesAtUtc ? new Date(p.closesAtUtc).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Africa/Accra' }) : 'when the AMA closes it';
  const label = (choice: string | null): string => CHOICES.find(([v]) => v === choice)?.[1] ?? choice ?? '';

  const send = async (): Promise<void> => {
    if (!chosen) {
      return;
    }
    setSending(true);
    setError(null);
    try {
      setSent(await postJson<Proposal>(`/api/v1/proposals/${encodeURIComponent(p.proposalId)}/votes`, { choice: chosen }));
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Your vote could not be sent. Try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <CitizenPage title="Proposal" back={{ to: '/community', label: 'Back to have your say' }} source={combineSources(est.source, proposal.source)}>
      <p className="text-xs text-muted">{p.area} · asked by East Legon Residents&apos; Association</p>
      <h2 className="text-[24px] font-semibold leading-tight">{p.question}</h2>
      <p className="text-[13px] text-muted">{p.voteCount.toLocaleString('en-GB')} votes so far. Results are shown after it closes.</p>
      <section className="rounded-[20px] bg-raised p-4">
        <h3 className="text-[15px] font-medium">How the AI decides today</h3>
        <p className="mt-1 text-[13px] text-muted">It gives green to whichever road has the most vehicles. A trotro with 20 people counts the same as a car with one.</p>
      </section>
      <section className="flex flex-col gap-2.5">
        <h3 className="text-[15px] font-medium">If you vote yes, the AI will</h3>
        <div className="flex items-center gap-3 rounded-[18px] bg-good-bg p-3.5 text-good"><Bus className="h-5 w-5" aria-hidden="true" /><span><b className="font-semibold">8 min faster</b> for bus and trotro riders at rush hour</span></div>
        <div className="flex items-center gap-3 rounded-[18px] bg-watch-bg p-3.5 text-watch"><Car className="h-5 w-5" aria-hidden="true" /><span><b className="font-semibold">3 min slower</b> for cars crossing Circle</span></div>
        <Note>Worked out by the traffic forecast model from last month&apos;s counts. In testing the AI cut waits by {Math.round((est.data.adaptive_signal_efficiency ?? REPORT_SIGNAL_EFFICIENCY).delay_reduction_pct)}% against fixed timings.</Note>
      </section>
      {sent ? (
        <Callout tone="good">Vote sent: {label(sent.myVote)}. You can change it until {closes}. <Link to="/community/discussion" className="font-medium underline">Join the discussion</Link></Callout>
      ) : p.status !== 'open' ? (
        <Callout tone="neutral">Voting has closed. {p.outcome}</Callout>
      ) : (
        <>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-[15px] font-medium">Your vote</legend>
            {CHOICES.map(([v, text]) => (
              <label key={v} className={`flex cursor-pointer items-center gap-3 rounded-[16px] border p-3.5 text-[15px] ${chosen === v ? 'border-brand bg-brand-tint font-medium' : 'border-line'}`}>
                <input type="radio" name="vote" checked={chosen === v} onChange={() => setVote(v)} className="h-4 w-4 accent-brand" />
                {text}
              </label>
            ))}
          </fieldset>
          {p.myVote && !vote ? <Note>You voted {label(p.myVote).toLowerCase()}. Pick again to change it.</Note> : null}
          <Note>One vote per phone. Closes {closes}; the AMA must answer the result in public.</Note>
          {error ? <Callout tone="act">{error}</Callout> : null}
          {live ? (
            <Button className="h-14 text-base" disabled={!vote || sending} onClick={() => void send()}>{sending ? 'Sending…' : p.myVote ? 'Change my vote' : 'Send my vote'}</Button>
          ) : (
            <Callout tone="watch">Voting opens when the city API can be reached.</Callout>
          )}
        </>
      )}
    </CitizenPage>
  );
}
