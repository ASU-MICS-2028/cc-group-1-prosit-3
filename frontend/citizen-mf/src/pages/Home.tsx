import React from 'react';
import { Link } from 'react-router-dom';
import { Bell, Car, CreditCard, ListChecks, Wind } from 'lucide-react';
import {
  Chip,
  CityLiveAlerts,
  SAMPLE_BINS,
  SAMPLE_ENERGY,
  SourceBadge,
  aqiWord,
  combineSources,
  residentIncidents,
  useApi,
  useArea,
  useCityLive,
  useLang,
  zoneName,
  type CityLive,
  type EnergyFeeder,
  type SmartBin,
  type Tone,
} from '@smartcity/design';

const SHORTCUTS = [
  { label: 'Pay', to: '/borlapass/pay', icon: CreditCard },
  { label: 'Air', to: '/citizen/air', icon: Wind },
  { label: 'Roads', to: '/accramove', icon: Car },
  { label: 'My reports', to: '/citizen/reports', icon: ListChecks },
];

type NearRow = { title: string; sub: string; right: React.ReactNode; to: string };

/**
 * The first row: the sample rain warning. While the simulator runs, warnings show in "Happening now" above,
 * so this row only says when there are none.
 */
const warning = (t: (s: string) => string, live: CityLive | null, area: string): NearRow | null => {
  if (!live) {
    return { title: t('Heavy rain from 15:00'), sub: t('Avoid Odawna and Circle by car'), right: <Chip tone="watch">{t('Watch')}</Chip>, to: '/accramove/planner' };
  }
  return residentIncidents(live, area).length > 0
    ? null
    : { title: t('No warnings right now'), sub: t('Roads, drains and air are fine'), right: <Chip tone="good">{t('Good')}</Chip>, to: '/citizen/notifications' };
};

const near = (t: (s: string) => string, live: CityLive | null, area: string): NearRow[] => [
  ...[warning(t, live, area)].filter((r): r is NearRow => r !== null),
  { title: t('Your bin was emptied'), sub: 'Truck GR 4821-23', right: <span className="text-[13px] text-muted">08:40</span>, to: '/borlapass' },
  { title: t('Blocked drain fixed'), sub: t('Your report from Monday'), right: <Chip tone="good">{t('Done')}</Chip>, to: '/citizen/reports' },
  { title: t('Buses first at Circle?'), sub: t('Vote closes Friday'), right: <span className="rounded-[14px] bg-brand px-3 py-1.5 text-[13px] font-medium text-white">{t('Vote')}</span>, to: '/community/proposal' },
];

export function Home(): React.ReactElement {
  const { t } = useLang();
  const area = useArea();
  const bins = useApi<SmartBin[]>(`/api/v1/waste/bins?zoneId=${area}`, SAMPLE_BINS.filter((b) => b.zoneId === area));
  const energy = useApi<EnergyFeeder[]>('/api/v1/energy/state', SAMPLE_ENERGY);
  const myBin = bins.data[0];
  const feeder = energy.data.find((f) => f.zoneId === area);
  const power: [string, Tone] = feeder ? (feeder.estimatedVoltageV < 212 ? [t('Low voltage'), 'watch'] : [t('On'), 'good']) : [t('On'), 'good'];
  // While staff run the city simulator, air and the warnings follow it; otherwise the samples stay.
  const live = useCityLive();
  const myAir = live?.zones?.find((z) => z.id === area);
  const unread = live ? residentIncidents(live, area).length : 2;

  return (
    <div className="mx-auto flex w-full max-w-[440px] flex-col gap-5 text-ink lg:mx-0 lg:grid lg:max-w-[1180px] lg:grid-cols-2 lg:items-start lg:gap-x-8 lg:gap-y-6">
      <header className="flex items-center gap-3 lg:col-span-2">
        <span aria-hidden="true" className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-tint text-[15px] font-semibold text-brand-dark">
          AB
        </span>
        <span className="flex flex-1 flex-col">
          <span className="text-[13px] text-muted">{t('Welcome back,')}</span>
          <span className="text-lg font-medium">Ama Boateng</span>
        </span>
        <Link to="/citizen/notifications" aria-label={t('Notifications, {n} new', { n: unread })} className="relative flex h-11 w-11 items-center justify-center rounded-full bg-raised hover:bg-line">
          <Bell className="h-5 w-5" />
          {unread > 0 ? <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-act" aria-hidden="true" /> : null}
        </Link>
      </header>

      <div className="flex flex-col gap-5">
        <CityLiveAlerts zoneIds={[area]} limit={2} />
        <section className="relative overflow-hidden rounded-card bg-hero p-5 text-white">
          <span aria-hidden="true" className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-[rgba(0,102,255,0.3)]" />
          <div className="relative flex items-center justify-between text-[13px] text-hero-muted">
            <span>{t('My area')}</span>
            <span>{t('Updated 2 min ago')}</span>
          </div>
          <p className="relative mt-1 text-2xl font-semibold">{zoneName(area)}</p>
          <div className="relative mt-4 grid grid-cols-2 gap-3 text-sm">
            <span className="flex flex-col rounded-2xl bg-hero-raised/60 p-3">
              <span className="text-xs text-hero-muted">{t('Air')}</span>
              {myAir ? `${t(aqiWord(myAir.aqi))} · AQI ${myAir.aqi}` : `${t('Good')} · AQI 54`}
            </span>
            <span className="flex flex-col rounded-2xl bg-hero-raised/60 p-3">
              <span className="text-xs text-hero-muted">{t('My bin')}</span>
              {myBin ? `${Math.round(myBin.fillPct)}%` : '—'} · {t('pickup Thu')}
            </span>
            <span className="flex flex-col rounded-2xl bg-hero-raised/60 p-3">
              <span className="text-xs text-hero-muted">{t('Power')}</span>
              {power[0]}
            </span>
            <span className="flex flex-col rounded-2xl bg-hero-raised/60 p-3">
              <span className="text-xs text-hero-muted">{t('Water')}</span>{t('On until 18:00')}
            </span>
          </div>
        </section>
        <div className="-mt-2 flex justify-center">
          <SourceBadge source={combineSources(bins.source, energy.source)} />
      </div>

      <nav aria-label={t('Shortcuts')} className="grid grid-cols-4 gap-2">
        {SHORTCUTS.map(({ label, to, icon: Icon }) => (
          <Link key={label} to={to} className="flex flex-col items-center gap-2 text-center text-[13px] text-ink">
            <span className="flex h-[54px] w-[54px] items-center justify-center rounded-full bg-raised hover:bg-line">
              <Icon className="h-[22px] w-[22px]" />
            </span>
            {t(label)}
          </Link>
        ))}
      </nav>
      </div>

      <section className="flex flex-col gap-1 lg:rounded-card lg:border lg:border-line lg:px-5 lg:py-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-medium">{t('Near you today')}</h2>
          <Link to="/citizen/notifications" className="text-sm font-medium text-brand-dark">
            {t('See all')}
          </Link>
        </div>
        {near(t, live, area).map((n) => (
          <Link key={n.title} to={n.to} className="flex items-center gap-3 border-b border-line py-3 text-ink last:border-b-0">
            <span className="flex flex-1 flex-col">
              <span className="text-[15px] font-medium">{n.title}</span>
              <span className="text-xs text-muted">{n.sub}</span>
            </span>
            {n.right}
          </Link>
        ))}
      </section>
    </div>
  );
}
