import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ButtonLink } from '@smartcity/design';

const LANGUAGES = ['English', 'Twi', 'Ga', 'Ewe', 'Hausa'];

export function Welcome(): React.ReactElement {
  const [lang, setLang] = useState('English');
  return (
    <div className="mx-auto flex w-full max-w-[440px] flex-col gap-5 pt-4 text-ink">
      <div aria-hidden="true" className="relative mx-auto h-56 w-full overflow-hidden rounded-card bg-brand-tint">
        <span className="absolute -right-8 -top-10 h-40 w-40 rounded-full bg-[rgba(0,102,255,0.18)]" />
        <span className="absolute bottom-0 left-8 h-24 w-16 rounded-t-xl bg-brand" />
        <span className="absolute bottom-0 left-28 h-36 w-20 rounded-t-xl bg-hero" />
        <span className="absolute bottom-0 left-52 h-28 w-16 rounded-t-xl bg-brand-soft" />
        <span className="absolute bottom-0 right-8 h-20 w-14 rounded-t-xl bg-brand-dark" />
      </div>
      <h1 className="text-[28px] font-semibold leading-tight">Your part of Accra, in your pocket</h1>
      <p className="text-[15px] text-muted">See your area&apos;s air, bins, power and water, report problems, and have a say in how the city&apos;s AI makes decisions.</p>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">Choose your language</legend>
        <div className="flex flex-wrap gap-2">
          {LANGUAGES.map((l) => (
            <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)} className={`rounded-full border px-4 py-2 text-sm ${lang === l ? 'border-brand bg-brand-tint font-medium text-brand-dark' : 'border-line hover:bg-raised'}`}>
              {l}
            </button>
          ))}
        </div>
      </fieldset>
      <ButtonLink to="/citizen/sign-in" className="h-14 text-base">
        Get started
      </ButtonLink>
      <Link to="/citizen" className="text-center text-sm font-medium text-brand">
        I already have an account
      </Link>
    </div>
  );
}
