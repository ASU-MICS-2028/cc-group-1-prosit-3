import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, CitizenPage, Field, inputClass } from '@smartcity/design';

const AREAS = ['East Legon', 'Madina', 'Osu', 'Makola', 'Jamestown', 'Nima'];

/** Phone-number sign-in by SMS code. Prototype: no code is really sent. */
export function SignIn(): React.ReactElement {
  const navigate = useNavigate();
  const [phone, setPhone] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState('');
  const [area, setArea] = useState('East Legon');
  const [agree, setAgree] = useState(false);
  const phoneOk = /^0?\d{9}$/.test(phone.replace(/\s/g, ''));

  return (
    <CitizenPage title="Sign in" layout="narrow" back={{ to: '/citizen/welcome', label: 'Back' }}>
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
          {AREAS.map((a) => (
            <button key={a} type="button" aria-pressed={area === a} onClick={() => setArea(a)} className={`rounded-full border px-3.5 py-2 text-sm ${area === a ? 'border-brand bg-brand-tint font-medium text-brand-dark' : 'border-line hover:bg-raised'}`}>
              {a}
            </button>
          ))}
        </div>
      </fieldset>
      <label className="flex items-start gap-3 text-sm text-muted">
        <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-6 w-6 shrink-0 accent-brand" />
        <span>I agree to the privacy terms. My number is never shared or published.</span>
      </label>
      <Button className="h-14 text-base" disabled={!(codeSent && code.length === 6 && agree)} onClick={() => navigate('/citizen')}>
        Continue
      </Button>
    </CitizenPage>
  );
}
