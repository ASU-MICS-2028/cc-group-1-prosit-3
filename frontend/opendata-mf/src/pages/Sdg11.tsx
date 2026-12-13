import React from 'react';
import { Button, Card, Chip, Note, Page, Bar, SAMPLE_SDG11, SAMPLE_SUMMARY, combineSources, useApi, type CitySummary, type Sdg11Report, type SdgIndicator, type Tone } from '@smartcity/design';

const STATUS: Record<SdgIndicator['status'], { label: string; tone: Tone }> = {
  on_track: { label: 'On track', tone: 'good' },
  behind: { label: 'Behind', tone: 'watch' },
  off_track: { label: 'Off track', tone: 'act' },
};
const BAR: Record<Tone, string> = { good: '#13703A', watch: '#C77700', act: '#B0122A', ai: '#0066FF', neutral: '#686D76' };

export function Sdg11(): React.ReactElement {
  const summary = useApi<CitySummary>('/api/v1/analytics/summary', SAMPLE_SUMMARY);
  const report = useApi<Sdg11Report>('/api/v1/opendata/sdg11', SAMPLE_SDG11);
  return (
    <Page title="SDG 11 progress" sub="How Accra is doing on the UN goal for safe, resilient and sustainable cities. Figures come from the open datasets on this site." back={{ to: '/opendata', label: 'All datasets' }} source={combineSources(summary.source, report.source)} actions={<Button variant="secondary" onClick={() => window.print()}>Download report, PDF</Button>}>
      <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(300px,1fr))]">
        {report.data.indicators.map((t) => (
          <Card key={t.indicatorId} className="flex flex-col gap-2">
            <span className="flex items-center justify-between text-xs text-muted">
              Target {t.target}{t.source === 'live' ? ' · live' : ''}
              <Chip tone={STATUS[t.status].tone}>{STATUS[t.status].label}</Chip>
            </span>
            <span className="text-[15px] font-medium">{t.title}</span>
            <span className="text-[28px] font-semibold">{t.value}</span>
            <Bar pct={Math.min(100, t.progressPct)} color={BAR[STATUS[t.status].tone]} label={`${t.title}: progress towards goal`} />
            <span className="text-xs text-muted">{t.detail}</span>
          </Card>
        ))}
        <Card className="flex flex-col gap-2 bg-brand-tint">
          <span className="text-xs text-brand-dark">Live from the city API · target 11.6</span>
          <span className="text-[15px] font-medium">Smart bins reporting right now</span>
          <span className="text-[28px] font-semibold">{summary.data.activeSmartBins}</span>
          <span className="text-xs text-muted">{summary.data.criticalBinsCount} need emptying now · {summary.data.activeSubscriptions} households and businesses subscribed</span>
        </Card>
      </div>
      <Note>
        {report.source === 'sample'
          ? 'Sample data. The city API could not be reached.'
          : 'Figures marked live are worked out from this platform right now. The others are the latest published figures, stored in the city API.'}
      </Note>
    </Page>
  );
}
