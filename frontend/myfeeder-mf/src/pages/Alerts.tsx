import React from 'react';
import { AlertTriangle, CalendarClock, Info } from 'lucide-react';
import { CitizenPage, Note, SAMPLE_ENERGY, SAMPLE_ESTIMATION, combineSources, useApi, zoneName, type EnergyFeeder, type StateEstimation } from '@smartcity/design';
import { feederState } from './Status';

export function Alerts(): React.ReactElement {
  const energy = useApi<EnergyFeeder[]>('/api/v1/energy/state', SAMPLE_ENERGY);
  const est = useApi<StateEstimation>('/api/v1/analytics/estimation', SAMPLE_ESTIMATION);
  const live = energy.data
    .filter((f) => feederState(f).tone !== 'good')
    .map((f) => {
      const s = feederState(f);
      return { key: f.feederId, icon: AlertTriangle, tone: s.tone, title: `${s.label} in ${zoneName(f.zoneId)}`, body: `${s.say} Now ${Math.round(f.estimatedVoltageV)} V.`, when: 'Now' };
    });
  const planned = [
    { key: 'p1', icon: CalendarClock, tone: 'ai' as const, title: 'Planned work in East Legon', body: 'Saturday 9 am to 1 pm, transformer swap on Lagos Avenue.', when: 'Sat' },
    { key: 'p2', icon: Info, tone: 'neutral' as const, title: 'Evening load is high', body: 'Between 7 and 9 pm, use irons and kettles one at a time to keep voltage up.', when: 'Daily' },
  ];
  const all = [...live, ...planned];
  const bg: Record<string, string> = { act: 'border border-act bg-act-bg', watch: 'bg-watch-bg', ai: 'bg-brand-tint', neutral: 'bg-raised', good: 'bg-raised' };

  return (
    <CitizenPage title="Power advisories" back={{ to: '/myfeeder', label: 'Back to MyFeeder' }} source={combineSources(energy.source, est.source)}>
      <ul className="flex flex-col gap-3">
        {all.map((a) => {
          const Icon = a.icon;
          return (
            <li key={a.key} className={`flex gap-3 rounded-[18px] p-4 ${bg[a.tone] ?? 'bg-raised'}`}>
              <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="flex flex-1 flex-col gap-0.5">
                <span className="flex justify-between gap-3 text-[15px] font-medium">{a.title}<span className="text-xs font-normal text-muted">{a.when}</span></span>
                <span className="text-[13px] text-muted">{a.body}</span>
              </span>
            </li>
          );
        })}
      </ul>
      <Note>
        The grid model estimates about {est.data.energy_wls_loss_pct.toFixed(1)}% of power is lost across the network, mostly in {est.data.energy_flagged_zones.map(zoneName).join(' and ')}. Sag alerts also come by SMS.
      </Note>
    </CitizenPage>
  );
}
