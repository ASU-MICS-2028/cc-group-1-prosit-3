import {
  Bell,
  ChartLine,
  ChevronDown,
  Cpu,
  LayoutDashboard,
  MapPin,
  MessageSquare,
  Radio,
  Scale,
  Settings,
  TrafficCone,
  Trash2,
  Users,
  Waves,
  Wind,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { buildAlerts } from '../../api/mockApi';
import { smartCityApi } from '../../api/smartCityApi';
import { Fresh, OfflineBanner } from '../../components/ui';
import { fmtTime } from '../../lib/format';
import { ZONE_IDS, ZONES } from '../../lib/names';
import { href, useRoute } from '../../lib/router';
import { useConnection, useResource } from '../../lib/runtime';
import { load, save } from '../../lib/storage';
import type { EnergyFeederState, SmartBin, TrafficCorridorState } from '../../types/smartCity';
import { Alerts } from './Alerts';
import { ConsoleContext, OFFICER, RANGE_LABEL, type ConsoleData, type Range } from './data';
import { Decisions } from './Decisions';
import { Overview } from './Overview';
import { Traffic } from './Traffic';

interface NavItem {
  key: string;
  label: string;
  icon: LucideIcon;
  /** Tier 1 screens that are built. */
  built?: boolean;
}

const NAV: NavItem[] = [
  { key: '', label: 'Overview', icon: LayoutDashboard, built: true },
  { key: 'alerts', label: 'Alerts', icon: Bell, built: true },
  { key: 'waste', label: 'Waste', icon: Trash2 },
  { key: 'traffic', label: 'Traffic', icon: TrafficCone, built: true },
  { key: 'energy', label: 'Energy', icon: Zap },
  { key: 'water', label: 'Water & flooding', icon: Waves },
  { key: 'air', label: 'Air', icon: Wind },
  { key: 'reports', label: 'Reports', icon: MessageSquare },
  { key: 'decisions', label: 'Decisions', icon: Scale, built: true },
  { key: 'models', label: 'Models', icon: Cpu },
  { key: 'sensors', label: 'Sensors', icon: Radio },
  { key: 'analytics', label: 'Analytics', icon: ChartLine },
  { key: 'say', label: 'Have your say', icon: Users },
  { key: 'settings', label: 'Settings', icon: Settings },
];

const TITLES: Record<string, string> = {
  '': 'City overview',
  alerts: 'Alerts',
  traffic: 'Traffic',
  decisions: 'Decision log',
};

function Header({
  title,
  data,
  setArea,
  setRange,
}: {
  title: string;
  data: ConsoleData;
  setArea: (z: string) => void;
  setRange: (r: Range) => void;
}) {
  return (
    <header className="hdr">
      <h1>{title}</h1>
      <label className="sel" style={{ position: 'relative' }}>
        <MapPin className="i s16" aria-hidden="true" />
        <span className="t2">Area</span>
        <select
          value={data.area}
          onChange={(e) => setArea(e.target.value)}
          style={{
            appearance: 'none',
            border: 0,
            background: 'transparent',
            font: 'inherit',
            color: 'inherit',
            paddingRight: 20,
            cursor: 'pointer',
          }}
        >
          <option value="">All pilot areas</option>
          {ZONE_IDS.map((z) => (
            <option key={z} value={z}>
              {ZONES[z].name}
            </option>
          ))}
        </select>
        <ChevronDown
          className="i s16"
          aria-hidden="true"
          style={{ position: 'absolute', right: 10, pointerEvents: 'none' }}
        />
      </label>
      <span className="seg" role="group" aria-label="Time range">
        {(Object.keys(RANGE_LABEL) as Range[]).map((r) => (
          <button
            key={r}
            type="button"
            className={data.range === r ? 'on' : ''}
            aria-pressed={data.range === r}
            onClick={() => setRange(r)}
          >
            {RANGE_LABEL[r]}
          </button>
        ))}
      </span>
      {data.loading ? (
        <span className="fresh recent">
          <i />
          Loading…
        </span>
      ) : (
        <Fresh at={data.updatedAt} fromCache={data.fromCache} />
      )}
      <span className="sel" style={{ gap: 10 }}>
        <span
          aria-hidden="true"
          style={{
            width: 24,
            height: 24,
            borderRadius: '50%',
            background: 'var(--color-bg-raised)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            font: '500 11px/1 var(--font-sans)',
          }}
        >
          {OFFICER.initials}
        </span>
        {OFFICER.name}
      </span>
    </header>
  );
}

function Later({ label }: { label: string }) {
  return (
    <section className="card col" style={{ padding: '32px', gap: 10, alignItems: 'flex-start' }}>
      <h2 className="d-section">{label} isn&apos;t built yet</h2>
      <p className="d-body t2">
        This screen is in Tier 2 of the design. The overview, alerts, traffic and decision log are
        ready.
      </p>
      <a className="link" href={href('/console')}>
        Back to the overview
      </a>
    </section>
  );
}

export function ConsoleApp() {
  const segs = useRoute().segments;
  const page = segs[1] ?? '';
  const { online, since } = useConnection();
  const [area, setAreaState] = useState(() => load('console:area', ''));
  const [range, setRange] = useState<Range>('today');
  const [alertNonce, setAlertNonce] = useState(0);
  const bins = useResource('bins', () => smartCityApi.getBins(), {
    empty: [] as SmartBin[],
    refreshMs: 30_000,
  });
  const traffic = useResource('traffic', smartCityApi.getTrafficStates, {
    empty: [] as TrafficCorridorState[],
    refreshMs: 30_000,
  });
  const energy = useResource('energy', smartCityApi.getEnergyStates, {
    empty: [] as EnergyFeederState[],
    refreshMs: 60_000,
  });

  const setArea = (z: string) => {
    save('console:area', z);
    setAreaState(z);
  };

  const alerts = useMemo(
    () => {
      if (!bins.data || !traffic.data || !energy.data) return [];
      const empty = bins.data.length === 0 && traffic.data.length === 0 && energy.data.length === 0;
      if (empty) return [];
      return buildAlerts(bins.data, traffic.data, energy.data).filter(
        (a) => !area || a.zoneId === area,
      );
    },
    // alertNonce re-reads the saved alert state after an action
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bins.data, traffic.data, energy.data, area, alertNonce],
  );

  const stamps = [bins.updatedAt, traffic.updatedAt].filter((d): d is Date => d != null);
  const data: ConsoleData = {
    area,
    range,
    bins,
    traffic,
    energy,
    alerts,
    refreshAlerts: () => setAlertNonce((n) => n + 1),
    loading: [bins, traffic, energy].some((r) => r.status === 'loading'),
    failed: [bins, traffic, energy].some((r) => r.status === 'error'),
    updatedAt: stamps.length ? new Date(Math.min(...stamps.map((d) => d.getTime()))) : null,
    fromCache: bins.fromCache || traffic.fromCache,
  };

  const item = NAV.find((n) => n.key === page) ?? NAV[0];
  const open = alerts.filter((a) => a.status !== 'Resolved').length;
  let content: ReactNode;
  if (!item.built) content = <Later label={item.label} />;
  else if (page === 'alerts') content = <Alerts selectedId={segs[2]} />;
  else if (page === 'traffic') content = <Traffic />;
  else if (page === 'decisions') content = <Decisions />;
  else content = <Overview />;

  return (
    <ConsoleContext.Provider value={data}>
      <div className="ds app" style={{ display: 'flex', minHeight: '100vh' }}>
        <nav className="sb" aria-label="Console">
          <span className="brand">SmartCity Accra</span>
          {NAV.map((n) => {
            const on = n.key === item.key;
            const count = n.key === 'alerts' && !data.loading ? open : null;
            return (
              <a
                key={n.key}
                href={href(n.key ? `/console/${n.key}` : '/console')}
                className={on ? 'on' : ''}
                aria-current={on ? 'page' : undefined}
                aria-disabled={n.built ? undefined : 'true'}
                title={n.built ? undefined : 'Tier 2, not built yet'}
              >
                <n.icon className="i s18" aria-hidden="true" />
                {n.label}
                {count != null && count > 0 && <span className="n">{count}</span>}
              </a>
            );
          })}
        </nav>
        <div className="main">
          {!online && (
            <OfflineBanner console>
              You&apos;re offline{since ? ` since ${fmtTime(since)}` : ''}. Figures are frozen at
              that time, and suggestions can&apos;t be accepted or changed until you&apos;re back.
            </OfflineBanner>
          )}
          <Header
            title={TITLES[item.key] ?? item.label}
            data={data}
            setArea={setArea}
            setRange={setRange}
          />
          <main
            className="body col"
            style={{ gap: 16, padding: '24px 32px 48px', flex: 1, minWidth: 0 }}
          >
            {content}
          </main>
        </div>
      </div>
    </ConsoleContext.Provider>
  );
}
