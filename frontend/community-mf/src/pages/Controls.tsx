import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CitizenPage, Note, Segmented } from '@smartcity/design';

const RULES = [
  { title: 'Quiet flood SMS at night', sub: 'Only severe warnings, 10 pm to 6 am', voted: 'Voted 9 Dec · 64% yes' },
  { title: 'Bins on Saturday too', sub: 'Extra collection when over 80%', voted: 'Voted 2 Nov · 71% yes' },
  { title: 'School-time traffic', sub: 'Longer crossings near schools, 7 to 8 am', voted: 'Voted 14 Oct · 88% yes' },
];

export function Controls(): React.ReactElement {
  const [rotation, setRotation] = useState<'morning' | 'afternoon' | 'night'>('night');
  return (
    <CitizenPage title="East Legon settings" back={{ to: '/community', label: 'Back to have your say' }}>
      <p className="text-[14px] text-muted">What East Legon residents voted for. The AI follows these here, inside the city&apos;s safety rules.</p>
      <ul className="flex flex-col gap-3">
        {RULES.map((r) => (
          <li key={r.title} className="flex items-center gap-3 rounded-[20px] border border-line p-4">
            <span className="flex flex-1 flex-col">
              <span className="text-[15px] font-medium">{r.title}</span>
              <span className="text-[13px] text-muted">{r.sub}</span>
              <span className="mt-1 text-xs text-good">{r.voted}</span>
            </span>
            <input type="checkbox" defaultChecked aria-label={`${r.title}: vote to keep`} className="h-6 w-6 shrink-0 accent-brand" />
          </li>
        ))}
        <li className="flex flex-col gap-3 rounded-[20px] border border-brand bg-brand-tint p-4">
          <span className="text-[15px] font-medium">Power rotation, if needed</span>
          <Segmented label="Preferred time" full value={rotation} onChange={setRotation} options={[{ value: 'morning', label: 'Morning' }, { value: 'afternoon', label: 'Afternoon' }, { value: 'night', label: 'Night' }]} />
          <span className="text-xs text-brand-dark">Voting until 20 Dec · 412 votes so far</span>
        </li>
      </ul>
      <Note>A change you switch here is a vote, not an order. It takes effect when most voters in East Legon agree.</Note>
      <Link to="/community/how-ai-works" className="text-center text-sm font-medium text-brand-dark">How the AI uses these settings</Link>
    </CitizenPage>
  );
}
