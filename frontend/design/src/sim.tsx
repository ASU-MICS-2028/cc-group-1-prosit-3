import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CloudRain, Car, Trash2, Wind, Zap, type LucideIcon } from 'lucide-react';
import { getJson } from './api';
import { Chip, type Tone } from './ui';

/*
 * The city simulator (backend/SmartCityAccra.Api/Simulation). Staff run it from /overview/simulator;
 * every other screen reads /api/v1/city/live, which only ever holds open incidents and drain levels.
 */

export type SimKind = 'flood' | 'traffic' | 'power' | 'air' | 'bin' | 'waste' | 'sms' | 'system' | string;

export interface SimZone {
  id: string;
  name: string;
  corridor: string;
  lat: number;
  lng: number;
  vehicles: number;
  speedKmh: number;
  binFillPct: number;
  loadKw: number;
  meterKw: number;
  voltageV: number;
  pm25: number;
  aqi: number;
  state: 'good' | 'watch' | 'act' | string;
}

export interface SimDrain {
  id: string;
  name: string;
  zoneId: string;
  lat: number;
  lng: number;
  levelPct: number;
  peakPct: number;
  state: 'good' | 'watch' | 'act' | string;
  /** A drain crew sent from a flood alert: on the way, clearing, or none. Missing from an older API. */
  crew?: 'on_the_way' | 'clearing' | string | null;
}

export interface SimIncident {
  id: string;
  kind: SimKind;
  zoneId: string;
  areaName: string;
  severity: 'watch' | 'act' | string;
  title: string;
  detail: string;
  lat: number;
  lng: number;
  startedAt: string;
  resolvedAt: string | null;
  texted: boolean;
  /** The same news worded for residents (no staff actions). Empty from an older API. */
  residentDetail?: string;
}

export interface SimFeedItem {
  seq: number;
  at: string;
  kind: SimKind;
  tone: Tone | string;
  text: string;
}

export interface SimOption {
  id: string;
  name: string;
  sub: string;
  active: boolean;
}

export interface SimulatorState {
  running: boolean;
  scenario: string;
  speed: string;
  sendTexts: boolean;
  simTime: string;
  startedAtUtc: string | null;
  stopsAtUtc: string | null;
  ticks: number;
  rainMmPerHr: number;
  zones: SimZone[];
  drains: SimDrain[];
  truck: { plate: string; zoneId: string; headingTo: string | null; lat: number; lng: number; binsToday: number };
  incidents: SimIncident[];
  feed: SimFeedItem[];
  scenarios: SimOption[];
  events: SimOption[];
  /** True for "City runs itself": the city picks its own normal and abnormal periods. */
  autonomous: boolean;
  /** The part of the day, such as "Morning rush", and a note on what that means. */
  phase: string;
  phaseNote: string;
  /** True while any event (rain, jam, fault, dust) is running. */
  abnormal: boolean;
  lastDecision: string | null;
  pipeline: SimPipeline;
}

/** How the city's readings reach the app: straight into the API, or through IoT Core and Kinesis. */
export interface SimPipeline {
  route: 'api' | 'cloud' | string;
  environment: string;
  readingsSent: number;
  lastSentAt: string | null;
  readingsPickedUp: number;
  gatewaySeenAt: string | null;
  gatewayConnected: boolean;
  readingsArrived: number;
  lastArrivedAt: string | null;
  secondsToArrive: number | null;
}

/** One area on the live feed: air, road speed and the fullest bin. */
export interface CityLiveZone {
  id: string;
  name: string;
  aqi: number;
  speedKmh: number;
  binFillPct: number;
  state: 'good' | 'watch' | 'act' | string;
}

export interface CityLive {
  simulated: boolean;
  simTime: string;
  rainMmPerHr: number;
  drains: SimDrain[];
  incidents: SimIncident[];
  /** Missing from an older API. */
  zones?: CityLiveZone[] | null;
}

export const SIM_ICON: Record<string, LucideIcon> = { flood: CloudRain, traffic: Car, power: Zap, air: Wind, bin: Trash2, waste: Trash2 };

/** The simulator's clock, shown as Accra time (UTC all year). */
export const simClock = (iso: string): string => {
  const d = new Date(iso);
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
};

/** Reads `path` now and then every `ms` while the page is open. `data` stays null until the first answer. */
export function usePoll<T>(path: string, ms: number): { data: T | null; failed: boolean; refresh: () => void; set: (value: T) => void } {
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    let stop = false;
    const controller = new AbortController();
    const load = (): void => {
      getJson<T>(path, controller.signal)
        .then((v) => {
          if (!stop) {
            setData(v);
            setFailed(false);
          }
        })
        .catch(() => {
          if (!stop) {
            setFailed(true);
          }
        });
    };
    load();
    const id = window.setInterval(load, ms);
    return () => {
      stop = true;
      controller.abort();
      window.clearInterval(id);
    };
  }, [path, ms, nonce]);
  const refresh = useCallback(() => setNonce((n) => n + 1), []);
  return { data, failed, refresh, set: setData };
}

/**
 * The simulated city while it is running or has run, otherwise null, so a screen keeps its own sample
 * numbers until a staff member starts the simulator. Reads /api/v1/city/live every 5 seconds.
 */
export function useCityLive(): CityLive | null {
  const { data } = usePoll<CityLive>('/api/v1/city/live', 5000);
  return data && data.simulated ? data : null;
}

/** The fullest drain, or undefined when the feed has none. */
export const worstDrain = (live: CityLive): SimDrain | undefined => [...live.drains].sort((a, b) => b.levelPct - a.levelPct)[0];

/** The area with the worst air, or undefined when the feed has no areas. */
export const worstAir = (live: CityLive): CityLiveZone | undefined => [...(live.zones ?? [])].sort((a, b) => b.aqi - a.aqi)[0];

/** How long an incident has been open on the simulator's clock: "Just now", "25 min", "2 h". */
export const simAge = (live: CityLive, i: SimIncident): string => {
  const min = Math.max(0, Math.round((new Date(live.simTime).getTime() - new Date(i.startedAt).getTime()) / 60000));
  return min < 1 ? 'Just now' : min < 60 ? `${min} min` : `${Math.floor(min / 60)} h`;
};

/** What residents may see, their own area first and then the worst: everything but bins, which are for crews. */
export const residentIncidents = (live: CityLive, area?: string): SimIncident[] =>
  live.incidents
    .filter((i) => i.kind !== 'bin')
    .sort((a, b) => Number(b.zoneId === area) - Number(a.zoneId === area) || Number(b.severity === 'act') - Number(a.severity === 'act'));

/** The plain word for an air index, as the US EPA bands name it. */
export const aqiWord = (aqi: number): string =>
  aqi <= 50 ? 'Good' : aqi <= 100 ? 'Moderate' : aqi <= 150 ? 'Unhealthy for some' : aqi <= 200 ? 'Unhealthy' : 'Very unhealthy';

/** Open incidents from the city, for residents and the staff overview. Shows nothing when all is quiet. */
export function CityLiveAlerts({ zoneIds, staff, limit = 3 }: { zoneIds?: readonly string[]; staff?: boolean; limit?: number }): React.ReactElement | null {
  const { data } = usePoll<CityLive>('/api/v1/city/live', 5000);
  if (!data) {
    return null;
  }
  const all = data.incidents.filter((i) => i.kind !== 'bin' || staff);
  const mine = zoneIds ? all.filter((i) => zoneIds.includes(i.zoneId)) : [];
  const shown = (zoneIds ? [...mine, ...all.filter((i) => !zoneIds.includes(i.zoneId))] : all)
    .sort((a, b) => Number(b.severity === 'act') - Number(a.severity === 'act'))
    .slice(0, limit);
  if (shown.length === 0) {
    return null;
  }
  return (
    <section aria-label="Happening now in Accra" className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2 text-[13px] text-muted">
        <span className="flex items-center gap-2 font-medium text-ink">
          <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-act opacity-60" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-act" />
          </span>
          Happening now
        </span>
        <span>Simulated city · {simClock(data.simTime)}</span>
      </div>
      {shown.map((i) => {
        const Icon = SIM_ICON[i.kind] ?? CloudRain;
        const body = (
          <>
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${i.severity === 'act' ? 'bg-act-bg text-act' : 'bg-watch-bg text-watch'}`}>
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-sm font-medium">{i.title}</span>
              <span className="text-[13px] text-muted">{staff ? i.detail : i.residentDetail || i.detail}</span>
            </span>
            <Chip tone={i.severity === 'act' ? 'act' : 'watch'}>{i.severity === 'act' ? 'Act now' : 'Watch'}</Chip>
          </>
        );
        const cls = `flex items-center gap-3 rounded-2xl border p-3 ${i.severity === 'act' ? 'border-act/40 bg-act-bg/50' : 'border-line bg-raised'}`;
        return staff ? (
          <Link key={i.id} to="/overview/simulator" className={`${cls} hover:border-brand`}>{body}</Link>
        ) : (
          <div key={i.id} className={cls}>{body}</div>
        );
      })}
    </section>
  );
}
