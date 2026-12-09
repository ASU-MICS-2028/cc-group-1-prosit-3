import { Check, ShieldCheck, Sparkles } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { CreateSubscriptionPayload, SubscriptionRecord } from '../types/smartCity';

interface SubscriberViewProps {
  subscriptions: SubscriptionRecord[];
  onSubscribe: (payload: CreateSubscriptionPayload) => Promise<void>;
}

const ACCRA_ZONES = [
  'EAST_LEGON',
  'MAKOLA',
  'CIRCLE',
  'OSU',
  'MADINA',
  'SPINTEX',
  'AIRPORT',
  'TEMA',
] as const;

const PLANS: ReadonlyArray<{
  tier: CreateSubscriptionPayload['tier'];
  badge: string;
  badgeClass: string;
  name: string;
  priceGhs: number;
  description: string;
  perks: readonly string[];
}> = [
  {
    tier: 'basic',
    badge: 'COMMUNITY EQUITY',
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/25',
    name: 'Community Basic',
    priceGhs: 45,
    description: 'Subsidized neighborhood smart-bin monitoring & scheduled pickup.',
    perks: ['Shared smart-bin telemetry', 'Scheduled twice-weekly pickup', 'SMS fill alerts'],
  },
  {
    tier: 'household_247',
    badge: 'MOST POPULAR',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    name: 'Household 24/7 Care',
    priceGhs: 85,
    description: 'Never worry about overflowing bins—auto-dispatch before 85% full.',
    perks: [
      '24/7 ultrasonic fill monitoring',
      'Automatic driver dispatch at 80%',
      'Zero overflow guarantee',
    ],
  },
  {
    tier: 'commercial_247',
    badge: 'HIGH VOLUME',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/25',
    name: 'Commercial / Market 24/7',
    priceGhs: 180,
    description: 'High-frequency priority service for Makola, Osu & Circle businesses.',
    perks: [
      'Market-day surge priority dispatch',
      'Multi-bin dashboard & receipts',
      'Dedicated traffic-aware night pickup',
    ],
  },
];

export function SubscriberView({ subscriptions, onSubscribe }: SubscriberViewProps) {
  const [subscriberName, setSubscriberName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [zoneId, setZoneId] = useState<string>('EAST_LEGON');
  const [tier, setTier] = useState<CreateSubscriptionPayload['tier']>('household_247');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      await onSubscribe({
        subscriberName,
        phoneNumber,
        zoneId,
        tier,
        paymentMethod: 'MTN_MOMO_MOCK',
      });
      setSubscriberName('');
      setPhoneNumber('');
      setFeedback('24/7 Smart Bin subscription activated (Mock MoMo).');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Subscription failed';
      setFeedback(msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="space-y-6" aria-label="24/7 Smart Bin Subscriptions">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-emerald-500/20 bg-gradient-to-br from-[#0B172A] via-[#0B1D2C] to-[#082A29] p-6 shadow-2xl shadow-black/40 sm:p-8">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-500/15 px-3 py-1 text-[11px] font-bold tracking-wider uppercase text-emerald-300">
          <Sparkles className="h-3.5 w-3.5" />
          24/7 Automated Smart Bin Care · Zero Overflows
        </span>
        <h2 className="mt-3 text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Never Worry About Your Waste Bin Again
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-slate-300">
          IoT ultrasonic sensors monitor your bin around the clock and automatically dispatch the
          nearest Accra waste truck via low-congestion corridors before it ever overflows.
        </p>
      </div>

      {/* Pricing Cards */}
      <div className="grid gap-5 md:grid-cols-3">
        {PLANS.map((plan) => {
          const selected = tier === plan.tier;
          const borderClass = selected
            ? 'border-emerald-400/60 bg-emerald-500/[0.06] shadow-[0_0_30px_rgba(16,185,129,0.12)]'
            : 'border-white/[0.08] bg-[#0B1221] hover:border-white/[0.18]';
          return (
            <button
              key={plan.tier}
              type="button"
              onClick={() => setTier(plan.tier)}
              className={`flex flex-col justify-between rounded-2xl border p-6 text-left transition ${borderClass}`}
            >
              <div>
                <span
                  className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-bold tracking-wider ${plan.badgeClass}`}
                >
                  {plan.badge}
                </span>
                <h3 className="mt-3 text-lg font-bold text-white">{plan.name}</h3>
                <p className="mt-2 font-mono text-3xl font-extrabold text-emerald-400">
                  GHS {plan.priceGhs}
                  <span className="font-sans text-sm font-normal text-slate-400"> / mo</span>
                </p>
                <p className="mt-2 text-xs text-slate-400">{plan.description}</p>
                <ul className="mt-4 space-y-2 text-xs text-slate-300">
                  {plan.perks.map((perk) => (
                    <li key={perk} className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      <span>{perk}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-5 pt-3 text-xs font-semibold text-emerald-300">
                {selected ? '✓ Selected Plan' : 'Select Plan →'}
              </div>
            </button>
          );
        })}
      </div>

      {/* Checkout Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-white/[0.08] bg-[#0B1221] p-6 shadow-xl shadow-black/30"
      >
        <h3 className="text-base font-bold text-white">
          Activate 24/7 Smart Bin Care (Mock MTN MoMo / Telecel Cash)
        </h3>
        <p className="mt-1 text-xs text-slate-400">
          Persists directly to EF Core database &amp; writes an immutable audit log entry.
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <label className="block text-xs font-medium text-slate-300">
            <span>Full Name</span>
            <input
              type="text"
              required
              value={subscriberName}
              onChange={(e) => setSubscriberName(e.target.value)}
              placeholder="e.g. Ama Mensah"
              className="mt-1.5 w-full rounded-xl border border-white/[0.1] bg-[#060B16] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
            />
          </label>

          <label className="block text-xs font-medium text-slate-300">
            <span>MoMo Phone Number</span>
            <input
              type="tel"
              required
              minLength={10}
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder="0244123456"
              className="mt-1.5 w-full rounded-xl border border-white/[0.1] bg-[#060B16] px-3.5 py-2.5 font-mono text-sm text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
            />
          </label>

          <label className="block text-xs font-medium text-slate-300">
            <span>Accra Zone</span>
            <select
              value={zoneId}
              onChange={(e) => setZoneId(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-white/[0.1] bg-[#060B16] px-3.5 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
            >
              {ACCRA_ZONES.map((z) => (
                <option key={z} value={z}>
                  {z}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-4">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 shadow-[0_0_24px_rgba(16,185,129,0.28)] transition hover:bg-emerald-400 disabled:opacity-50"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>{submitting ? 'Activating...' : 'Activate 24/7 Subscription'}</span>
          </button>
          {feedback && (
            <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-3 py-1.5 text-sm font-medium text-emerald-300">
              {feedback}
            </span>
          )}
        </div>
      </form>

      {/* Active Subscriptions */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#0B1221] p-6 shadow-lg shadow-black/30">
        <h3 className="text-sm font-semibold text-white">
          Active Subscriptions ({subscriptions.length})
        </h3>
        {subscriptions.length === 0 ? (
          <p className="mt-2 text-sm text-slate-400">
            No subscriptions created yet in this session—activate one above to see live persistence.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-white/[0.06] text-sm">
            {subscriptions.map((sub) => (
              <li
                key={sub.subscriptionId}
                className="flex flex-wrap items-center justify-between gap-2 py-3"
              >
                <div>
                  <span className="font-semibold text-white">{sub.subscriberName}</span>
                  <span className="mx-2 text-slate-600">·</span>
                  <span className="text-slate-400">{sub.zoneId}</span>
                  <span className="ml-2 rounded border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 font-mono text-xs text-slate-300">
                    {sub.assignedBinId}
                  </span>
                </div>
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/15 px-3 py-1 font-mono text-xs font-semibold text-emerald-300">
                  GHS {sub.monthlyFeeGhs}/mo · {sub.tier}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
