import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronRight, Lock, Smartphone } from 'lucide-react';
import { BrandLogo } from '@smartcity/design/src/brand';
import type { IRoleMeta, UserRole } from '@/types';

interface OtpChallenge {
  challengeId: string;
  maskedPhone: string;
  role: UserRole;
  live: boolean;
  devCode: string | null;
}

interface AuthSession {
  authenticated: boolean;
  sessionToken: string;
  role: UserRole;
  defaultPath: string;
  maskedPhone: string;
}

const resolveApiBase = (): string => {
  const win = window as unknown as { __SMARTCITY_API_URL__?: string };
  if (win.__SMARTCITY_API_URL__) {
    return win.__SMARTCITY_API_URL__.replace(/\/$/, '');
  }
  if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
    return 'http://localhost:8000';
  }
  return '';
};

/**
 * Passwordless SMS OTP sign-in for all 7 SmartCity Accra roles (powered by MesoraBlocks SMS).
 * Every OTP request and verification is logged to the backend AuditLogs.
 */
export function SignInPage({
  roles,
  current,
  onChoose,
}: {
  roles: readonly IRoleMeta[];
  current: UserRole;
  onChoose: (role: UserRole) => void;
}): React.ReactElement {
  const [selectedRole, setSelectedRole] = useState<UserRole>(current);
  const [phone, setPhone] = useState('');
  const [challenge, setChallenge] = useState<OtpChallenge | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const phoneOk = /^(\+?233|0)?[25]\d{8}$/.test(phone.replace(/[\s-]/g, ''));

  const handleRequestOtp = async (): Promise<void> => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${resolveApiBase()}/api/v1/auth/otp/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ phone: phone.trim(), role: selectedRole }),
      });
      const data = (await res.json()) as OtpChallenge & { error?: string };
      if (!res.ok) {
        setError(data.error ?? `Could not send code (HTTP ${res.status}).`);
      } else {
        setChallenge(data);
        setCode('');
      }
    } catch {
      setError('Could not reach the authentication server.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (): Promise<void> => {
    if (!challenge) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${resolveApiBase()}/api/v1/auth/otp/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ challengeId: challenge.challengeId, code: code.trim() }),
      });
      const data = (await res.json()) as AuthSession & { error?: string };
      if (!res.ok) {
        setError(data.error ?? `Verification failed (HTTP ${res.status}).`);
      } else {
        window.localStorage.setItem('smartcity.sessionToken', data.sessionToken);
        window.localStorage.setItem('smartcity.sessionPhone', data.maskedPhone);
        onChoose(data.role);
      }
    } catch {
      setError('Could not verify code with the server.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-wrap bg-white font-sans text-ink">
      <section className="relative flex min-h-[320px] flex-[1_1_480px] flex-col justify-between overflow-hidden bg-hero p-10 text-white sm:p-14">
        <span aria-hidden="true" className="pointer-events-none absolute -right-40 -top-40 h-[520px] w-[520px] rounded-full bg-[rgba(0,102,255,0.3)]" />
        <BrandLogo tone="reverse" className="relative h-12 w-auto self-start" />
        <div className="relative flex max-w-[460px] flex-col gap-3.5">
          <p className="text-[34px] font-semibold leading-[44px]">The city&apos;s live picture, for the people who run it and live in it.</p>
          <p className="text-[15px] text-hero-text">
            Passwordless SMS authentication protects every agency and resident account. Every sign-in and approval is logged.
          </p>
        </div>
        <p className="relative text-[13px] text-hero-muted">Secured with 6-digit SMS OTP · 5-minute expiry · 5-attempt lockout</p>
      </section>
      <main className="flex flex-[1_1_480px] items-center justify-center p-8 sm:p-14">
        <div className="flex w-full max-w-[440px] flex-col gap-4">
          <h1 className="text-[26px] font-semibold">Sign in with SMS</h1>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="signin-phone" className="text-sm font-medium text-ink">
              Ghanaian mobile number
            </label>
            <div className="flex items-center gap-2 rounded-[14px] border border-line bg-white px-3 py-2.5 focus-within:border-brand">
              <Smartphone className="h-4 w-4 text-muted" aria-hidden="true" />
              <input
                id="signin-phone"
                type="tel"
                inputMode="tel"
                placeholder="+233 55 667 9339 or 024 123 4567"
                value={phone}
                disabled={busy}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full bg-transparent text-sm text-ink focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-ink">Role</span>
            <ul className="grid max-h-[240px] grid-cols-1 gap-1.5 overflow-y-auto pr-1">
              {roles.map((r) => (
                <li key={r.role}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedRole(r.role);
                      setChallenge(null);
                      setError(null);
                    }}
                    aria-current={r.role === selectedRole ? 'true' : undefined}
                    className={`flex w-full items-center gap-3 rounded-[14px] border px-3.5 py-2.5 text-left transition-colors ${
                      r.role === selectedRole ? 'border-brand bg-brand-tint' : 'border-line hover:bg-raised'
                    }`}
                  >
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-sm font-medium">{r.label}</span>
                      <span className="text-xs text-muted">{r.agency}</span>
                    </span>
                    {r.role === selectedRole ? (
                      <Check className="h-4 w-4 text-brand-dark" aria-hidden="true" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-muted" aria-hidden="true" />
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {challenge ? (
            <div className="flex flex-col gap-2.5 rounded-[16px] border border-brand/30 bg-brand-tint/40 p-4">
              <div className="flex items-center gap-2 text-xs font-medium text-brand-dark">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                Code sent to {challenge.maskedPhone}
              </div>
              {challenge.devCode ? (
                <p className="font-mono text-xs text-muted">
                  Dev log-only code: <strong className="text-ink">{challenge.devCode}</strong>
                </p>
              ) : null}
              <input
                aria-label="6-digit SMS code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="Enter 6-digit code"
                value={code}
                disabled={busy}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                className="w-full rounded-[12px] border border-line bg-white px-3.5 py-2.5 text-center font-mono text-lg tracking-[0.4em] text-ink focus:border-brand focus:outline-none"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy || code.length !== 6}
                  onClick={() => void handleVerifyOtp()}
                  className="flex-1 rounded-btn bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
                >
                  {busy ? 'Verifying...' : 'Verify & Sign in'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleRequestOtp()}
                  className="rounded-btn border border-line bg-white px-3 py-2.5 text-xs font-medium text-ink hover:bg-raised"
                >
                  Resend
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              disabled={busy || !phoneOk}
              onClick={() => void handleRequestOtp()}
              className="w-full rounded-btn bg-brand px-4 py-3 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
            >
              {busy ? 'Sending SMS code...' : 'Send SMS code'}
            </button>
          )}

          {error ? (
            <p role="alert" className="rounded-[12px] border border-act/30 bg-act-bg px-3.5 py-2.5 text-xs font-medium text-act">
              {error}
            </p>
          ) : null}

          <div className="flex items-center justify-between pt-1 text-xs text-muted">
            <Link to="/" className="text-brand-dark hover:underline">
              Back to app
            </Link>
            <button
              type="button"
              onClick={() => onChoose(selectedRole)}
              className="text-muted underline hover:text-ink"
            >
              Demo preview without SMS
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
