import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Callout, CitizenPage, Dropdown, Field, Note, Segmented, textareaClass } from '@smartcity/design';

type Kind = 'question' | 'rule' | 'idea';
const SYSTEMS = ['Flood warnings', 'Traffic lights', 'Bin routes', 'Power rotation'];
const TODAY: Record<string, string> = {
  'Flood warnings': 'Flood SMS go out at any hour when a drain passes 70% full.',
  'Traffic lights': 'Green time can change by up to ±10 s without an officer.',
  'Bin routes': 'Fullest bins first; bins near schools and markets break ties.',
  'Power rotation': 'Areas with the fewest hours off this month go next. Clinics are never cut.',
};

export function Ask(): React.ReactElement {
  const [kind, setKind] = useState<Kind>('rule');
  const [system, setSystem] = useState('Flood warnings');
  const [text, setText] = useState('Only send flood SMS between 10 pm and 6 am when the warning is severe. Many of us get woken for small warnings.');
  const [sent, setSent] = useState(false);
  const [area, setArea] = useState('East Legon');
  return (
    <CitizenPage title="Ask or propose" back={{ to: '/community', label: 'Back to have your say' }}>
      <Segmented label="Type" full value={kind} onChange={setKind} options={[{ value: 'question', label: 'Question' }, { value: 'rule', label: 'Change an AI rule' }, { value: 'idea', label: 'Idea' }]} />
      {kind === 'rule' ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium">Which AI system</legend>
          <div className="flex flex-wrap gap-2">
            {SYSTEMS.map((s) => (
              <button key={s} type="button" aria-pressed={system === s} onClick={() => setSystem(s)} className={`rounded-full border px-3.5 py-2 text-sm ${system === s ? 'border-brand bg-brand-tint font-medium text-brand-dark' : 'border-line hover:bg-raised'}`}>{s}</button>
            ))}
          </div>
        </fieldset>
      ) : null}
      <Field label={kind === 'question' ? 'Your question' : kind === 'idea' ? 'Your idea' : 'What should change'}>
        <textarea rows={4} className={textareaClass} value={text} onChange={(e) => setText(e.target.value)} />
      </Field>
      {kind === 'rule' ? (
        <div className="rounded-[18px] bg-raised p-3.5 text-[13px]">
          <span className="font-medium">Today&apos;s rule: </span>{TODAY[system]} <Link to="/community/neighbourhood" className="font-medium text-brand-dark">See all rules</Link>
        </div>
      ) : null}
      <Field label="Neighbourhood">
        <Dropdown
          label="Neighbourhood"
          value={area}
          onChange={setArea}
          options={['East Legon', 'Madina', 'Osu', 'Nima', 'Jamestown', 'All of Accra'].map((n) => ({ value: n, label: n }))}
        />
      </Field>
      <label className="flex items-center gap-3 text-sm">
        <input type="checkbox" defaultChecked className="h-6 w-6 shrink-0 accent-brand" />
        Show my first name only
      </label>
      {sent ? <Callout tone="good">Sent. Neighbours can now vote on it. We&apos;ll SMS you when it reaches 100 votes.</Callout> : <Button className="h-14 text-base" disabled={!text.trim()} onClick={() => setSent(true)}>Send to residents</Button>}
      <Note>With 100 votes in 30 days, the AMA must reply in public.</Note>
    </CitizenPage>
  );
}
