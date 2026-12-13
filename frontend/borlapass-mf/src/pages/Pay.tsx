import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, Smartphone, XCircle } from 'lucide-react';
import {
  Button, ButtonLink, Callout, CitizenPage, Field, Note, SAMPLE_SUBSCRIPTIONS, getJson, inputClass, postJson, useApi,
  type PaymentConfig, type PaymentStatus, type Subscription,
} from '@smartcity/design';

const WALLETS = [
  { id: 'mtn', badge: 'MTN', name: 'MTN MoMo', sub: '024 ••• 5512', color: 'bg-[#FFCC00] text-ink' },
  { id: 'telecel', badge: 'T', name: 'Telecel Cash', sub: 'Add number', color: 'bg-[#E60000] text-white' },
  { id: 'at', badge: 'AT', name: 'AT Money', sub: 'Add number', color: 'bg-[#0050A0] text-white' },
];

const PAYMENTS_OFF: PaymentConfig = { enabled: false, testMode: false, currency: 'GHS' };
const PAYSTACK_CHECKOUT = 'https://checkout.paystack.com/';

/** After Paystack sends the phone back with ?reference=..., ask the API until the payment settles. */
function useReturnedPayment(reference: string | null): PaymentStatus | null | 'error' {
  const [status, setStatus] = useState<PaymentStatus | null | 'error'>(null);
  useEffect(() => {
    if (!reference) {
      return undefined;
    }
    let tries = 0;
    let timer: number | undefined;
    const check = (): void => {
      getJson<PaymentStatus>(`/api/v1/payments/${encodeURIComponent(reference)}`)
        .then((s) => {
          setStatus(s);
          tries += 1;
          if (s.status === 'pending' && tries < 10) {
            timer = window.setTimeout(check, 3000);
          }
        })
        .catch(() => setStatus('error'));
    };
    check();
    return () => window.clearTimeout(timer);
  }, [reference]);
  return status;
}

/**
 * BorlaPass bill. With payments switched on, the API starts a Paystack checkout for the bill's own
 * amount and the person pays there by mobile money or card; their PIN goes to their network, never
 * to us. With payments off it stays a walk-through and no money moves.
 */
export function Pay(): React.ReactElement {
  const [params] = useSearchParams();
  const reference = params.get('reference') ?? params.get('trxref');
  const returned = useReturnedPayment(reference);
  const config = useApi<PaymentConfig>('/api/v1/payments/config', PAYMENTS_OFF);
  const subs = useApi<Subscription[]>('/api/v1/subscriptions', SAMPLE_SUBSCRIPTIONS);
  const live = config.source === 'live' && config.data.enabled && subs.source === 'live';
  const plan = subs.data.find((s) => s.zoneId === 'EAST_LEGON') ?? subs.data[0] ?? (subs.source === 'live' ? undefined : SAMPLE_SUBSCRIPTIONS[0]);
  const [wallet, setWallet] = useState('mtn');
  const [email, setEmail] = useState('');
  const [step, setStep] = useState<'choose' | 'approve' | 'paid'>('choose');
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const amount = (plan?.monthlyFeeGhs ?? 0).toFixed(2);

  if (reference) {
    const s = returned === 'error' ? null : returned;
    const paid = s?.status === 'paid';
    const failed = s ? s.status === 'failed' || s.status === 'abandoned' : returned === 'error';
    return (
      <CitizenPage title={paid ? 'Paid' : failed ? 'Not paid' : 'Checking your payment'} back={{ to: '/borlapass', label: 'Back to BorlaPass' }}>
        <div className={`flex flex-col items-center gap-3 rounded-card p-6 text-center ${paid ? 'bg-good-bg text-good' : failed ? 'bg-act-bg text-act' : 'bg-raised'}`}>
          {paid ? <CheckCircle2 className="h-10 w-10" aria-hidden="true" /> : failed ? <XCircle className="h-10 w-10" aria-hidden="true" /> : <Smartphone className="h-10 w-10 text-brand-dark" aria-hidden="true" />}
          <p className="text-lg font-semibold">
            {paid ? `GH₵ ${((s?.amountPesewas ?? 0) / 100).toFixed(2)} paid` : failed ? 'The payment did not go through' : 'Waiting for Paystack to confirm'}
          </p>
          <p className="text-sm">
            {paid
              ? `Waste collection bill paid by ${s?.channel === 'card' ? 'card' : 'mobile money'}. Reference ${s?.reference}.`
              : failed
                ? 'No money was taken. You can try again.'
                : 'This takes a few seconds after you approve on your phone.'}
          </p>
        </div>
        {failed ? <ButtonLink to="/borlapass/pay" className="h-12">Try again</ButtonLink> : <ButtonLink to="/borlapass" className="h-12">Back to my bin</ButtonLink>}
        {config.data.testMode ? <Note>Paystack test mode. No real money moves.</Note> : null}
      </CitizenPage>
    );
  }

  if (step === 'approve') {
    return (
      <CitizenPage title="Approve on your phone" back={{ to: '/borlapass', label: 'Back to BorlaPass' }}>
        <div className="flex flex-col items-center gap-3 rounded-card bg-raised p-6 text-center">
          <Smartphone className="h-10 w-10 text-brand-dark" aria-hidden="true" />
          <p className="text-lg font-semibold">Check your phone</p>
          <p className="text-sm text-muted">A MoMo prompt for GH₵ {amount} has gone to 024 ••• 5512. Enter your PIN there to approve. We never see your PIN.</p>
        </div>
        <Button className="h-12" onClick={() => setStep('paid')}>I&apos;ve approved it</Button>
        <Button variant="secondary" className="h-12" onClick={() => setStep('choose')}>Cancel</Button>
      </CitizenPage>
    );
  }
  if (step === 'paid') {
    return (
      <CitizenPage title="Paid" back={{ to: '/borlapass', label: 'Back to BorlaPass' }}>
        <div className="flex flex-col items-center gap-3 rounded-card bg-good-bg p-6 text-center text-good">
          <CheckCircle2 className="h-10 w-10" aria-hidden="true" />
          <p className="text-lg font-semibold">GH₵ {amount} paid</p>
          <p className="text-sm">Waste collection, December. Walk-through only: payments are switched off on this server, so no money moved.</p>
        </div>
        <ButtonLink to="/borlapass" className="h-12">Back to my bin</ButtonLink>
      </CitizenPage>
    );
  }

  const startCheckout = async (): Promise<void> => {
    if (!plan) {
      return;
    }
    setStarting(true);
    setError(null);
    try {
      const checkout = await postJson<{ authorizationUrl: string }>('/api/v1/payments/checkout', {
        subscriptionId: plan.subscriptionId,
        email: email.trim(),
        callbackUrl: `${window.location.origin}/borlapass/pay`,
      });
      if (!checkout.authorizationUrl.startsWith(PAYSTACK_CHECKOUT)) {
        throw new Error('The payment page address was not Paystack’s, so we stopped.');
      }
      window.location.assign(checkout.authorizationUrl);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'The payment could not start. Try again.');
      setStarting(false);
    }
  };

  return (
    <CitizenPage title="Pay a bill" back={{ to: '/borlapass', label: 'Back to BorlaPass' }} source={subs.source}>
      {plan ? (
        <section className="flex flex-col gap-1 rounded-card bg-hero p-5 text-white">
          <span className="text-[13px] text-hero-muted">Waste collection, this month</span>
          <span className="text-[36px] font-semibold">GH₵ {amount}</span>
          <span className="text-[13px] text-hero-text">{plan.subscriberName} · {plan.zoneId.replace('_', ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())}</span>
        </section>
      ) : (
        <Callout tone="watch">There is no BorlaPass subscription to bill yet. Subscribe first, then come back to pay.</Callout>
      )}
      {live ? (
        <>
          <Field label="Email for the receipt">
            <input className={inputClass} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
          </Field>
          <Note>Next you go to Paystack, where you pick MTN MoMo, Telecel Cash, AT Money or a card, and approve on your phone. We never see your PIN or card.</Note>
          {error ? <Callout tone="act">{error}</Callout> : null}
          <Button className="h-14 text-base" disabled={!plan || starting || !email.includes('@')} onClick={() => void startCheckout()}>
            {starting ? 'Opening Paystack…' : `Pay GH₵ ${amount}`}
          </Button>
          {config.data.testMode ? <Note>Paystack test mode. No real money moves.</Note> : null}
        </>
      ) : (
        <>
          <fieldset className="flex flex-col gap-2.5">
            <legend className="mb-2 text-[15px] font-medium">Pay with</legend>
            {WALLETS.map((w) => (
              <label key={w.id} className={`flex cursor-pointer items-center gap-3 rounded-[18px] border p-3.5 ${wallet === w.id ? 'border-brand bg-brand-tint' : 'border-line'}`}>
                <input type="radio" name="wallet" value={w.id} checked={wallet === w.id} onChange={() => setWallet(w.id)} className="sr-only" />
                <span aria-hidden="true" className={`flex h-10 w-10 items-center justify-center rounded-full text-xs font-bold ${w.color}`}>{w.badge}</span>
                <span className="flex flex-1 flex-col">
                  <span className="text-[15px] font-medium">{w.name}</span>
                  <span className="text-xs text-muted">{w.sub}</span>
                </span>
                <span aria-hidden="true" className={`h-5 w-5 rounded-full border-2 ${wallet === w.id ? 'border-[6px] border-brand' : 'border-line'}`} />
              </label>
            ))}
          </fieldset>
          <Button className="h-14 text-base" disabled={!plan || wallet !== 'mtn'} onClick={() => setStep('approve')}>
            Pay GH₵ {amount}
          </Button>
          <Note>Payments are switched off on this server, so this is a walk-through and no money moves.</Note>
        </>
      )}
      <h2 className="text-[15px] font-medium">Other bills</h2>
      <div className="divide-y divide-line rounded-[20px] border border-line px-4">
        <div className="flex items-center justify-between py-3 text-[15px]">Property rate, 2027 <span className="font-medium">GH₵ 320.00</span></div>
        <div className="flex items-center justify-between py-3 text-[15px]">Market stall permit <span className="font-medium text-good">Paid</span></div>
      </div>
    </CitizenPage>
  );
}
