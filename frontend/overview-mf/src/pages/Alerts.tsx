import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Chip, Page, Segmented, combineSources, SAMPLE_BINS, SAMPLE_ENERGY, SAMPLE_TRAFFIC, useApi, useReports, zoneName, type EnergyFeeder, type SmartBin, type Tone, type TrafficCorridor } from '@smartcity/design';
import { TextResidents } from '../components/TextResidents';

interface Alert {
  id: string;
  tone: Tone;
  title: string;
  domain: string;
  place: string;
  age: string;
  to: string;
  mine?: boolean;
}

type Filter = 'open' | 'mine' | 'resolved';

export function Alerts(): React.ReactElement {
  const [filter, setFilter] = useState<Filter>('open');
  const energy = useApi<EnergyFeeder[]>('/api/v1/energy/state', SAMPLE_ENERGY);
  const traffic = useApi<TrafficCorridor[]>('/api/v1/traffic/state', SAMPLE_TRAFFIC);
  const bins = useApi<SmartBin[]>('/api/v1/waste/bins', SAMPLE_BINS);
  const reports = useReports().list;

  const reportDomainLabel = (domain: string): { label: string; to: string } => {
    if (domain === 'energy') return { label: 'Energy', to: '/power/alarms' };
    if (domain === 'traffic') return { label: 'Traffic', to: '/traffic/signals' };
    return { label: 'Waste', to: '/waste/ops' };
  };

  const alerts: Alert[] = [
    ...reports
      .filter((r) => r.status !== 'resolved')
      .map<Alert>((r) => {
        const meta = reportDomainLabel(r.domain);
        return {
          id: `report-${r.id}`,
          tone: 'watch',
          title: `Resident report #${r.id}: ${r.label}`,
          domain: meta.label,
          place: zoneName(r.zoneId),
          age: 'Just now',
          to: meta.to,
          mine: true,
        };
      }),
    ...energy.data
      .filter((f) => f.lossOrFaultDetected)
      .map<Alert>((f, i) => ({
        id: f.feederId,
        tone: i === 0 ? 'act' : 'watch',
        title: i === 0 ? 'Suspected unmetered load' : 'Voltage low on feeder',
        domain: 'Energy',
        place: zoneName(f.zoneId),
        age: i === 0 ? '6 h' : '2 h',
        to: '/power/alarms',
        mine: i === 0,
      })),
    { id: 'flood-odawna', tone: 'act', title: 'Drain at 78%, rain at 15:00', domain: 'Flooding', place: 'Odawna', age: '40 min', to: '/overview/emergency', mine: true },
    ...traffic.data
      .filter((t) => t.congestionLevel === 'SEVERE')
      .map<Alert>((t) => ({ id: t.zoneId, tone: 'act', title: `${t.corridorName} jammed`, domain: 'Traffic', place: zoneName(t.zoneId), age: '12 min', to: '/traffic/signals' })),
    ...bins.data
      .filter((b) => b.fillPct >= 90)
      .map<Alert>((b) => ({ id: b.binId, tone: 'watch', title: `Bin ${Math.round(b.fillPct)}% full`, domain: 'Waste', place: zoneName(b.zoneId), age: '1 h', to: '/waste/ops' })),
    { id: 'air-kaneshie', tone: 'watch', title: 'Air unhealthy for children', domain: 'Air', place: 'Kaneshie', age: '3 h', to: '/overview/impact' },
    { id: 'water-osu', tone: 'watch', title: 'Pressure drop, possible leak', domain: 'Water', place: 'Osu', age: '4 h', to: '/overview/water' },
  ];
  const resolved: Alert[] = [
    { id: 'r1', tone: 'good', title: 'Camera back online', domain: 'Traffic', place: 'Kaneshie First Light', age: '13:00', to: '/traffic' },
    { id: 'r2', tone: 'good', title: 'Bins emptied', domain: 'Waste', place: 'Osu', age: '09:40', to: '/waste/ops' },
  ];
  const shown = filter === 'open' ? alerts : filter === 'mine' ? alerts.filter((a) => a.mine) : resolved;

  return (
    <Page
      title="Alerts"
      sub="Every alert across the city, worst first. Open one to see why it was raised and what to do."
      source={combineSources(energy.source, traffic.source, bins.source)}
      actions={
        <Segmented
          label="Which alerts"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'open', label: `Open · ${alerts.length}` },
            { value: 'mine', label: `Mine · ${alerts.filter((a) => a.mine).length}` },
            { value: 'resolved', label: 'Resolved' },
          ]}
        />
      }
    >
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <ul className="flex flex-col rounded-card border border-line px-5">
        {shown.map((a) => (
          <li key={a.id} className="border-b border-line last:border-b-0">
            <Link to={a.to} className="flex flex-wrap items-center gap-3 py-3.5 text-ink hover:text-brand-dark">
              <span className="w-[92px] shrink-0">
                <Chip tone={a.tone}>{a.tone === 'act' ? 'Act now' : a.tone === 'watch' ? 'Watch' : 'Resolved'}</Chip>
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[15px] font-medium">{a.title}</span>
                <span className="text-xs text-muted">
                  {a.domain} · {a.place} · {a.age}
                </span>
              </span>
              <span className="text-[13px] font-medium text-brand-dark">Open</span>
            </Link>
          </li>
        ))}
      </ul>
      <TextResidents />
      </div>
    </Page>
  );
}
