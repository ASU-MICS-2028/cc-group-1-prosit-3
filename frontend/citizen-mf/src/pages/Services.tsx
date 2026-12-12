import React from 'react';
import { Car, Droplets, Package, School, Trash2, Zap } from 'lucide-react';
import { ButtonLink, CitizenPage, Row, SAMPLE_ML, SAMPLE_SUBSCRIPTIONS, tierLabel, useApi, type MlForecast, type Subscription } from '@smartcity/design';

export function Services(): React.ReactElement {
  const subs = useApi<Subscription[]>('/api/v1/subscriptions', SAMPLE_SUBSCRIPTIONS);
  const ml = useApi<MlForecast>('/api/v1/analytics/ml-forecast', SAMPLE_ML);
  const mine = subs.data.find((s) => s.zoneId === 'EAST_LEGON') ?? SAMPLE_SUBSCRIPTIONS[0];
  return (
    <CitizenPage title="Services">
      <section className="relative overflow-hidden rounded-card bg-hero p-5 text-white">
        <span aria-hidden="true" className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-[rgba(0,102,255,0.3)]" />
        <p className="relative text-[13px] text-hero-muted">My bin plan</p>
        <p className="relative mt-1 text-xl font-semibold">
          {tierLabel(mine.tier)} · GH₵ {mine.monthlyFeeGhs} / month
        </p>
        <p className="relative mt-1 text-[13px] text-hero-text">Your bin outside 14 Lagos Avenue, East Legon. Next payment 1 January by MTN MoMo.</p>
        <ButtonLink to="/borlapass" className="relative mt-4 h-10">
          Manage plan
        </ButtonLink>
      </section>
      <div className="flex flex-col gap-1 rounded-[20px] bg-brand-tint p-4 text-brand-dark">
        <span className="text-[15px] font-medium">Leave by 07:10 for work</span>
        <span className="text-[13px]">Spintex Road clears at 07:00 most weekdays. You&apos;d reach Airport in about 25 min. Forecast {Math.round(ml.data.mae_improvement_pct)}% better than guessing.</span>
      </div>
      <h2 className="mt-1 text-lg font-medium">Everything you can do</h2>
      <div className="flex flex-col gap-4">
        <Row icon={Trash2} title="BorlaPass" sub="Your bin, plan, payments and overflow reports" to="/borlapass" />
        <Row icon={Car} title="AccraMove" sub="Live roads, when to leave, report a jam" to="/accramove" />
        <Row icon={Zap} title="MyFeeder" sub="Your power line, outages and advisories" to="/myfeeder" />
        <Row icon={Package} title="Book a bulk pickup" sub="Furniture, building waste · from GH₵ 60" to="/borlapass/pay" />
        <Row icon={Droplets} title="Water supply times" sub="Off Saturday 06:00 to 12:00 for repairs" to="/citizen/notifications" />
        <Row icon={School} title="Air alerts for a school" sub="Get told when air is bad near your child" to="/citizen/air" />
      </div>
    </CitizenPage>
  );
}
