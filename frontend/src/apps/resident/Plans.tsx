import { ArrowLeft, Check, Truck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { smartCityApi } from '../../api/smartCityApi';
import { DemoTag, Done, Note, OfflineBanner, Round, Sheet } from '../../components/ui';
import { fmtDay, fmtGhs, fmtPhone, isGhanaMobile } from '../../lib/format';
import { ZONES, type Tier } from '../../lib/names';
import { href } from '../../lib/router';
import { useConnection, useForcedState } from '../../lib/runtime';
import { OUTSIDE_PILOT, useProfile } from './profile';

/** Prices match the API's fee table (EfSmartCityStore: basic 45, household 85, commercial 180). */
export const PLANS: {
  tier: Tier;
  name: string;
  price: number;
  about: string;
  includes: string[];
}[] = [
  {
    tier: 'basic',
    name: 'Community',
    price: 45,
    about:
      'Subsidised for compound houses and informal settlements. Shared bin, collected twice a week.',
    includes: [
      'Shared bin for up to 6 households',
      'Collected twice a week',
      'Pay as a group or alone',
    ],
  },
  {
    tier: 'household_247',
    name: 'Home, 24/7',
    price: 85,
    about: "Your own bin with a fill sensor. Collected when it's nearly full, any day.",
    includes: [
      'One bin with a sensor',
      'Collected before it overflows',
      'Text when a truck is on the way',
    ],
  },
  {
    tier: 'commercial_247',
    name: 'Business, 24/7',
    price: 180,
    about:
      'A bigger bin for shops, chop bars and offices. Collected when nearly full, up to every day.',
    includes: [
      '240-litre bin with a sensor',
      'Up to daily collection',
      'Monthly receipt for your books',
    ],
  },
];

const NETWORKS = ['MTN MoMo', 'Telecel Cash', 'AirtelTigo Money'] as const;
type Network = (typeof NETWORKS)[number];
type PayState = 'form' | 'waiting' | 'success' | 'failed';

/** How long the phone prompt waits for a PIN. */
const PROMPT_SECONDS = 120;
/** In the demo the prompt is approved after this long. */
const DEMO_APPROVE_MS = 4000;

function PaySheet({ plan, onClose }: { plan: (typeof PLANS)[number]; onClose: () => void }) {
  const [profile, setProfile] = useProfile();
  const { online } = useConnection();
  const forced = useForcedState();
  const [network, setNetwork] = useState<Network>('MTN MoMo');
  const [phone, setPhone] = useState(fmtPhone(profile.phone));
  const [touched, setTouched] = useState(false);
  const [state, setState] = useState<PayState>('form');
  const [left, setLeft] = useState(PROMPT_SECONDS);
  const [failReason, setFailReason] = useState('');
  const cancelled = useRef(false);
  const valid = isGhanaMobile(phone);

  useEffect(() => {
    if (state !== 'waiting') return;
    cancelled.current = false;
    setLeft(PROMPT_SECONDS);
    const tick = window.setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    const approve = window.setTimeout(async () => {
      if (cancelled.current) return;
      if (forced === 'error') {
        setFailReason('The prompt expired before it was approved. No money was taken.');
        setState('failed');
        return;
      }
      try {
        const sub = await smartCityApi.createSubscription({
          subscriberName: 'Resident',
          phoneNumber: phone.replace(/\D/g, ''),
          zoneId: profile.zoneId && ZONES[profile.zoneId] ? profile.zoneId : 'EAST_LEGON',
          tier: plan.tier,
          paymentMethod: `${network} (demo)`,
        });
        setProfile({ subscriptionId: sub.subscriptionId, phone: phone.replace(/\D/g, '') });
        setState('success');
      } catch {
        setFailReason("We couldn't reach the payment service. No money was taken.");
        setState('failed');
      }
    }, DEMO_APPROVE_MS);
    return () => {
      window.clearInterval(tick);
      window.clearTimeout(approve);
    };
  }, [state, forced, network, phone, plan.tier, profile.zoneId, setProfile]);

  const summary = (
    <div className="card row sp" style={{ padding: '12px 16px', boxShadow: 'none' }}>
      <span className="col">
        <span className="p-body" style={{ fontWeight: 500 }}>
          {plan.name} plan
        </span>
        <span className="p-caption t2">Paid monthly</span>
      </span>
      <span className="p-section">{fmtGhs(plan.price)}</span>
    </div>
  );
  const next = new Date();
  next.setMonth(next.getMonth() + 1);
  const first = new Date();
  first.setDate(first.getDate() + 2);

  return (
    <Sheet
      title="Pay with mobile money"
      label="Pay with mobile money"
      onClose={state === 'waiting' ? undefined : onClose}
    >
      <span>
        <DemoTag>Demo: no real money moves</DemoTag>
      </span>
      {state === 'form' && (
        <>
          {summary}
          {!online && (
            <Note tone="warn">
              Paying needs a connection. Your plan choice is saved; pay when you&apos;re back
              online.
            </Note>
          )}
          <fieldset style={{ border: 0, padding: 0, margin: 0 }} className="col">
            <legend className="p-body" style={{ fontWeight: 500, paddingBottom: 8 }}>
              Network
            </legend>
            <div className="col" style={{ gap: 8 }}>
              {NETWORKS.map((n) => (
                <label
                  key={n}
                  className="choice-row"
                  style={{
                    height: 48,
                    padding: '0 12px',
                    border: `1px solid ${network === n ? 'var(--color-accent)' : 'var(--color-border-control)'}`,
                    borderRadius: 8,
                    background: network === n ? 'var(--color-accent-subtle)' : undefined,
                  }}
                >
                  <input
                    type="radio"
                    name="network"
                    checked={network === n}
                    onChange={() => setNetwork(n)}
                    style={{ width: 20, height: 20, accentColor: 'var(--color-accent)' }}
                  />
                  {n}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="field">
            <label htmlFor="momo">Mobile money number</label>
            <input
              id="momo"
              className={`input${touched && !valid ? ' is-error' : ''}`}
              inputMode="tel"
              value={phone}
              aria-invalid={touched && !valid}
              aria-describedby="momo-hint"
              onChange={(e) => setPhone(e.target.value)}
              onBlur={() => setTouched(true)}
            />
            {touched && !valid ? (
              <span className="err" id="momo-hint">
                Enter a 10-digit number, like 024 123 4567
              </span>
            ) : (
              <span className="hint" id="momo-hint">
                You&apos;ll get a prompt on your phone to approve
              </span>
            )}
          </div>
          <button
            type="button"
            className="btn primary"
            disabled={!online}
            onClick={() => {
              setTouched(true);
              if (valid) setState('waiting');
            }}
          >
            Pay {fmtGhs(plan.price)}
          </button>
        </>
      )}
      {state === 'waiting' && (
        <>
          {summary}
          <div
            className="col"
            style={{ gap: 12, alignItems: 'center', textAlign: 'center', padding: '16px 0' }}
            role="status"
          >
            <span
              className="spinner"
              style={{ width: 32, height: 32, borderWidth: 3 }}
              aria-hidden="true"
            />
            <h3 className="p-section">Approve on your phone</h3>
            <p className="p-body t2">
              We sent a prompt to {fmtPhone(phone)}. Enter your{' '}
              {network === 'MTN MoMo' ? 'MoMo' : network} PIN there to approve {fmtGhs(plan.price)}.
            </p>
            <p className="p-caption t2">
              The prompt expires in {Math.floor(left / 60)} min {left % 60} s
            </p>
          </div>
          <button
            type="button"
            className="btn secondary"
            onClick={() => {
              cancelled.current = true;
              setState('form');
            }}
          >
            Cancel
          </button>
        </>
      )}
      {state === 'success' && (
        <>
          <div className="col" style={{ gap: 12, padding: '8px 0' }} role="status">
            <Done />
            <h3 className="p-title">Payment approved</h3>
            <p className="p-body">
              Your {plan.name.toLowerCase()} plan starts today. First collection:{' '}
              <b style={{ fontWeight: 500 }}>{fmtDay(first)}</b>.
            </p>
            <dl className="kv2 p-caption">
              <dt className="t2">Paid</dt>
              <dd>{fmtGhs(plan.price)}</dd>
              <dt className="t2">From</dt>
              <dd>
                {network}, {fmtPhone(phone)}
              </dd>
              <dt className="t2">Next payment</dt>
              <dd>{fmtDay(next)}</dd>
            </dl>
          </div>
          <a className="btn primary" href={href('/resident')}>
            See my bin
          </a>
        </>
      )}
      {state === 'failed' && (
        <>
          {summary}
          <Note tone="err">
            <b style={{ fontWeight: 500 }}>Payment didn&apos;t go through.</b> {failReason}
          </Note>
          <button type="button" className="btn primary" onClick={() => setState('waiting')}>
            Try again
          </button>
          <button type="button" className="btn secondary" onClick={() => setState('form')}>
            Use another network
          </button>
        </>
      )}
    </Sheet>
  );
}

export function Plans() {
  const [profile, setProfile] = useProfile();
  const { online } = useConnection();
  const forced = useForcedState();
  const [choice, setChoice] = useState<(typeof PLANS)[number] | null>(null);
  const zone = profile.zoneId ? ZONES[profile.zoneId] : undefined;
  const covered = Boolean(zone) && forced !== 'empty';

  return (
    <>
      {!online && (
        <OfflineBanner>
          You&apos;re offline. You can look at plans, but paying needs a connection.
        </OfflineBanner>
      )}
      <header className="ptop">
        <a className="iconbtn" href={href('/resident')} aria-label="Back to home">
          <ArrowLeft className="i" aria-hidden="true" />
        </a>
        <h1>Bin plans</h1>
      </header>
      {!covered ? (
        <div className="pad col" style={{ gap: 16, paddingTop: 8 }}>
          <section className="card col" style={{ padding: '20px 16px', gap: 12 }}>
            <Round>
              <Truck className="i s24" aria-hidden="true" />
            </Round>
            <h2 className="p-section">
              Bin plans don&apos;t cover{' '}
              {profile.zoneId === OUTSIDE_PILOT || !zone ? 'your area' : zone.name} yet
            </h2>
            <p className="p-body t2">
              The pilot runs in 8 areas of Accra. We&apos;ll text you when collection starts near
              you.
            </p>
            <button
              type="button"
              className="btn secondary"
              style={{ width: '100%' }}
              onClick={() => setProfile({ zoneId: null })}
            >
              Pick another area
            </button>
          </section>
        </div>
      ) : (
        <div className="pad col" style={{ gap: 16, paddingTop: 8, paddingBottom: 16 }}>
          <p className="p-body t2">
            For {zone?.name}. Prices are per month, paid by mobile money. Change or stop any time.
          </p>
          {PLANS.map((p, i) => (
            <section
              key={p.tier}
              className="card col"
              style={{
                padding: 16,
                gap: 10,
                border: i === 0 ? '2px solid var(--color-accent)' : undefined,
              }}
            >
              <div className="row sp" style={{ alignItems: 'baseline' }}>
                <h2 className="p-section">{p.name}</h2>
                <span>
                  <span className="p-section">{fmtGhs(p.price)}</span>
                  <span className="p-caption t2"> a month</span>
                </span>
              </div>
              <p className="p-body t2">{p.about}</p>
              <ul className="col" style={{ gap: 6 }}>
                {p.includes.map((x) => (
                  <li key={x} className="row p-caption" style={{ gap: 8 }}>
                    <Check className="i s16" aria-hidden="true" />
                    {x}
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className={`btn ${i === 0 ? 'primary' : 'secondary'}`}
                style={{ width: '100%' }}
                onClick={() => setChoice(p)}
              >
                Choose {p.name.split(',')[0].toLowerCase()}
              </button>
            </section>
          ))}
        </div>
      )}
      {choice && <PaySheet plan={choice} onClose={() => setChoice(null)} />}
    </>
  );
}
