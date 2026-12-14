import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Chip, Page, Segmented, useCityAlerts, type CityAlert } from '@smartcity/design';
import { TextResidents } from '../components/TextResidents';

type Alert = CityAlert;

type Filter = 'open' | 'mine' | 'resolved';

export function Alerts(): React.ReactElement {
  const [filter, setFilter] = useState<Filter>('open');
  // Resident reports, the API's power, roads and bins, and flood and air from the simulator while it runs.
  const { alerts, source } = useCityAlerts();
  const resolved: Alert[] = [
    { id: 'r1', tone: 'good', title: 'Camera back online', domain: 'Traffic', place: 'Kaneshie First Light', age: '13:00', to: '/traffic' },
    { id: 'r2', tone: 'good', title: 'Bins emptied', domain: 'Waste', place: 'Osu', age: '09:40', to: '/waste/ops' },
  ];
  const shown = filter === 'open' ? alerts : filter === 'mine' ? alerts.filter((a) => a.mine) : resolved;

  return (
    <Page
      title="Alerts"
      sub="Every alert across the city, worst first. Open one to see why it was raised and what to do."
      source={source}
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
