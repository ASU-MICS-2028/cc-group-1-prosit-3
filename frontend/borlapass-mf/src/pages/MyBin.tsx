import React, { useState } from 'react';
import { Battery, CalendarClock, CreditCard, MessageSquareWarning } from 'lucide-react';
import { Bar, Button, ButtonLink, CitizenPage, LoadingBlock, Note, Row, SAMPLE_BINS, SAMPLE_SUBSCRIPTIONS, combineSources, fillColor, fullIn, tierLabel, useApi, useArea, zoneName, type SmartBin, type Subscription } from '@smartcity/design';

const STEPS = ['Monitoring', '75% reached', 'Truck on the way', 'Collected'] as const;

/** Where this bin is in the pickup cycle: a truck is sent once it passes 75% (or on request). */
function PickupTracker({ fillPct, requested }: { fillPct: number; requested: string | null }): React.ReactElement {
  const current = requested || fillPct >= 85 ? 2 : fillPct >= 75 ? 1 : 0;
  return (
    <section aria-label="Pickup status" className="rounded-[20px] border border-line p-4">
      <h2 className="text-[15px] font-medium">Pickup status</h2>
      <ol className="mt-3 grid grid-cols-4 gap-1.5">
        {STEPS.map((step, i) => {
          const done = i < current;
          const now = i === current;
          return (
            <li key={step} className="flex flex-col gap-1.5" aria-current={now ? 'step' : undefined}>
              <span className={`h-1.5 rounded ${done || now ? 'bg-brand' : 'bg-raised'}`} />
              <span className={`text-[11px] leading-4 ${now ? 'font-semibold text-ink' : 'text-muted'}`}>{step}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function MyBin(): React.ReactElement {
  const ZONE = useArea();
  const [requested, setRequested] = useState<string | null>(null);
  const subs = useApi<Subscription[]>('/api/v1/subscriptions', SAMPLE_SUBSCRIPTIONS);
  const bins = useApi<SmartBin[]>(`/api/v1/waste/bins?zoneId=${ZONE}`, SAMPLE_BINS.filter((b) => b.zoneId === ZONE));
  const source = combineSources(subs.source, bins.source);
  const plan = subs.data.find((s) => s.zoneId === ZONE) ?? SAMPLE_SUBSCRIPTIONS[0];
  const bin = bins.data.find((b) => b.binId === plan.assignedBinId) ?? bins.data[0];

  return (
    <CitizenPage title="BorlaPass" back={{ to: '/citizen/services', label: 'Back to services' }} source={source}>
      {source === 'loading' || !bin ? (
        <LoadingBlock />
      ) : (
        <section className="relative overflow-hidden rounded-card bg-hero p-5 text-white">
          <span aria-hidden="true" className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-[rgba(0,102,255,0.3)]" />
          <p className="relative text-[13px] text-hero-muted">My bin · {zoneName(ZONE)}</p>
          <p className="relative mt-2 flex items-baseline gap-2">
            <span className="text-[44px] font-semibold leading-none">{Math.round(bin.fillPct)}%</span>
            <span className="text-[15px] text-hero-text">full</span>
          </p>
          <div className="relative mt-3">
            <Bar pct={bin.fillPct} color={fillColor(bin.fillPct)} label="How full my bin is" />
          </div>
          <p className="relative mt-3 text-[13px] text-hero-text">
            {bin.hoursToFull > 0 ? `Full in about ${fullIn(bin.hoursToFull)}.` : 'Full now.'} A truck comes before it overflows, you don&apos;t need to call.
          </p>
        </section>
      )}
      {bin ? <PickupTracker fillPct={bin.fillPct} requested={requested} /> : null}
      {requested ? (
        <p role="status" className="rounded-[18px] bg-good-bg p-3.5 text-[13px] text-good">
          Early pickup requested at {requested}. The next truck in {zoneName(ZONE)} adds your bin to its route; we&apos;ll SMS you when it&apos;s on the way.
        </p>
      ) : (
        <Button variant="secondary" className="h-12" onClick={() => setRequested(new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }))}>
          Request early pickup
        </Button>
      )}
      <dl className="grid grid-cols-2 gap-2.5">
        <div className="flex flex-col rounded-[18px] bg-raised p-3.5">
          <dt className="text-xs text-muted">Next pickup</dt>
          <dd className="text-lg font-semibold">Thursday</dd>
        </div>
        <div className="flex flex-col rounded-[18px] bg-raised p-3.5">
          <dt className="text-xs text-muted">Sensor battery</dt>
          <dd className="flex items-center gap-1.5 text-lg font-semibold">
            <Battery className="h-4 w-4 text-good" aria-hidden="true" />
            {bin ? Math.round(bin.batteryPct) : '…'}%
          </dd>
        </div>
      </dl>
      <h2 className="text-[15px] font-medium">My plan</h2>
      <div className="flex flex-col gap-1 rounded-[20px] border border-line p-4">
        <span className="flex items-center justify-between">
          <span className="text-[15px] font-medium">{tierLabel(plan.tier)}</span>
          <span className="text-[15px] font-semibold">GH₵ {plan.monthlyFeeGhs} / month</span>
        </span>
        <span className="text-[13px] text-muted">
          {plan.subscriptionId} · {plan.status === 'ACTIVE' ? 'Active' : plan.status} · paid by MoMo {plan.phoneNumber}
        </span>
      </div>
      <ButtonLink to="/borlapass/pay" className="h-12">
        Pay December · GH₵ {plan.monthlyFeeGhs}
      </ButtonLink>
      <div className="flex flex-col gap-4">
        <Row icon={MessageSquareWarning} title="Bin overflowing or damaged?" sub="Report it with a photo" to="/borlapass/report" />
        <Row icon={CalendarClock} title="Book a bulk pickup" sub="Furniture, building waste · from GH₵ 60" to="/borlapass/pay" />
        <Row icon={CreditCard} title="Payment history" sub="Last paid 1 December" to="/borlapass/pay" />
      </div>
      <Note>Fill level comes from the sensor in your bin, every 15 minutes.</Note>
    </CitizenPage>
  );
}
