import React from 'react';
import { Check } from 'lucide-react';
import { ButtonLink, Chip, CitizenPage } from '@smartcity/design';

const STEPS = [
  'Residents voted 1 to 15 November',
  'AMA Transport agreed in public 22 November, signed by Kwesi Boateng',
  "The AI's limit was changed 25 November, at all 8 pilot junctions",
];

export function YourInputResult(): React.ReactElement {
  return (
    <CitizenPage title="What your input changed" back={{ to: '/community', label: 'Back to have your say' }}>
      <section className="relative overflow-hidden rounded-card bg-hero p-5 text-white">
        <p className="text-[13px] text-hero-muted">Decided 22 November · you voted yes</p>
        <p className="mt-2 text-[22px] font-semibold leading-tight">Pedestrians always get at least 20 seconds to cross</p>
        <p className="mt-1 text-[13px] text-hero-text">68% yes · 2,310 votes from 8 areas</p>
      </section>
      <h2 className="text-[15px] font-medium">From your vote to the AI</h2>
      <ol className="flex flex-col gap-3">
        {STEPS.map((s) => (
          <li key={s} className="flex items-start gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-good"><Check className="h-3 w-3 text-white" strokeWidth={3} aria-hidden="true" /></span>
            <span className="text-[15px]">{s}</span>
          </li>
        ))}
      </ol>
      <div className="flex flex-col items-center gap-1 rounded-[20px] bg-good-bg p-5 text-center text-good">
        <span className="text-[40px] font-semibold leading-none">31 times</span>
        <span className="text-[13px]">the AI wanted to give a crossing less than 20 seconds since then, and your rule stopped it.</span>
      </div>
      <ButtonLink to="/opendata/dataset" variant="secondary" className="h-12">See them in the decision log</ButtonLink>
      <h2 className="text-[15px] font-medium">Other decisions</h2>
      <div className="divide-y divide-line rounded-[20px] border border-line px-4">
        <div className="flex items-center justify-between py-3 text-[15px]">Bins near schools emptied first <Chip tone="good">Live</Chip></div>
        <div className="flex items-center justify-between py-3 text-[15px]">No AI power cuts to clinics <Chip tone="good">Live</Chip></div>
      </div>
    </CitizenPage>
  );
}
