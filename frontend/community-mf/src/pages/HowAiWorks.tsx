import React from 'react';
import { ButtonLink, CitizenPage } from '@smartcity/design';

const STEPS = [
  ['It reads the city', 'Sensors, cameras that only count, and your reports. Never your name.'],
  ['It picks a change', 'For example, more green time where queues are longest.'],
  ['It checks the rules', "Safety rules from the AMA, then your neighbourhood's votes."],
  ['A person signs off big changes', 'Small ones happen alone and are logged.'],
  ['Everything is public', 'Each change and its reason goes into open data that night.'],
];

export function HowAiWorks(): React.ReactElement {
  return (
    <CitizenPage title="How the AI decides" back={{ to: '/community', label: 'Back to have your say' }}>
      <p className="text-[17px] font-medium">The AI suggests and adjusts. People set its limits, and can always undo it.</p>
      <ol className="flex flex-col gap-3">
        {STEPS.map(([t, s], i) => (
          <li key={t} className="flex gap-3.5 rounded-[20px] bg-raised p-4">
            <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-semibold text-white">{i + 1}</span>
            <span className="flex flex-col">
              <span className="text-[15px] font-medium">{t}</span>
              <span className="text-[13px] text-muted">{s}</span>
            </span>
          </li>
        ))}
      </ol>
      <ButtonLink to="/community/challenge" className="h-12">Question a decision</ButtonLink>
      <ButtonLink to="/community/neighbourhood" variant="secondary" className="h-12">See every rule</ButtonLink>
      <ButtonLink to="/opendata/dataset" variant="secondary" className="h-12">See the AI decision log</ButtonLink>
    </CitizenPage>
  );
}
