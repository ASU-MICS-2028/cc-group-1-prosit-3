import React from 'react';
import { Button, Card, Chip, Note, Page, Bar, SAMPLE_SUMMARY, useApi, type CitySummary, type Tone } from '@smartcity/design';

const TARGETS: Array<{ target: string; status: string; tone: Tone; title: string; value: string; sub: string; pct: number }> = [
  { target: '11.1', status: 'Behind', tone: 'watch', title: 'Homes with safe water and sanitation', value: '72%', sub: 'Goal 90% by 2030; 68% in 2023', pct: 72 / 90 },
  { target: '11.2', status: 'Behind', tone: 'watch', title: 'People within 500 m of public transport', value: '61%', sub: 'Goal 80%; BRT plan would add 9 points', pct: 61 / 80 },
  { target: '11.3', status: 'On track', tone: 'good', title: 'Residents taking part in city decisions', value: '8,920', sub: 'Votes this month; 31 of 39 neighbourhoods', pct: 31 / 39 },
  { target: '11.5', status: 'On track', tone: 'good', title: 'People affected by floods each year', value: '4,100', sub: 'Down from 9,800 in 2022', pct: 0.8 },
  { target: '11.6', status: 'On track', tone: 'good', title: 'Waste collected and managed', value: '84%', sub: 'Goal 95%; sensors began July 2026', pct: 84 / 95 },
  { target: '11.6', status: 'Off track', tone: 'act', title: 'Days with unhealthy air (PM2.5)', value: '96 a year', sub: 'Harmattan months are worst; goal under 60', pct: 60 / 96 },
  { target: '11.7', status: 'Off track', tone: 'act', title: 'People within 400 m of green space', value: '38%', sub: 'Goal 60%; few new parks planned', pct: 38 / 60 },
];
const BAR: Record<Tone, string> = { good: '#13703A', watch: '#C77700', act: '#B0122A', ai: '#0066FF', neutral: '#686D76' };

export function Sdg11(): React.ReactElement {
  const summary = useApi<CitySummary>('/api/v1/analytics/summary', SAMPLE_SUMMARY);
  return (
    <Page title="SDG 11 progress" sub="How Accra is doing on the UN goal for safe, resilient and sustainable cities. Figures come from the open datasets on this site." back={{ to: '/opendata', label: 'All datasets' }} source={summary.source} actions={<Button variant="secondary" onClick={() => window.print()}>Download report, PDF</Button>}>
      <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(300px,1fr))]">
        {TARGETS.map((t) => (
          <Card key={t.title} className="flex flex-col gap-2">
            <span className="flex items-center justify-between text-xs text-muted">Target {t.target}<Chip tone={t.tone}>{t.status}</Chip></span>
            <span className="text-[15px] font-medium">{t.title}</span>
            <span className="text-[28px] font-semibold">{t.value}</span>
            <Bar pct={Math.min(100, t.pct * 100)} color={BAR[t.tone]} label={`${t.title}: progress towards goal`} />
            <span className="text-xs text-muted">{t.sub}</span>
          </Card>
        ))}
        <Card className="flex flex-col gap-2 bg-brand-tint">
          <span className="text-xs text-brand-dark">Live from the city API · target 11.6</span>
          <span className="text-[15px] font-medium">Smart bins reporting right now</span>
          <span className="text-[28px] font-semibold">{summary.data.activeSmartBins}</span>
          <span className="text-xs text-muted">{summary.data.criticalBinsCount} need emptying now · {summary.data.activeSubscriptions} households and businesses subscribed</span>
        </Card>
      </div>
      <Note>Target figures are sample data. Method notes for each figure are linked in the PDF.</Note>
    </Page>
  );
}
