import React from 'react';
import { Bar, BatchNote, ButtonLink, Card, Chip, Fig, Figs, H2, Page, SAMPLE_BINS, SAMPLE_DISPATCH, SAMPLE_SUBSCRIPTIONS, Table, binPlace, combineSources, fillColor, fullIn, tierLabel, useApi, useBatch, zoneName, ReportsQueue, type DispatchPlan, type SmartBin, type Subscription } from '@smartcity/design';

const TRUCKS = [
  { plate: 'GR 4821-23', who: 'Kofi Asante · on route', where: 'Stop 3 of 5: Kwame Nkrumah Circle', tone: 'good' as const, state: 'On route' },
  { plate: 'GT 5520-24', who: 'Esi Darko · on route', where: 'Stop 1 of 3: Madina Zongo Junction', tone: 'good' as const, state: 'On route' },
  { plate: 'GR 1107-22', who: 'At the Kpone depot', where: 'Back on the road at 16:00', tone: 'watch' as const, state: 'Brake check due' },
];

export function Ops(): React.ReactElement {
  const bins = useApi<SmartBin[]>('/api/v1/waste/bins', SAMPLE_BINS);
  const plan = useApi<DispatchPlan>('/api/v1/waste/dispatch', SAMPLE_DISPATCH);
  const subs = useApi<Subscription[]>('/api/v1/subscriptions', SAMPLE_SUBSCRIPTIONS);
  const over80 = bins.data.filter((b) => b.fillPct >= 80);
  const onRoute = over80.filter((b) => plan.data.stops.some((s) => s.binId === b.binId)).length;
  const monthly = subs.data.reduce((s, x) => s + x.monthlyFeeGhs, 0);
  const batch = useBatch();

  return (
    <Page
      title="Waste and trucks"
      sub="Bin sensors, today's truck routes and paying households and shops."
      source={combineSources(bins.source, plan.source, subs.source)}
      actions={<ButtonLink to="/waste/routes">Today&apos;s AI routes</ButtonLink>}
    >
      <Figs>
        <Fig label="Bins over 80% full" value={`${over80.length} of ${bins.data.length}`} sub={onRoute === over80.length ? `All ${onRoute} on a truck's route` : `${onRoute} on a truck's route`} tone={over80.length > 0 ? 'watch' : 'good'} />
        <Fig label="Stops on today's plan" value={`${plan.data.priorityStopsCount}`} sub={`Of ${plan.data.totalBinsMonitored} bins watched`} />
        <Fig label="Paying households and shops" value={`${subs.data.length}`} sub={`GH₵ ${monthly.toLocaleString('en-GB')} a month`} />
        <Fig label="Driving saved" value={`${Math.round(plan.data.estimatedDistanceSavedPct)}%`} sub="Against the fixed weekly route" tone="good" />
      </Figs>

      <section className="flex flex-col gap-3">
        <H2>Trucks</H2>
        <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(260px, 100%), 1fr))' }}>
          {TRUCKS.map((t) => (
            <Card key={t.plate} className="gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-lg font-semibold">{t.plate}</span>
                <Chip tone={t.tone}>{t.state}</Chip>
              </div>
              <span className="text-sm text-muted">{t.who}</span>
              <span className="text-sm">{t.where}</span>
            </Card>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <H2>Bins</H2>
        <Table head={['Bin', 'How full', 'Full in', 'Battery', 'Plan']} widths={[32, 24, 14, 12, 18]} minWidth={720}>
          {[...bins.data]
            .sort((a, b) => b.fillPct - a.fillPct)
            .map((b) => (
              <tr key={b.binId}>
                <td className="font-medium">{binPlace(b.zoneId)}</td>
                <td>
                  <div className="flex items-center gap-3">
                    <span className="w-10">{Math.round(b.fillPct)}%</span>
                    <div className="flex-1">
                      <Bar pct={b.fillPct} color={fillColor(b.fillPct)} label={`${binPlace(b.zoneId)} ${Math.round(b.fillPct)}% full`} />
                    </div>
                  </div>
                </td>
                <td>{fullIn(b.hoursToFull)}</td>
                <td>{Math.round(b.batteryPct)}%</td>
                <td>{tierLabel(b.subscriberTier)}</td>
              </tr>
            ))}
        </Table>
      </section>
      <section className="flex flex-col gap-3">
        <H2>Areas that need a truck, from the nightly job</H2>
        <Table head={['Area', 'Bins', 'At 80% or more', 'Share at 80% or more', 'Average fill', 'Send a truck']} widths={[24, 12, 14, 18, 16, 16]} minWidth={680}>
          {batch.data.job3_waste_zone_readiness.map((z) => (
            <tr key={z.zone_id}>
              <td className="font-medium">{zoneName(z.zone_id)}</td>
              <td>{z.total_bins}</td>
              <td>{z.critical_bins_count}</td>
              <td>{Math.round(z.pct_over_threshold)}%</td>
              <td>{Math.round(z.avg_latest_fill_pct)}%</td>
              <td>{z.priority_dispatch ? <Chip tone="act">First</Chip> : <Chip tone="good">Can wait</Chip>}</td>
            </tr>
          ))}
        </Table>
        <BatchNote data={batch.data} source={batch.source} />
      </section>
      <ReportsQueue domain="waste" title="Waste reports to sort" />
    </Page>
  );
}
