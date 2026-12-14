import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BrandLogo, Button, CitizenPage, Field, PILOT_ZONES, getArea, inputClass, setArea as saveArea, zoneName } from '@smartcity/design';

/** Phone-number sign-in by SMS code. Prototype: no code is really sent. */
export function SignIn(): React.ReactElement {
  const navigate = useNavigate();
  const [phone, setPhone] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState('');
  const [area, setArea] = useState(getArea);
  const [agree, setAgree] = useState(false);
  const phoneOk = /^0?\d{9}$/.test(phone.replace(/\s/g, ''));

  return (
    <CitizenPage title="Sign in" layout="narrow" back={{ to: '/citizen/welcome', label: 'Back' }} aside={<SignInAside />}>
      <p className="text-center text-sm text-muted">Just your phone number. No password to remember.</p>
      <Field label="Phone number">
        <div className="flex gap-2">
          <span className={`${inputClass} flex items-center`}>+233</span>
          <input className={`${inputClass} flex-1`} inputMode="tel" autoComplete="tel-national" placeholder="24 123 4567" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
      </Field>
      {codeSent ? (
        <Field label="Code we sent by SMS" hint="Prototype: any 6 digits work.">
          <input className={`${inputClass} tracking-[0.5em]`} inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
        </Field>
      ) : (
        <Button variant="secondary" disabled={!phoneOk} onClick={() => setCodeSent(true)}>
          Send me a code
        </Button>
      )}
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">Where you live, for your area&apos;s updates</legend>
        <div className="flex flex-wrap gap-2">
          {PILOT_ZONES.map((a) => (
            <button key={a} type="button" aria-pressed={area === a} onClick={() => setArea(a)} className={`rounded-full border px-3.5 py-2 text-sm ${area === a ? 'border-brand bg-brand-tint font-medium text-brand-dark' : 'border-line hover:bg-raised'}`}>
              {zoneName(a)}
            </button>
          ))}
        </div>
      </fieldset>
      <label className="flex items-start gap-3 text-sm text-muted">
        <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-6 w-6 shrink-0 accent-brand" />
        <span>I agree to the privacy terms. My number is never shared or published.</span>
      </label>
      <Button className="h-14 text-base" disabled={!(codeSent && code.length === 6 && agree)} onClick={() => { saveArea(area); navigate('/citizen'); }}>
        Continue
      </Button>
    </CitizenPage>
  );
}

/** Laptops: the brand panel beside the form (navy hero with the reverse logo, as the brand kit asks). */
function SignInAside(): React.ReactElement {
  return (
    <section className="relative flex flex-col gap-5 overflow-hidden rounded-card bg-hero p-8 text-white">
      <span aria-hidden="true" className="absolute -right-12 -top-16 h-48 w-48 rounded-full bg-[#1D3F8F]" />
      <BrandLogo tone="reverse" className="relative h-11 w-auto self-start" />
      <h2 className="relative text-[22px] font-semibold leading-snug">Your part of Accra, on any screen</h2>
      <ul className="relative flex flex-col gap-3 text-sm text-hero-text">
        <li>See your area&apos;s air, bins, power and water, live.</li>
        <li>Report a problem with one photo and follow it to fixed.</li>
        <li>Vote on the limits the city&apos;s AI must follow.</li>
      </ul>
      <p className="relative text-xs text-hero-muted">No password. We text you a code each time you sign in.</p>
    </section>
  );
}
