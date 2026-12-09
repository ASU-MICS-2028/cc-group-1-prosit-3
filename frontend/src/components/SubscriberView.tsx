import { ShieldCheck, Sparkles } from 'lucide-react';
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
  name: string;
  priceGhs: number;
  description: string;
}> = [
  {
    tier: 'basic',
    name: 'Community Basic',
    priceGhs: 45,
    description: 'Subsidized neighborhood smart-bin monitoring & scheduled pickup.',
  },
  {
    tier: 'household_247',
    name: 'Household 24/7 Care',
    priceGhs: 85,
    description: 'Never worry about overflowing bins—auto-dispatch before 85% full.',
  },
  {
    tier: 'commercial_247',
    name: 'Commercial / Market 24/7',
    priceGhs: 180,
    description: 'High-frequency smart bin service for Makola, Osu & Circle businesses.',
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
      <div className="grid gap-4 md:grid-cols-3">
        {PLANS.map((plan) => {
          const selected = tier === plan.tier;
          const borderClass = selected
            ? 'border-emerald-600 ring-2 ring-emerald-200'
            : 'border-slate-200';
          return (
            <button
              key={plan.tier}
              type="button"
              onClick={() => setTier(plan.tier)}
              className={`rounded-xl border bg-white p-5 text-left shadow-sm transition ${borderClass}`}
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900">{plan.name}</span>
                <Sparkles className="h-4 w-4 text-emerald-700" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900">
                GHS {plan.priceGhs}
                <span className="text-sm font-normal text-slate-500"> / mo</span>
              </p>
              <p className="mt-2 text-xs text-slate-600">{plan.description}</p>
            </button>
          );
        })}
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <h2 className="text-lg font-semibold text-slate-900">
          Activate 24/7 Smart Bin Care (Mock MoMo Checkout)
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <label className="block text-sm">
            <span className="font-medium text-slate-700">Full Name</span>
            <input
              type="text"
              required
              value={subscriberName}
              onChange={(e) => setSubscriberName(e.target.value)}
              placeholder="e.g. Ama Mensah"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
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
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>

          <label className="block text-sm">
            <span className="font-medium text-slate-700">Accra Zone</span>
            <select
              value={zoneId}
              onChange={(e) => setZoneId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {ACCRA_ZONES.map((z) => (
                <option key={z} value={z}>
                  {z}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-4 flex items-center gap-4">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>{submitting ? 'Activating...' : 'Activate 24/7 Subscription'}</span>
          </button>
          {feedback && <p className="text-sm font-medium text-emerald-700">{feedback}</p>}
        </div>
      </form>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="text-base font-semibold text-slate-900">
          Active Subscriptions ({subscriptions.length})
        </h3>
        {subscriptions.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">
            No subscriptions created yet in this session.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {subscriptions.map((sub) => (
              <li key={sub.subscriptionId} className="flex items-center justify-between py-2.5">
                <div>
                  <span className="font-semibold text-slate-900">{sub.subscriberName}</span> ·{' '}
                  <span className="text-slate-600">{sub.zoneId}</span> ({sub.assignedBinId})
                </div>
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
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
