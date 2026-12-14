import { combineSources, useApi, zoneName, type DataSource, type EnergyFeeder, type SmartBin, type TrafficCorridor } from './api';
import { SAMPLE_BINS, SAMPLE_ENERGY, SAMPLE_TRAFFIC } from './samples';
import { useReports } from './reports';
import { simAge, useCityLive, type CityLive } from './sim';
import type { Tone } from './ui';

/** One open alert on the staff Alerts page, and one towards the count beside Alerts in the menu. */
export interface CityAlert {
  id: string;
  tone: Tone;
  title: string;
  domain: string;
  place: string;
  age: string;
  to: string;
  mine?: boolean;
}

const reportDomain = (domain: string): { label: string; to: string } => {
  if (domain === 'energy') return { label: 'Energy', to: '/power/alarms' };
  if (domain === 'traffic') return { label: 'Traffic', to: '/traffic/signals' };
  return { label: 'Waste', to: '/waste/ops' };
};

/** Flood and air have no live sensors in the API, so they come from the simulator while it runs and from samples otherwise. */
const floodAndAir = (live: CityLive | null): CityAlert[] => {
  if (!live) {
    return [
      { id: 'flood-odawna', tone: 'act', title: 'Drain at 78%, rain at 15:00', domain: 'Flooding', place: 'Odawna', age: '40 min', to: '/overview/emergency', mine: true },
      { id: 'air-kaneshie', tone: 'watch', title: 'Air unhealthy for children', domain: 'Air', place: 'Kaneshie', age: '3 h', to: '/overview/impact' },
    ];
  }
  return live.incidents
    .filter((i) => i.kind === 'flood' || i.kind === 'air')
    .map<CityAlert>((i) => ({
      id: i.id,
      tone: i.severity === 'act' ? 'act' : 'watch',
      title: i.title,
      domain: i.kind === 'flood' ? 'Flooding' : 'Air',
      place: i.areaName,
      age: simAge(live, i),
      to: i.kind === 'flood' ? '/overview/emergency' : '/overview/impact',
      mine: i.kind === 'flood',
    }));
};

/** Every open alert across the city, worst first: resident reports, the API's power, roads and bins, and flood and air. */
export function useCityAlerts(): { alerts: CityAlert[]; source: DataSource; simulated: boolean } {
  const energy = useApi<EnergyFeeder[]>('/api/v1/energy/state', SAMPLE_ENERGY);
  const traffic = useApi<TrafficCorridor[]>('/api/v1/traffic/state', SAMPLE_TRAFFIC);
  const bins = useApi<SmartBin[]>('/api/v1/waste/bins', SAMPLE_BINS);
  const reports = useReports().list;
  const live = useCityLive();

  const alerts: CityAlert[] = [
    ...reports
      .filter((r) => r.status !== 'resolved')
      .map<CityAlert>((r) => {
        const meta = reportDomain(r.domain);
        return { id: `report-${r.id}`, tone: 'watch', title: `Resident report #${r.id}: ${r.label}`, domain: meta.label, place: zoneName(r.zoneId), age: 'Just now', to: meta.to, mine: true };
      }),
    ...energy.data
      .filter((f) => f.lossOrFaultDetected)
      .map<CityAlert>((f, i) => ({
        id: f.feederId,
        tone: i === 0 ? 'act' : 'watch',
        title: i === 0 ? 'Suspected unmetered load' : 'Voltage low on feeder',
        domain: 'Energy',
        place: zoneName(f.zoneId),
        age: i === 0 ? '6 h' : '2 h',
        to: '/power/alarms',
        mine: i === 0,
      })),
    ...traffic.data
      .filter((t) => t.congestionLevel === 'SEVERE')
      .map<CityAlert>((t) => ({ id: t.zoneId, tone: 'act', title: `${t.corridorName} jammed`, domain: 'Traffic', place: zoneName(t.zoneId), age: '12 min', to: '/traffic/signals' })),
    ...bins.data
      .filter((b) => b.fillPct >= 90)
      .map<CityAlert>((b) => ({ id: b.binId, tone: 'watch', title: `Bin ${Math.round(b.fillPct)}% full`, domain: 'Waste', place: zoneName(b.zoneId), age: '1 h', to: '/waste/ops' })),
    ...floodAndAir(live),
    { id: 'water-osu', tone: 'watch', title: 'Pressure drop, possible leak', domain: 'Water', place: 'Osu', age: '4 h', to: '/overview/water' },
  ];
  alerts.sort((a, b) => Number(b.tone === 'act') - Number(a.tone === 'act'));
  return { alerts, source: combineSources(energy.source, traffic.source, bins.source), simulated: live !== null };
}
