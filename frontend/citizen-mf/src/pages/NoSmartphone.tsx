import React from 'react';
import { CitizenPage, Note } from '@smartcity/design';

const MENU = ['1. Report a problem', '2. Flood and air alerts', '3. Check my report', '4. Pay a bill (MoMo)', '5. Vote in my area', '6. Language', '0. Help'];
const SMS = [
  'AMA: Report 2481 received. Blocked drain, Boundary Rd. Crew booked tomorrow 8-11am. Reply STOP to end.',
  'FLOOD WARNING Odawna: heavy rain from 2pm. Move off low roads. Shelter: Accra Academy.',
];

export function NoSmartphone(): React.ReactElement {
  return (
    <CitizenPage title="No smartphone?" back={{ to: '/citizen/me', label: 'Back' }}>
      <h2 className="text-[26px] font-semibold leading-tight">Dial *920*11#</h2>
      <p className="text-[15px] text-muted">The same services by USSD and SMS on any phone, free, in English, Twi, Ga, Ewe and Hausa.</p>
      <figure aria-label="What the USSD menu looks like on a basic phone" className="mx-auto w-64 rounded-[32px] bg-hero p-4">
        <div className="rounded-xl bg-[#C9D8C5] p-3 font-mono text-[13px] leading-5 text-[#1E1E2D]">
          <p className="font-semibold">SmartCity Accra</p>
          {MENU.map((m) => <p key={m}>{m}</p>)}
          <p className="mt-1">Reply: 1</p>
        </div>
        <div aria-hidden="true" className="mt-3 grid grid-cols-3 gap-2">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'].map((k) => (
            <span key={k} className="rounded-lg bg-hero-raised py-1.5 text-center text-sm text-white">{k}</span>
          ))}
        </div>
      </figure>
      <h2 className="text-[15px] font-medium">What comes back by SMS</h2>
      {SMS.map((s) => (
        <p key={s} className="rounded-[18px] rounded-bl-md bg-raised p-3.5 text-[13px]">{s}</p>
      ))}
      <Note>Sample messages. Voice calls in local languages for people who cannot read SMS.</Note>
    </CitizenPage>
  );
}
