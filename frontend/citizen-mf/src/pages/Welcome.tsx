import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { BrandLogoStacked, ButtonLink } from '@smartcity/design';

const LANGUAGES = ['English', 'Twi', 'Ga', 'Ewe', 'Hausa'];

export function Welcome(): React.ReactElement {
  const [lang, setLang] = useState('English');
  return (
    // Phones: one column. Laptops: the brand panel on the left and the words and choices on the right.
    <div className="mx-auto flex w-full max-w-[440px] flex-col gap-5 pt-4 text-ink lg:grid lg:max-w-[1040px] lg:grid-cols-2 lg:items-center lg:gap-12 lg:pt-10">
      <div className="relative mx-auto flex h-56 w-full items-center justify-center overflow-hidden rounded-card bg-brand-tint lg:h-[480px]">
        <span aria-hidden="true" className="absolute -right-8 -top-10 h-40 w-40 rounded-full bg-[rgba(0,102,255,0.12)] lg:h-64 lg:w-64" />
        <BrandLogoStacked className="relative h-36 w-auto lg:h-48" />
      </div>
      <div className="flex flex-col gap-5">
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
      <Link to="/citizen" className="text-center text-sm font-medium text-brand-dark">
        I already have an account
      </Link>
      </div>
    </div>
  );
}
