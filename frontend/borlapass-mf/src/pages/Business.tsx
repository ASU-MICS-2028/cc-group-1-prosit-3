import React, { useState } from 'react';
import { Bar, Button, Callout, Card, Field, Chip, Figs, Fig, H2, LoadingBlock, Note, Page, SAMPLE_BINS, SAMPLE_SUBSCRIPTIONS, Table, binPlace, combineSources, fillColor, fullIn, tierLabel, useApi, zoneName, inputClass, type SmartBin, type Subscription } from '@smartcity/design';

/** Commercial account: several bins on one plan, e.g. a market association. */
export function Business(): React.ReactElement {
  const subs = useApi<Subscription[]>('/api/v1/subscriptions', SAMPLE_SUBSCRIPTIONS);
  const bins = useApi<SmartBin[]>('/api/v1/waste/bins', SAMPLE_BINS);
  const source = combineSources(subs.source, bins.source);
  const commercialSubs = subs.data.filter((s) => s.tier.startsWith('commercial'));
  const commercialBins = bins.data.filter((b) => b.subscriberTier.startsWith('commercial')).sort((a, b) => b.fillPct - a.fillPct);
  const monthly = commercialSubs.reduce((t, s) => t + s.monthlyFeeGhs, 0);
  const nearFull = commercialBins.filter((b) => b.fillPct >= 75).length;
  const [adding, setAdding] = useState(false);
  const [site, setSite] = useState('');
  const [requested, setRequested] = useState<string[]>([]);

  return (
    <Page title="Commercial bins" sub="Makola Traders Association · all your sites on one plan" back={{ to: '/borlapass', label: 'Back to BorlaPass' }} source={source} actions={<Button variant="secondary" onClick={() => setAdding((a) => !a)}>{adding ? 'Close' : 'Add a bin'}</Button>}>
      {adding ? (
        <Card>
          <H2>Add a bin to this account</H2>
          <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); if (!site.trim()) return; setRequested((r) => [...r, site.trim()]); setSite(''); setAdding(false); }}>
            <span className="min-w-[240px] flex-1"><Field label="Where should it go?"><input className={inputClass} value={site} onChange={(e) => setSite(e.target.value)} placeholder="Stall row C, Makola Market" /></Field></span>
            <Button type="submit" disabled={!site.trim()}>Request bin</Button>
          </form>
        </Card>
      ) : null}
      {requested.map((r) => (
        <Callout key={r} tone="good">New sensor bin requested for {r}. It is added to this plan once it is fitted.</Callout>
      ))}
      <Figs>
        <Fig label="Bins on this account" value={commercialBins.length} />
        <Fig label="Nearly full" value={nearFull} tone={nearFull ? 'watch' : 'good'} sub="Trucks already booked" />
        <Fig label="Monthly bill" value={`GH₵ ${monthly}`} sub={`${commercialSubs.length} plans · ${tierLabel('commercial_247')}`} />
        <Fig label="Overflows this month" value="0" tone="good" sub="Down from 6 before sensors" />
      </Figs>
      <Card>
        <H2>Every bin, fullest first</H2>
        {source === 'loading' ? (
          <LoadingBlock />
        ) : (
          <Table head={['Bin', 'Where', 'How full', 'Full in', 'Battery', '']} widths={[18, 26, 24, 12, 10, 10]} caption="Commercial bins on this account">
            {commercialBins.map((b) => (
              <tr key={b.binId}>
                <td className="font-medium">{b.binId.replace('BIN_', '').replace(/_/g, ' ')}</td>
                <td>{binPlace(b.zoneId).includes(zoneName(b.zoneId)) ? binPlace(b.zoneId) : `${binPlace(b.zoneId)}, ${zoneName(b.zoneId)}`}</td>
                <td>
                  <span className="flex items-center gap-2">
                    <span className="flex-1"><Bar pct={b.fillPct} color={fillColor(b.fillPct)} label={`${b.binId} fill`} /></span>
                    <span className="w-10 text-right">{Math.round(b.fillPct)}%</span>
                  </span>
                </td>
                <td>{fullIn(b.hoursToFull)}</td>
                <td>{Math.round(b.batteryPct)}%</td>
                <td>{b.fillPct >= 90 ? <Chip tone="act">Truck coming</Chip> : b.fillPct >= 75 ? <Chip tone="watch">Booked</Chip> : <Chip tone="good">OK</Chip>}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      <Card>
        <H2>Plans and invoices</H2>
        <Table head={['Plan', 'Account', 'Where', 'Monthly', 'Status']} minWidth={560} caption="Commercial plans">
          {commercialSubs.map((s) => (
            <tr key={s.subscriptionId}>
              <td className="font-medium">{s.subscriptionId}</td>
              <td>{s.subscriberName}</td>
              <td>{zoneName(s.zoneId)}</td>
              <td>GH₵ {s.monthlyFeeGhs}</td>
              <td><Chip tone={s.status === 'ACTIVE' ? 'good' : 'watch'}>{s.status === 'ACTIVE' ? 'Active' : s.status}</Chip></td>
            </tr>
          ))}
        </Table>
        <Note className="mt-3">One invoice a month by MoMo or bank transfer. Prototype: invoices are not issued.</Note>
      </Card>
    </Page>
  );
}
