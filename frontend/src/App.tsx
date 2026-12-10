import { Building2, Landmark, Smartphone, Truck } from 'lucide-react';
import { lazy, Suspense, useEffect } from 'react';
import { href, useRoute } from './lib/router';
import { ConnectionProvider } from './lib/runtime';

// One chunk per app, so a resident's phone doesn't download the console.
const ResidentApp = lazy(() =>
  import('./apps/resident/ResidentApp').then((m) => ({ default: m.ResidentApp })),
);
const DriverApp = lazy(() =>
  import('./apps/driver/DriverApp').then((m) => ({ default: m.DriverApp })),
);
const ConsoleApp = lazy(() =>
  import('./apps/console/ConsoleApp').then((m) => ({ default: m.ConsoleApp })),
);
const PortalApp = lazy(() =>
  import('./apps/portal/PortalApp').then((m) => ({ default: m.PortalApp })),
);

const APPS = [
  {
    path: '/resident',
    icon: Smartphone,
    title: 'Resident app',
    about: 'Your bin, your area, and reporting a problem. Phone first.',
  },
  {
    path: '/driver',
    icon: Truck,
    title: 'Driver app',
    about: "Today's route and what to do at each stop. Big targets, works offline.",
  },
  {
    path: '/console',
    icon: Building2,
    title: 'AMA operations console',
    about: 'Overview, alerts, traffic suggestions and the decision log.',
  },
  {
    path: '/portal/sdg11',
    icon: Landmark,
    title: 'Public portal',
    about: 'How Accra is doing on SDG 11, and the open data behind it.',
  },
];

const STATES = ['offline', 'empty', 'loading', 'error'];

function Landing() {
  return (
    <div className="ds" style={{ minHeight: '100vh', background: 'var(--color-bg-page)' }}>
      <main className="landing">
        <div className="col" style={{ gap: 8 }}>
          <h1 className="d-title" style={{ fontSize: 36, lineHeight: '44px' }}>
            SmartCity Accra
          </h1>
          <p className="d-body t2" style={{ fontSize: 16, lineHeight: '26px', maxWidth: 640 }}>
            The Tier 1 screens from the design, one app per audience. Waste, traffic and energy
            figures come from the API; air, alerts for water and flooding, reports, decisions and
            open data are simulated until their endpoints land.
          </p>
        </div>
        <div className="landing-grid">
          {APPS.map((a) => (
            <a
              key={a.path}
              className="card col"
              href={href(a.path, false)}
              style={{ padding: 20, gap: 8, color: 'inherit' }}
            >
              <a.icon className="i s24" aria-hidden="true" />
              <span className="d-section">{a.title}</span>
              <span className="d-body t2">{a.about}</span>
            </a>
          ))}
        </div>
        <section className="card col" style={{ padding: 20, gap: 8, boxShadow: 'none' }}>
          <h2 className="d-section">Reviewing a screen state</h2>
          <p className="d-body t2">
            Add <code className="m-reading">?state=</code> to any screen&apos;s address to force a
            state: {STATES.join(', ')}. For example,{' '}
            <a className="link" href="#/console/alerts?state=offline">
              alerts while offline
            </a>{' '}
            or{' '}
            <a className="link" href="#/resident?state=loading">
              the resident home loading
            </a>
            . Links inside the app keep the state you picked.
          </p>
        </section>
      </main>
    </div>
  );
}

function Screens() {
  const app = useRoute().segments[0];
  switch (app) {
    case 'resident':
      return <ResidentApp />;
    case 'driver':
      return <DriverApp />;
    case 'console':
      return <ConsoleApp />;
    case 'portal':
      return <PortalApp />;
    default:
      return <Landing />;
  }
}

/** Light theme first; dark follows the system setting (spec 5.1). */
function useTheme(): void {
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const apply = () => {
      document.documentElement.dataset.theme = mq?.matches ? 'dark' : 'light';
    };
    apply();
    mq?.addEventListener?.('change', apply);
    return () => mq?.removeEventListener?.('change', apply);
  }, []);
}

export function App() {
  useTheme();
  return (
    <ConnectionProvider>
      <Suspense
        fallback={
          <div
            className="ds"
            style={{ minHeight: '100vh', background: 'var(--color-bg-page)' }}
            aria-busy="true"
          />
        }
      >
        <Screens />
      </Suspense>
    </ConnectionProvider>
  );
}

export default App;
