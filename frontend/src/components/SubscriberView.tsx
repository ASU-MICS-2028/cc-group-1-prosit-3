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
  popular?: boolean;
}> = [
  {
    tier: 'basic',
    badge: 'COMMUNITY EQUITY',
    badgeClass: 'bg-indigo-50 text-indigo-700',
    name: 'Community Basic',
    priceGhs: 45,
    description: 'Subsidized neighborhood smart-bin monitoring & scheduled pickup.',
    perks: ['Shared smart-bin telemetry', 'Scheduled twice-weekly pickup', 'SMS fill alerts'],
  },
  {
    tier: 'household_247',
    badge: 'MOST POPULAR',
    badgeClass: 'bg-amber-50 text-amber-700',
    name: 'Household 24/7 Care',
    priceGhs: 85,
    description: 'Never worry about overflowing bins—auto-dispatch before 85% full.',
    perks: [
      '24/7 ultrasonic fill monitoring',
      'Automatic driver dispatch at 80%',
      'Zero overflow guarantee',
    ],
    popular: true,
  },
  {
    tier: 'commercial_247',
    badge: 'HIGH VOLUME',
    badgeClass: 'bg-emerald-50 text-emerald-700',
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
      <div className="rounded-2xl bg-gradient-to-r from-[#0B1524] via-[#12243D] to-[#0E3A36] p-6 text-white shadow-md sm:p-8">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-400/30">
          <Sparkles className="h-3.5 w-3.5" />
          24/7 AUTOMATED SMART BIN CARE · ZERO OVERFLOWS
        </span>
        <h2 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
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
            ? 'border-emerald-600 ring-2 ring-emerald-200 shadow-md'
            : 'border-slate-200 hover:border-slate-300';
          return (
            <button
              key={plan.tier}
              type="button"
              onClick={() => setTier(plan.tier)}
              className={`flex flex-col justify-between rounded-2xl border bg-white p-6 text-left shadow-sm transition ${borderClass}`}
            >
              <div>
                <span
                  className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${plan.badgeClass}`}
                >
                  {plan.badge}
                </span>
                <h3 className="mt-3 text-lg font-bold text-slate-900">{plan.name}</h3>
                <p className="mt-2 text-3xl font-extrabold text-emerald-700">
                  GHS {plan.priceGhs}
                  <span className="text-sm font-normal text-slate-500"> / mo</span>
                </p>
                <p className="mt-2 text-xs text-slate-600">{plan.description}</p>
                <ul className="mt-4 space-y-2 text-xs text-slate-700">
                  {plan.perks.map((perk) => (
                    <li key={perk} className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span>{perk}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-5 pt-3 text-xs font-semibold text-slate-900">
                {selected ? '✓ Selected Plan' : 'Select Plan →'}
              </div>
            </button>
          );
        })}
      </div>

      {/* Checkout Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <h3 className="text-base font-bold text-slate-900">
          Activate 24/7 Smart Bin Care (Mock MTN MoMo / Telecel Cash)
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          Persists directly to EF Core database &amp; writes an immutable audit log entry.
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <label className="block text-sm">
            <span className="font-medium text-slate-700">Full Name</span>
            <input
              type="text"
              required
              value={subscriberName}
              onChange={(e) => setSubscriberName(e.target.value)}
              placeholder="e.g. Ama Mensah"
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:bg-white focus:outline-none"
            />
          </label>

          <label className="block text-sm">
            <span className="font-medium text-slate-700">MoMo Phone Number</span>
            <input
              type="tel"
              required
              minLength={10}
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder="0244123456"
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:bg-white focus:outline-none"
            />
          </label>

          <label className="block text-sm">
            <span className="font-medium text-slate-700">Accra Zone</span>
            <select
              value={zoneId}
              onChange={(e) => setZoneId(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:bg-white focus:outline-none"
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
            className="inline-flex items-center gap-2 rounded-xl bg-[#0B1524] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-50"
          >
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <span>{submitting ? 'Activating...' : 'Activate 24/7 Subscription'}</span>
          </button>
          {feedback && (
            <span className="rounded-lg bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-800">
              {feedback}
            </span>
          )}
        </div>
      </form>

      {/* Active Subscriptions */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h3 className="text-base font-semibold text-slate-900">
          Active Subscriptions ({subscriptions.length})
        </h3>
        {subscriptions.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">
            No subscriptions created yet in this session—activate one above to see live persistence.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {subscriptions.map((sub) => (
              <li
                key={sub.subscriptionId}
                className="flex flex-wrap items-center justify-between gap-2 py-3"
              >
                <div>
                  <span className="font-semibold text-slate-900">{sub.subscriberName}</span>
                  <span className="mx-2 text-slate-300">·</span>
                  <span className="text-slate-600">{sub.zoneId}</span>
                  <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-600">
                    {sub.assignedBinId}
                  </span>
                </div>
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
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
