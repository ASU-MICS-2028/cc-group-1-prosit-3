import { Camera, House, Map as MapIcon, MessageSquare, User } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { reportsApi } from '../../api/mockApi';
import { flush } from '../../lib/outbox';
import { href, useRoute } from '../../lib/router';
import { useConnection, useForcedState } from '../../lib/runtime';
import type { NewReport } from '../../types/redesign';
import { AirQuality } from './AirQuality';
import { Home } from './Home';
import { Plans } from './Plans';
import { Report } from './Report';

const TABS = [
  { key: 'home', path: '/resident', label: 'Home', long: 'Home', icon: House },
  {
    key: 'report',
    path: '/resident/report',
    label: 'Report',
    long: 'Report a problem',
    icon: Camera,
  },
  { key: 'area', path: '/resident/air', label: 'My area', long: 'My area', icon: MapIcon },
  {
    key: 'say',
    path: '/resident/say',
    label: 'Have your say',
    long: 'Have your say',
    icon: MessageSquare,
  },
  { key: 'me', path: '/resident/plans', label: 'Me', long: 'Me', icon: User },
] as const;

type TabKey = (typeof TABS)[number]['key'];

function Shell({ on, flow, children }: { on: TabKey; flow?: boolean; children: ReactNode }) {
  return (
    <div className={`ds res${flow ? ' flow' : ''}`}>
      <nav className="sb" aria-label="Main">
        <span className="brand">SmartCity Accra</span>
        {TABS.map((t) => (
          <a
            key={t.key}
            href={href(t.path)}
            className={on === t.key ? 'on' : ''}
            aria-current={on === t.key ? 'page' : undefined}
            style={
              t.key === 'report' && on !== t.key
                ? { color: 'var(--color-text-accent)', fontWeight: 500 }
                : undefined
            }
          >
            <t.icon className="i s18" aria-hidden="true" />
            {t.long}
          </a>
        ))}
      </nav>
      <main className="res-main">{children}</main>
      <nav className="tabbar" aria-label="Main">
        {TABS.map((t) =>
          t.key === 'report' ? (
            <a key={t.key} href={href(t.path)} className={`rep${on === t.key ? ' on' : ''}`}>
              <span className="dot">
                <t.icon className="i" aria-hidden="true" />
              </span>
              {t.label}
            </a>
          ) : (
            <a
              key={t.key}
              href={href(t.path)}
              className={on === t.key ? 'on' : ''}
              aria-current={on === t.key ? 'page' : undefined}
            >
              <t.icon className="i s24" aria-hidden="true" />
              {t.label}
            </a>
          ),
        )}
      </nav>
    </div>
  );
}

function Later({ title }: { title: string }) {
  return (
    <div className="pad col" style={{ gap: 12, paddingTop: 24 }}>
      <h1 className="p-title">{title}</h1>
      <p className="p-body t2">This screen is in Tier 2 of the design and isn&apos;t built yet.</p>
      <a className="link" href={href('/resident')}>
        Back to home
      </a>
    </div>
  );
}

/** Sends reports saved while offline once the connection is back. */
function useSendSavedReports(): void {
  const { online } = useConnection();
  const forced = useForcedState();
  useEffect(() => {
    if (!online || forced) return;
    void flush({
      report: async (item) => {
        await reportsApi.create(item.payload as NewReport);
      },
    });
  }, [online, forced]);
}

export function ResidentApp() {
  const page = useRoute().segments[1] ?? '';
  useSendSavedReports();
  switch (page) {
    case 'report':
      return (
        <Shell on="report" flow>
          <Report />
        </Shell>
      );
    case 'air':
      return (
        <Shell on="area">
          <AirQuality />
        </Shell>
      );
    case 'plans':
      return (
        <Shell on="me">
          <Plans />
        </Shell>
      );
    case 'say':
      return (
        <Shell on="say">
          <Later title="Have your say" />
        </Shell>
      );
    default:
      return (
        <Shell on="home">
          <Home />
        </Shell>
      );
  }
}
