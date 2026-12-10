import type { ReactNode } from 'react';
import { OfflineBanner } from '../../components/ui';
import { fmtDay, fmtTime } from '../../lib/format';
import { href, useRoute } from '../../lib/router';
import { useConnection } from '../../lib/runtime';
import { load } from '../../lib/storage';
import { DatasetPage } from './DatasetPage';
import { SdgPage } from './SdgPage';

const NAV = [
  { key: 'today', label: 'City today', path: '/portal/today' },
  { key: 'data', label: 'Open data', path: '/portal/data/traffic-hourly' },
  { key: 'sdg11', label: 'SDG 11', path: '/portal/sdg11' },
  { key: 'say', label: 'Have your say', path: '/portal/say' },
  { key: 'privacy', label: 'Privacy', path: '/portal/privacy' },
];

function Later({ title }: { title: string }) {
  return (
    <section className="col" style={{ gap: 12 }}>
      <h1 className="d-title" style={{ fontSize: 36, lineHeight: '44px' }}>
        {title}
      </h1>
      <p className="d-body t2">This page is in Tier 2 of the design and isn&apos;t built yet.</p>
      <a className="link" href={href('/portal/sdg11')}>
        See how Accra is doing on SDG 11
      </a>
    </section>
  );
}

export function PortalApp() {
  const segs = useRoute().segments;
  const page = segs[1] ?? 'sdg11';
  const { online } = useConnection();
  const lastVisit = load<number | null>('lastGoodUpdate', null);
  let content: ReactNode;
  if (page === 'data') content = <DatasetPage id={segs[2] ?? 'traffic-hourly'} />;
  else if (page === 'sdg11') content = <SdgPage />;
  else content = <Later title={NAV.find((n) => n.key === page)?.label ?? 'Page'} />;

  return (
    <div className="ds" style={{ minHeight: '100vh', background: 'var(--color-bg-page)' }}>
      <header className="pnav">
        <span className="brand">SmartCity Accra</span>
        <nav aria-label="Main" className="row" style={{ gap: 24, flexWrap: 'wrap' }}>
          {NAV.map((n) => (
            <a
              key={n.key}
              href={href(n.path)}
              className={n.key === page ? 'on' : ''}
              aria-current={n.key === page ? 'page' : undefined}
            >
              {n.label}
            </a>
          ))}
        </nav>
        <span style={{ marginLeft: 'auto' }} className="d-caption t2">
          A pilot with the Accra Metropolitan Assembly
        </span>
      </header>
      {!online && (
        <OfflineBanner console>
          You&apos;re offline. This page is the copy saved on your last visit
          {lastVisit ? `, ${fmtDay(lastVisit)} at ${fmtTime(lastVisit)}` : ''}.
        </OfflineBanner>
      )}
      <main className="wrap">{content}</main>
    </div>
  );
}
