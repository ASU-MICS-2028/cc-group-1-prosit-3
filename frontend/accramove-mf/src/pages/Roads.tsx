import React from 'react';
import { Link } from 'react-router-dom';
import { Car } from 'lucide-react';
import { ButtonLink, Chip, CitizenPage, LoadingBlock, Note, SAMPLE_TRAFFIC, congestion, useApi, zoneName, type TrafficCorridor } from '@smartcity/design';

const ORDER: Record<string, number> = { SEVERE: 0, HIGH: 1, MODERATE: 2, FREE_FLOW: 3 };

export function Roads(): React.ReactElement {
  const traffic = useApi<TrafficCorridor[]>('/api/v1/traffic/state', SAMPLE_TRAFFIC);
  const roads = [...traffic.data].sort((a, b) => (ORDER[a.congestionLevel] ?? 9) - (ORDER[b.congestionLevel] ?? 9));
  const commute = traffic.data.find((t) => t.zoneId === 'AIRPORT') ?? roads[0];
  const c = commute ? congestion(commute.congestionLevel) : null;

  return (
    <CitizenPage title="AccraMove" back={{ to: '/citizen/services', label: 'Back to services' }} source={traffic.source}>
      {commute && c ? (
        <section className="relative overflow-hidden rounded-card bg-hero p-5 text-white">
          <span aria-hidden="true" className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-[rgba(0,102,255,0.3)]" />
          <p className="relative text-[13px] text-hero-muted">My usual trip · East Legon to Airport</p>
          <p className="relative mt-2 text-[22px] font-semibold">{c.label} on {commute.corridorName}</p>
          <p className="relative mt-1 text-[13px] text-hero-text">Cars moving at about {Math.round(commute.estimatedSpeedKmh)} km/h right now.</p>
          <ButtonLink to="/accramove/planner" variant="onDark" className="relative mt-4 h-10">
            When should I leave?
          </ButtonLink>
        </section>
      ) : null}
      <h2 className="text-[15px] font-medium">Roads right now</h2>
      {traffic.source === 'loading' ? (
        <LoadingBlock />
      ) : (
        <ul className="flex flex-col gap-2.5">
          {roads.map((r) => {
            const k = congestion(r.congestionLevel);
            return (
              <li key={r.zoneId} className="flex items-center gap-3 rounded-[18px] bg-raised p-3.5">
                <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-full bg-white">
                  <Car className="h-[18px] w-[18px] text-ink" />
                </span>
                <span className="flex flex-1 flex-col">
                  <span className="text-[15px] font-medium">{r.corridorName}</span>
                  <span className="text-xs text-muted">{zoneName(r.zoneId)} · {Math.round(r.estimatedSpeedKmh)} km/h</span>
                </span>
                <Chip tone={k.tone}>{k.label}</Chip>
              </li>
            );
          })}
        </ul>
      )}
      <Link to="/accramove/report" className="text-center text-sm font-medium text-brand-dark">Stuck in a jam or a broken light? Report it</Link>
      <Note>Speeds come from road cameras and sensors, cleaned up by the city&apos;s traffic model.</Note>
    </CitizenPage>
  );
}
