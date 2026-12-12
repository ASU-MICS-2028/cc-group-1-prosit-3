import React from 'react';
import { Check } from 'lucide-react';
import { Bar, Button, CitizenPage, Note } from '@smartcity/design';

const STEPS: Array<{ title: string; sub?: string; state: 'done' | 'now' | 'next' }> = [
  { title: 'You sent it', sub: 'Today, 7:42 am · with 1 photo', state: 'done' },
  { title: 'Sorted and sent to AMA Waste', sub: '7:43 am · the AI read the photo as a drain', state: 'done' },
  { title: 'Crew booked', sub: '9:10 am · moved up because rain is due Friday', state: 'now' },
  { title: 'Crew on site', state: 'next' },
  { title: 'Fixed, you confirm', state: 'next' },
];

export function Tracking(): React.ReactElement {
  return (
    <CitizenPage title="Report 2481" back={{ to: '/citizen/reports', label: 'Back to my reports' }}>
      <section className="relative overflow-hidden rounded-card bg-hero p-5 text-white">
        <span aria-hidden="true" className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-[rgba(0,102,255,0.3)]" />
        <p className="relative text-[13px] text-hero-muted">Blocked drain · Boundary Road, East Legon</p>
        <p className="relative mt-2 text-[22px] font-semibold">Crew booked for tomorrow</p>
        <p className="relative mt-1 text-[13px] text-hero-text">AMA Waste, drain team 3 · between 8 and 11 am</p>
        <div className="relative mt-4">
          <Bar pct={60} color="#3D85FF" label="Step 3 of 5" />
        </div>
        <p className="relative mt-2 text-xs text-hero-muted">Step 3 of 5</p>
      </section>
      <h2 className="text-[15px] font-medium">What has happened</h2>
      <ol className="flex flex-col">
        {STEPS.map((s, i) => (
          <li key={s.title} className="flex gap-3.5">
            <span className="flex flex-col items-center">
              <span className={`flex h-6 w-6 items-center justify-center rounded-full ${s.state === 'done' ? 'bg-good' : s.state === 'now' ? 'bg-brand' : 'border-2 border-line bg-raised'}`}>
                {s.state === 'done' ? <Check className="h-3 w-3 text-white" strokeWidth={3} aria-hidden="true" /> : s.state === 'now' ? <span className="h-2 w-2 rounded-full bg-white" /> : null}
              </span>
              {i < STEPS.length - 1 ? <span className={`mt-1 min-h-[22px] w-0.5 flex-1 ${s.state === 'done' ? 'bg-good' : 'bg-line'}`} /> : null}
            </span>
            <span className="pb-3.5">
              <span className={`block text-[15px] font-medium ${s.state === 'next' ? 'text-muted' : ''}`}>{s.title}</span>
              {s.sub ? <span className="text-xs text-muted">{s.sub}</span> : null}
            </span>
          </li>
        ))}
      </ol>
      <div className="flex gap-2.5">
        <Button variant="secondary" className="h-12 flex-1">Add a photo</Button>
        <Button variant="secondary" className="h-12 flex-1">Message AMA</Button>
      </div>
      <Note>We send you an SMS at each step. Sample report.</Note>
    </CitizenPage>
  );
}
