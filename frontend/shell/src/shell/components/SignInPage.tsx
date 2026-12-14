import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronRight, Eye, Lock, Smartphone } from 'lucide-react';
import { BrandLogo } from '@smartcity/design/src/brand';
import { ALL_ROLES } from '@modules/access';
import { resolveApiBaseUrl, type IAuthSession } from '@modules/session';
import type { IRoleMeta, UserRole } from '@/types';

interface OtpChallenge {
  challengeId: string;
  maskedPhone: string;
  role: UserRole;
  live: boolean;
  devCode: string | null;
}

/** Residents and businesses sign themselves up. Staff numbers have to be added by a City Executive first. */
const PUBLIC_ROLES: UserRole[] = ['CITIZEN', 'BUSINESS_OWNER'];
const publicRoles = ALL_ROLES.filter((r) => PUBLIC_ROLES.includes(r.role));
const staffRoles = ALL_ROLES.filter((r) => !PUBLIC_ROLES.includes(r.role));

/** Strips +233 / leading 0 and non-digits, keeping at most 9 local Ghana digits. */
const cleanGhanaLocal = (raw: string): string => {
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('233') && digits.length > 9) {
    digits = digits.slice(3);
  }
  if (digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  return digits.slice(0, 9);
};

const formatGhanaLocal = (digits: string): string => {
  if (digits.length <= 2) return digits;
  if (digits.length <= 5) return `${digits.slice(0, 2)} ${digits.slice(2)}`;
  return `${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5)}`;
};

const getPhoneValidation = (digits: string): { valid: boolean; message: string | null; isError: boolean } => {
  if (digits.length === 0) return { valid: false, message: null, isError: false };
  if (digits[0] !== '2' && digits[0] !== '5') {
    return { valid: false, message: 'Ghana mobile numbers start with 2 or 5 after +233 (e.g. 24, 55, 20, 50, 27).', isError: true };
  }
  if (digits.length < 9) {
    const remaining = 9 - digits.length;
    return { valid: false, message: `Enter ${remaining} more ${remaining === 1 ? 'digit' : 'digits'} (${digits.length}/9).`, isError: false };
  }
  return { valid: true, message: `Valid Ghana mobile: +233 ${formatGhanaLocal(digits)}`, isError: false };
};

const getPhoneHintClass = (check: { valid: boolean; isError: boolean }): string => {
  if (check.isError) return 'text-xs font-medium text-act';
  if (check.valid) return 'text-xs font-medium text-good';
  return 'text-xs text-muted';
};

const resolveApiBase = resolveApiBaseUrl;

/**
 * Passwordless SMS OTP sign-in. Residents and businesses sign up with any Ghanaian number; city staff roles
 * only work for numbers a City Executive has added, and the server checks that before it sends a code.
 * Every OTP request and verification is logged to the backend AuditLogs.
 */
export function SignInPage({
  canReturnToApp = false,
  onAuthenticated,
}: {
  canReturnToApp?: boolean;
  onAuthenticated: (session: IAuthSession) => void;
}): React.ReactElement {
  const [selectedRole, setSelectedRole] = useState<UserRole>('CITIZEN');
  const [phoneDigits, setPhoneDigits] = useState('');
  const [challenge, setChallenge] = useState<OtpChallenge | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const phoneCheck = getPhoneValidation(phoneDigits);
  const phoneOk = phoneCheck.valid;

  const handleRequestOtp = async (): Promise<void> => {
    if (!phoneOk) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${resolveApiBase()}/api/v1/auth/otp/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ phone: `+233${phoneDigits}`, role: selectedRole }),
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
      const data = (await res.json()) as IAuthSession & { error?: string };
      if (!res.ok) {
        setError(data.error ?? `Verification failed (HTTP ${res.status}).`);
      } else {
        onAuthenticated(data);
      }
    } catch {
      setError('Could not verify code with the server.');
    } finally {
      setBusy(false);
    }
  };

  // A read-only look at the selected role's screens, issued by the server. It can't change anything.
  const handleDemoPreview = async (): Promise<void> => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${resolveApiBase()}/api/v1/auth/preview`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ role: selectedRole }),
      });
      const data = (await res.json()) as IAuthSession & { error?: string };
      if (!res.ok) {
        setError(data.error ?? `The demo preview is not available (HTTP ${res.status}).`);
      } else {
        onAuthenticated(data);
      }
    } catch {
      setError('Could not reach the authentication server.');
    } finally {
      setBusy(false);
    }
  };

  const pickRole = (role: UserRole): void => {
    setSelectedRole(role);
    setChallenge(null);
    setError(null);
  };

  const roleButton = (r: IRoleMeta): React.ReactElement => (
    <li key={r.role}>
      <button
        type="button"
        onClick={() => pickRole(r.role)}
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
  );

  const staffPicked = !PUBLIC_ROLES.includes(selectedRole);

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
            <div
              className={`flex items-center overflow-hidden rounded-[14px] border bg-white focus-within:border-brand ${
                phoneCheck.isError ? 'border-act' : 'border-line'
              }`}
            >
              <span className="flex items-center gap-1.5 border-r border-line bg-raised px-3 py-2.5 font-mono text-sm font-semibold text-ink">
                <Smartphone className="h-4 w-4 text-muted" aria-hidden="true" />
                +233
              </span>
              <input
                id="signin-phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                maxLength={11}
                placeholder="** *** ****"
                value={formatGhanaLocal(phoneDigits)}
                disabled={busy}
                onChange={(e) => {
                  setPhoneDigits(cleanGhanaLocal(e.target.value));
                  setChallenge(null);
                  setCode('');
                  setError(null);
                }}
                className="w-full bg-transparent px-3 py-2.5 font-mono text-sm text-ink focus:outline-none"
              />
            </div>
            {phoneCheck.message ? (
              <p className={getPhoneHintClass(phoneCheck)}>{phoneCheck.message}</p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-ink">I am signing in as</span>
            <ul className="grid grid-cols-1 gap-1.5" aria-label="Residents and businesses">
              {publicRoles.map(roleButton)}
            </ul>
            <details className="group mt-1" open={staffPicked}>
              <summary className="cursor-pointer list-none rounded-[14px] px-1 py-1.5 text-[13px] font-medium text-brand-dark hover:underline">
                City staff sign-in
              </summary>
              <p className="px-1 pb-2 text-xs text-muted">
                Only numbers your City Executive has added can sign in as staff.
              </p>
              <ul className="grid max-h-[240px] grid-cols-1 gap-1.5 overflow-y-auto pr-1" aria-label="City staff">
                {staffRoles.map(roleButton)}
              </ul>
            </details>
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
            {canReturnToApp ? (
              <Link to="/" className="text-brand-dark hover:underline">
                Back to app
              </Link>
            ) : (
              <span />
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleDemoPreview()}
              title="Opens the selected role's screens read-only. Nothing can be changed."
              className="inline-flex items-center gap-1 text-muted underline hover:text-ink disabled:opacity-50"
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              Read-only demo preview
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
