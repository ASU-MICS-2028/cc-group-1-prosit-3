import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bus, Car } from 'lucide-react';
import { Button, Callout, CitizenPage, Note, REPORT_SIGNAL_EFFICIENCY, SAMPLE_ESTIMATION, useApi, type StateEstimation } from '@smartcity/design';

export function ProposalDetail(): React.ReactElement {
  const est = useApi<StateEstimation>('/api/v1/analytics/estimation', SAMPLE_ESTIMATION);
  const [vote, setVote] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  return (
    <CitizenPage title="Proposal" back={{ to: '/community', label: 'Back to have your say' }} source={est.source}>
      <p className="text-xs text-muted">Traffic lights · Kwame Nkrumah Circle · asked by East Legon Residents&apos; Association</p>
      <h2 className="text-[24px] font-semibold leading-tight">Should buses get the first green at Circle?</h2>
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
        <Callout tone="good">Vote sent: {vote}. You can change it until Friday. <Link to="/community/discussion" className="font-medium underline">Join the discussion</Link></Callout>
      ) : (
        <>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-[15px] font-medium">Your vote</legend>
            {['Yes, buses first', 'No, keep it as it is', 'Not sure'].map((v) => (
              <label key={v} className={`flex cursor-pointer items-center gap-3 rounded-[16px] border p-3.5 text-[15px] ${vote === v ? 'border-brand bg-brand-tint font-medium' : 'border-line'}`}>
                <input type="radio" name="vote" checked={vote === v} onChange={() => setVote(v)} className="h-4 w-4 accent-brand" />
                {v}
              </label>
            ))}
          </fieldset>
          <Note>One vote per phone number. Closes Friday; AMA must answer the result in public.</Note>
          <Button className="h-14 text-base" disabled={!vote} onClick={() => setSent(true)}>Send my vote</Button>
        </>
      )}
    </CitizenPage>
  );
}
