import React from 'react';
import { Bar, Card, Fig, Figs, Grid, H2, Item, Note, Page, Table } from '@smartcity/design';

const STREAMS = [
  { name: 'Smart city services', what: 'Bill payment, permits, parking', who: 'Residents and businesses, small fee per payment', amount: 'GH₵ 1.9 m', share: 45 },
  { name: 'Data analytics', what: 'Reports and bulk feeds, never personal data', who: 'Banks, insurers, logistics firms, telcos', amount: 'GH₵ 1.6 m', share: 38 },
  { name: 'Partner cities', what: 'Licence and support for the open modules', who: 'Kumasi, Tamale, Lomé pilots', amount: 'GH₵ 0.7 m', share: 17 },
];

const SPLIT = [
  { label: 'Running costs', amount: 45, color: '#161622' },
  { label: 'Neighbourhood fund', amount: 25, color: '#0066FF' },
  { label: 'Training local staff', amount: 15, color: '#7EAEFF' },
  { label: 'New sensors', amount: 15, color: '#E6F0FF' },
];

export function Revenue(): React.ReactElement {
  return (
    <Page title="Revenue and savings" sub="How the platform pays for itself without charging residents for basic services or selling personal data.">
      <Figs>
        <Fig label="Income this year" value="GH₵ 4.2 m" sub="January to November" />
        <Fig label="Savings to the AMA" value="GH₵ 6.9 m" sub="Fuel, overtime, flood damage avoided" tone="good" />
        <Fig label="Cost to run" value="GH₵ 7.6 m" sub="Sensors, cloud, staff" />
        <Fig label="Covered by income and savings" value="147%" sub="Goal: over 100% from 2027" tone="good" />
      </Figs>

      <section className="flex flex-col gap-3">
        <H2>Where the money comes from</H2>
        <Table head={['Stream', 'Who pays', 'This year', 'Share of income']} widths={[30, 30, 14, 26]} minWidth={720}>
          {STREAMS.map((s) => (
            <tr key={s.name}>
              <td>
                <span className="block font-medium">{s.name}</span>
                <span className="text-xs text-muted">{s.what}</span>
              </td>
              <td>{s.who}</td>
              <td>{s.amount}</td>
              <td>
                <Bar pct={s.share} label={`${s.name}, ${s.share}% of income`} />
              </td>
            </tr>
          ))}
          <tr>
            <td>
              <span className="block font-medium">Efficiency savings</span>
              <span className="text-xs text-muted">Kept in the AMA budget, not charged</span>
            </td>
            <td>Saved, not paid</td>
            <td>GH₵ 6.9 m</td>
            <td className="text-xs text-muted">Counted separately</td>
          </tr>
        </Table>
      </section>

      <Grid>
        <Card>
          <H2>Where every GH₵ 100 goes</H2>
          <div className="flex h-[18px] overflow-hidden rounded-full" role="img" aria-label={SPLIT.map((s) => `GH₵ ${s.amount} ${s.label.toLowerCase()}`).join(', ')}>
            {SPLIT.map((s) => (
              <span key={s.label} style={{ width: `${s.amount}%`, background: s.color }} />
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2 text-sm">
            {SPLIT.map((s) => (
              <span key={s.label}>
                GH₵ {s.amount} {s.label.toLowerCase()}
              </span>
            ))}
          </div>
          <Note>The neighbourhood fund is spent by each area&apos;s association on what residents vote for.</Note>
        </Card>
        <Card>
          <H2>What stays free</H2>
          <div>
            <Item chip="Free" tone="good">Reporting problems, warnings, air and flood alerts, voting</Item>
            <Item chip="Free" tone="good">Open data and the API up to 5,000 requests an hour</Item>
            <Item chip="Free" tone="good">SMS and USSD for residents; the AMA pays the telco</Item>
            <Item chip="Never" tone="act">Selling names, phone numbers, locations or votes</Item>
          </div>
        </Card>
      </Grid>
      <Note>Sample figures for the design; the real model is in the group&apos;s FinOps report.</Note>
    </Page>
  );
}
