import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { BrandLogo } from '@smartcity/design/src/brand';
import type { IRoleMeta, UserRole } from '@/types';

/**
 * Sign-in for the prototype. Real accounts will come from the AMA's identity provider; until
 * then a person picks the role they want to see, and the shell asks the registry for that
 * role's apps exactly as it would after a real sign-in.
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
  return (
    <div className="flex min-h-screen flex-wrap bg-white font-sans text-ink">
      <section className="relative flex min-h-[320px] flex-[1_1_480px] flex-col justify-between overflow-hidden bg-hero p-10 text-white sm:p-14">
        <span aria-hidden="true" className="pointer-events-none absolute -right-40 -top-40 h-[520px] w-[520px] rounded-full bg-[rgba(0,102,255,0.3)]" />
        <BrandLogo tone="reverse" className="relative h-12 w-auto self-start" />
        <div className="relative flex max-w-[460px] flex-col gap-3.5">
          <p className="text-[34px] font-semibold leading-[44px]">The city&apos;s live picture, for the people who run it and live in it.</p>
          <p className="text-[15px] text-hero-text">
            What you can see and approve depends on your role. Every sign-in and every approval is logged.
          </p>
        </div>
        <p className="relative text-[13px] text-hero-muted">Prototype: choose a role to see its apps.</p>
      </section>
      <main className="flex flex-[1_1_480px] items-center justify-center p-10 sm:p-14">
        <div className="flex w-full max-w-[440px] flex-col gap-4">
          <h1 className="text-[26px] font-semibold">Sign in as</h1>
          <ul className="flex flex-col gap-2">
            {roles.map((r) => (
              <li key={r.role}>
                <button
                  type="button"
                  onClick={() => onChoose(r.role)}
                  aria-current={r.role === current ? 'true' : undefined}
                  className={`flex w-full items-center gap-3 rounded-[18px] border px-4 py-3 text-left transition-colors ${
                    r.role === current ? 'border-brand bg-brand-tint' : 'border-line hover:bg-raised'
                  }`}
                >
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-[15px] font-medium">{r.label}</span>
                    <span className="text-xs text-muted">{r.agency}</span>
                  </span>
                  <ChevronRight className="h-[18px] w-[18px] text-muted" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
          <Link to="/" className="text-center text-sm text-brand-dark hover:text-brand-dark">
            Back
          </Link>
        </div>
      </main>
    </div>
  );
}
