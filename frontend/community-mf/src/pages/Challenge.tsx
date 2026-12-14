import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Callout, CitizenPage, Field, Note, textareaClass } from '@smartcity/design';

const REASONS = ['The facts were wrong', 'It was unfair to my area', 'It caused harm', 'Something else'];

export function Challenge(): React.ReactElement {
  const [reason, setReason] = useState('It caused harm');
  const [sent, setSent] = useState(false);
  return (
    <CitizenPage title="Question a decision" back={{ to: '/community', label: 'Back to have your say' }}>
      <section className="rounded-[20px] bg-raised p-4">
        <p className="text-xs text-muted">AI decision · Tuesday 7:30 pm</p>
        <p className="mt-1 text-[16px] font-semibold">2-hour power rotation in Dansoman</p>
        <p className="mt-1 text-[13px] text-muted">Why: supply was 14 MW short. Dansoman had the fewest hours off this month under the fairness rule.</p>
        <Link to="/community/how-ai-works" className="mt-2 inline-block text-[13px] font-medium text-brand-dark">See the full reasoning</Link>
      </section>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-[15px] font-medium">What was wrong?</legend>
        {REASONS.map((r) => (
          <label key={r} className={`flex cursor-pointer items-center gap-3 rounded-[16px] border p-3.5 text-[15px] ${reason === r ? 'border-brand bg-brand-tint font-medium' : 'border-line'}`}>
            <input type="radio" name="reason" checked={reason === r} onChange={() => setReason(r)} className="h-4 w-4 accent-brand" />
            {r}
          </label>
        ))}
      </fieldset>
      <Field label="Tell us more">
        <textarea rows={4} className={textareaClass} defaultValue="Dansoman was also cut on 2 Dec. Our clinic on Ring Road West lost its fridge for vaccines." />
      </Field>
      {sent ? <Callout tone="good">Sent for review, reference Q-0193. We&apos;ll SMS you when the panel meets.</Callout> : <Button className="h-14 text-base" onClick={() => setSent(true)}>Send for review</Button>}
      <Note>A panel of residents and AMA staff reviews it within 10 days. If you are right, the rule changes and you get a written answer.</Note>
    </CitizenPage>
  );
}
