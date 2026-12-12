import React, { useState } from 'react';
import { CheckCircle2, Smartphone } from 'lucide-react';
import { Button, ButtonLink, CitizenPage, Note, SAMPLE_SUBSCRIPTIONS, useApi, type Subscription } from '@smartcity/design';

const WALLETS = [
  { id: 'mtn', badge: 'MTN', name: 'MTN MoMo', sub: '024 ••• 5512', color: 'bg-[#FFCC00] text-ink' },
  { id: 'telecel', badge: 'T', name: 'Telecel Cash', sub: 'Add number', color: 'bg-[#E60000] text-white' },
  { id: 'at', badge: 'AT', name: 'AT Money', sub: 'Add number', color: 'bg-[#0050A0] text-white' },
];

/**
 * Mobile money checkout. The page never takes a PIN: the person approves
 * the charge on their own phone. Prototype: no payment is made.
 */
export function Pay(): React.ReactElement {
  const subs = useApi<Subscription[]>('/api/v1/subscriptions', SAMPLE_SUBSCRIPTIONS);
  const plan = subs.data.find((s) => s.zoneId === 'EAST_LEGON') ?? SAMPLE_SUBSCRIPTIONS[0];
  const [wallet, setWallet] = useState('mtn');
  const [step, setStep] = useState<'choose' | 'approve' | 'paid'>('choose');
  const amount = plan.monthlyFeeGhs.toFixed(2);

  if (step === 'approve') {
    return (
      <CitizenPage title="Approve on your phone" back={{ to: '/borlapass', label: 'Back to BorlaPass' }}>
        <div className="flex flex-col items-center gap-3 rounded-card bg-raised p-6 text-center">
          <Smartphone className="h-10 w-10 text-brand" aria-hidden="true" />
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
          <p className="text-sm">Waste collection, December. Receipt sent by SMS. Prototype: no money moved.</p>
        </div>
        <ButtonLink to="/borlapass" className="h-12">Back to my bin</ButtonLink>
      </CitizenPage>
    );
  }
  return (
    <CitizenPage title="Pay a bill" back={{ to: '/borlapass', label: 'Back to BorlaPass' }} source={subs.source}>
      <section className="flex flex-col gap-1 rounded-card bg-hero p-5 text-white">
        <span className="text-[13px] text-hero-muted">Waste collection, December</span>
        <span className="text-[36px] font-semibold">GH₵ {amount}</span>
        <span className="text-[13px] text-hero-text">14 Lagos Avenue, East Legon · due 31 Dec</span>
      </section>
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
      <h2 className="text-[15px] font-medium">Other bills</h2>
      <div className="divide-y divide-line rounded-[20px] border border-line px-4">
        <div className="flex items-center justify-between py-3 text-[15px]">Property rate, 2027 <span className="font-medium">GH₵ 320.00</span></div>
        <div className="flex items-center justify-between py-3 text-[15px]">Market stall permit <span className="font-medium text-good">Paid</span></div>
      </div>
      <Button className="h-14 text-base" disabled={wallet !== 'mtn'} onClick={() => setStep('approve')}>
        Pay GH₵ {amount}
      </Button>
      <Note>You approve on your phone with your MoMo PIN. We never see it. Sample data.</Note>
    </CitizenPage>
  );
}
