import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError, BrandLogo, Button, Callout, CitizenPage, Field, inputClass, postJson } from '@smartcity/design';

const AREAS = ['East Legon', 'Madina', 'Osu', 'Makola', 'Jamestown', 'Nima'];

interface OtpChallengeResponse {
  challengeId: string;
  maskedPhone: string;
  role: string;
  live: boolean;
  devCode: string | null;
}

interface AuthSessionResponse {
  authenticated: boolean;
  sessionToken: string;
  role: string;
  maskedPhone: string;
}

/** Real passwordless SMS OTP sign-in for residents (backed by /api/v1/auth/otp/* & MesoraBlocks). */
export function SignIn(): React.ReactElement {
  const navigate = useNavigate();
  const [phone, setPhone] = useState('');
  const [challenge, setChallenge] = useState<OtpChallengeResponse | null>(null);
  const [code, setCode] = useState('');
  const [area, setArea] = useState('East Legon');
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const normalizedPhone = phone.replace(/[\s-]/g, '');
  const phoneOk = /^0?[25]\d{8}$/.test(normalizedPhone);

  const requestCode = async (): Promise<void> => {
    setBusy(true);
    setError(null);
    try {
      const fullPhone = normalizedPhone.startsWith('0') ? normalizedPhone : `0${normalizedPhone}`;
      const res = await postJson<OtpChallengeResponse>('/api/v1/auth/otp/request', {
        phone: fullPhone,
        role: 'CITIZEN',
      });
      setChallenge(res);
      setCode('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send SMS code right now.');
    } finally {
      setBusy(false);
    }
  };

  const verifyCode = async (): Promise<void> => {
    if (!challenge) return;
    setBusy(true);
    setError(null);
    try {
      const session = await postJson<AuthSessionResponse>('/api/v1/auth/otp/verify', {
        challengeId: challenge.challengeId,
        code: code.trim(),
      });
      window.localStorage.setItem('smartcity.sessionToken', session.sessionToken);
      window.localStorage.setItem('smartcity.sessionPhone', session.maskedPhone);
      window.localStorage.setItem('smartcity.residentArea', area);
      navigate('/citizen');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Verification failed. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <CitizenPage title="Sign in" layout="narrow" back={{ to: '/citizen/welcome', label: 'Back' }} aside={<SignInAside />}>
      <p className="text-center text-sm text-muted">Just your phone number. No password to remember.</p>
      <Field label="Phone number">
        <div className="flex gap-2">
          <span className={`${inputClass} flex items-center`}>+233</span>
          <input
            className={`${inputClass} flex-1`}
            inputMode="tel"
            autoComplete="tel-national"
            placeholder="55 667 9339"
            value={phone}
            disabled={busy}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>
      </Field>
      {challenge ? (
        <Field
          label={`Code we sent by SMS to ${challenge.maskedPhone}`}
          hint={challenge.devCode ? `Dev log-only code: ${challenge.devCode}` : 'Valid for 5 minutes.'}
        >
          <input
            className={`${inputClass} tracking-[0.5em]`}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            disabled={busy}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
          />
        </Field>
      ) : (
        <Button variant="secondary" disabled={!phoneOk || busy} onClick={() => void requestCode()}>
          {busy ? 'Sending code...' : 'Send me a code'}
        </Button>
      )}
      {error ? <Callout tone="act">{error}</Callout> : null}
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">Where you live, for your area&apos;s updates</legend>
        <div className="flex flex-wrap gap-2">
          {AREAS.map((a) => (
            <button
              key={a}
              type="button"
              aria-pressed={area === a}
              onClick={() => setArea(a)}
              className={`rounded-full border px-3.5 py-2 text-sm ${area === a ? 'border-brand bg-brand-tint font-medium text-brand-dark' : 'border-line hover:bg-raised'}`}
            >
              {a}
            </button>
          ))}
        </div>
      </fieldset>
      <label className="flex items-start gap-3 text-sm text-muted">
        <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-6 w-6 shrink-0 accent-brand" />
        <span>I agree to the privacy terms. My number is never shared or published.</span>
      </label>
      <Button className="h-14 text-base" disabled={!(challenge && code.length === 6 && agree) || busy} onClick={() => void verifyCode()}>
        {busy ? 'Verifying...' : 'Continue'}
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
      <p className="relative text-xs text-hero-muted">No password. We text you a 6-digit code via MesoraBlocks each time you sign in.</p>
    </section>
  );
}
