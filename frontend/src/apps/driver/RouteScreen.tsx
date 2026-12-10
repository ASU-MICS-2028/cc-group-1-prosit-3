import { CircleCheck, CircleHelp, Info, Lock, ThumbsDown, ThumbsUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import { MapView, type MapStop } from '../../components/MapView';
import { ErrorState, OfflineBanner, Sheet, Sk, SyncIndicator, Tag } from '../../components/ui';
import { fmtDuration, fmtTime } from '../../lib/format';
import { binName, distanceKm, ACCRA_CENTRE } from '../../lib/names';
import { useOutbox } from '../../lib/outbox';
import { href } from '../../lib/router';
import { useConnection, type Resource } from '../../lib/runtime';
import { binStatus } from '../../lib/status';
import type { DispatchPlan, DispatchStop } from '../../types/smartCity';
import { ACCESS, TRUCK, type DriverLog } from './state';

/** Where the truck is: the phone's location, else the last stop it finished at. */
export function useTruckPosition(stops: DispatchStop[], log: DriverLog): [number, number] {
  const [gps, setGps] = useState<[number, number] | null>(null);
  useEffect(() => {
    if (!('geolocation' in navigator)) return;
    const id = navigator.geolocation.watchPosition(
      (p) => setGps([p.coords.latitude, p.coords.longitude]),
      () => setGps(null),
      { enableHighAccuracy: true, maximumAge: 30_000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, []);
  if (gps) return gps;
  const done = stops
    .filter((s) => log[s.binId])
    .sort((a, b) => log[b.binId].at - log[a.binId].at)[0];
  if (done) return [done.lat, done.lng];
  const first = stops[0];
  return first ? [first.lat + 0.008, first.lng + 0.006] : ACCRA_CENTRE;
}

/** Distance and time at the corridor's current speed. */
export function legText(from: [number, number], to: DispatchStop): string {
  const km = distanceKm(from, [to.lat, to.lng]);
  const min = Math.max(1, Math.round((km / Math.max(8, to.corridorSpeedKmh || 20)) * 60));
  const dist = km < 1 ? `${Math.round(km * 10) * 100} m` : `${km.toFixed(1)} km`;
  return `${dist} · about ${fmtDuration(min)}`;
}

function Head({ done, total }: { done: number; total: number }) {
  return (
    <header
      className="row sp"
      style={{
        padding: '12px 16px',
        minHeight: 64,
        background: 'var(--color-bg-card)',
        borderBottom: '1px solid var(--color-border-hairline)',
      }}
    >
      <span className="col">
        <h1 className="lg">Today&apos;s route</h1>
        <span className="p-caption t2">
          Truck {TRUCK} ·{' '}
          {total > 0 && done === total
            ? `All ${total} stops done`
            : `${done} of ${total} stops done`}
        </span>
      </span>
    </header>
  );
}

function WhySheet({
  plan,
  stops,
  onClose,
}: {
  plan: DispatchPlan;
  stops: DispatchStop[];
  onClose: () => void;
}) {
  const [answer, setAnswer] = useState<'yes' | 'no' | null>(null);
  const top = [...stops].sort((a, b) => b.fillPct - a.fillPct).slice(0, 2);
  const slow = [...stops].sort((a, b) => a.corridorSpeedKmh - b.corridorSpeedKmh)[0];
  return (
    <Sheet title="Why this order?" label="Why this order" onClose={onClose}>
      <p>
        Fullest bins and slower roads first, so nothing overflows while the truck is stuck in
        traffic.
      </p>
      <dl className="kv2" style={{ fontSize: 16, lineHeight: '24px' }}>
        {top.map((s) => (
          <div key={s.binId} style={{ display: 'contents' }}>
            <dt className="t2">{binName(s.binId)}</dt>
            <dd>{Math.round(s.fillPct)}% full</dd>
          </div>
        ))}
        {slow && (
          <>
            <dt className="t2">Roads near {binName(slow.binId).split(',')[0]}</dt>
            <dd>about {Math.round(slow.corridorSpeedKmh)} km/h</dd>
          </>
        )}
      </dl>
      <p className="p-caption t2">
        Route planner 1.2, using traffic estimates from {fmtTime(plan.generatedAtUtc)}. Saves about{' '}
        {Math.round(plan.estimatedDistanceSavedPct)}% of the distance of a fixed round.
      </p>
      <div className="row" style={{ gap: 8 }}>
        {answer ? (
          <span className="p-caption t2" role="status">
            Thanks. The office sees this.
          </span>
        ) : (
          <>
            <span className="p-caption t2" style={{ flex: 1 }}>
              Was this helpful?
            </span>
            <button type="button" className="btn secondary sz-36" onClick={() => setAnswer('yes')}>
              <ThumbsUp className="i s18" aria-hidden="true" />
              Yes
            </button>
            <button type="button" className="btn secondary sz-36" onClick={() => setAnswer('no')}>
              <ThumbsDown className="i s18" aria-hidden="true" />
              No
            </button>
          </>
        )}
      </div>
      <button type="button" className="btn primary sz-56" onClick={onClose}>
        Got it
      </button>
    </Sheet>
  );
}

export function RouteScreen({
  plan,
  route,
  log,
}: {
  plan: Resource<DispatchPlan>;
  route: { stops: DispatchStop[]; added: DispatchStop[]; acknowledge: () => void };
  log: DriverLog;
}) {
  const { online } = useConnection();
  const queue = useOutbox(['collect']);
  const [why, setWhy] = useState(false);
  const { stops, added } = route;
  const me = useTruckPosition(stops, log);
  const doneCount = stops.filter((s) => log[s.binId]).length;
  const next = stops.find((s) => !log[s.binId]);
  const banner = !online && (
    <OfflineBanner>
      You&apos;re offline. Your route is saved on this phone. Collections send when you&apos;re
      back.
    </OfflineBanner>
  );

  if (plan.status === 'loading') {
    return (
      <>
        <Head done={0} total={0} />
        <div
          className="mapbox"
          style={{ height: 420 }}
          aria-busy="true"
          aria-label="Loading today's route"
        >
          <span className="plabel" style={{ left: 12, top: 12 }}>
            Loading today&apos;s route
          </span>
        </div>
        <div className="drv-sheet">
          <span className="handle" />
          <div className="card col" style={{ padding: 16, gap: 12 }}>
            <Sk w="60%" h={24} />
            <Sk w="40%" h={18} />
            <Sk h={40} />
            <Sk h={56} r={8} />
          </div>
          <Sk h={48} />
          <Sk h={48} />
        </div>
      </>
    );
  }
  if (plan.status === 'error' || !plan.data) {
    return (
      <>
        {banner}
        <Head done={0} total={0} />
        <div className="pad" style={{ paddingTop: 16 }}>
          <ErrorState
            what={
              online ? "Couldn't load today's route" : "Today's route isn't saved on this phone yet"
            }
            onRetry={plan.reload}
          />
        </div>
      </>
    );
  }

  const mapStops: MapStop[] = stops.map((s, i) => ({
    n: i + 1,
    lat: s.lat,
    lng: s.lng,
    state: log[s.binId] ? 'done' : s === next ? 'next' : 'todo',
    label: binName(s.binId),
    detail: log[s.binId]
      ? log[s.binId].status === 'collected'
        ? 'collected'
        : "couldn't collect"
      : `${Math.round(s.fillPct)}% full`,
  }));
  const doneLine = stops.filter((s) => log[s.binId]).map((s): [number, number] => [s.lat, s.lng]);
  const todoLine = stops.filter((s) => !log[s.binId]).map((s): [number, number] => [s.lat, s.lng]);
  const map = (h: number) => (
    <div style={{ position: 'relative' }}>
      <MapView
        title="Today's route"
        center={
          next ? [next.lat, next.lng] : stops[0] ? [stops[0].lat, stops[0].lng] : ACCRA_CENTRE
        }
        zoom={14}
        height={h}
        stops={mapStops}
        route={{ done: next ? [...doneLine, me] : doneLine, todo: next ? [me, ...todoLine] : [] }}
        me={next ? me : undefined}
        rounded={false}
        toolbar={
          next && online ? (
            <button
              type="button"
              className="btn secondary sz-36"
              style={{ boxShadow: 'var(--shadow-float)' }}
              onClick={() => setWhy(true)}
            >
              <CircleHelp className="i s18" aria-hidden="true" />
              Why this order?
            </button>
          ) : undefined
        }
      />
    </div>
  );

  if (!next) {
    const collected = stops.filter((s) => log[s.binId]?.status === 'collected').length;
    const skipped = stops.filter((s) => log[s.binId]?.status === 'skipped');
    const times = stops.map((s) => log[s.binId]?.at).filter((t): t is number => t != null);
    let km = 0;
    for (let i = 1; i < stops.length; i += 1)
      km += distanceKm([stops[i - 1].lat, stops[i - 1].lng], [stops[i].lat, stops[i].lng]);
    return (
      <>
        {banner}
        <Head done={doneCount} total={stops.length} />
        {stops.length > 0 && map(300)}
        <div className="col" style={{ gap: 16, padding: '20px 16px 32px' }}>
          <span
            className="row"
            style={{
              width: 56,
              height: 56,
              borderRadius: '50%',
              background: 'var(--color-good-bg)',
              color: 'var(--color-good-fg)',
              justifyContent: 'center',
            }}
          >
            <CircleCheck className="i s24" aria-hidden="true" />
          </span>
          <h2 className="xl">{stops.length ? 'Route done' : 'No stops for now'}</h2>
          {stops.length > 0 && (
            <dl className="kv2" style={{ fontSize: 18, lineHeight: '26px' }}>
              <dt className="t2">Collected</dt>
              <dd>
                {collected} {collected === 1 ? 'bin' : 'bins'}
              </dd>
              <dt className="t2">Couldn&apos;t collect</dt>
              <dd>
                {skipped.length === 0
                  ? 'None'
                  : `${skipped.length} ${skipped.length === 1 ? 'bin' : 'bins'}, ${[...new Set(skipped.map((s) => log[s.binId].reason?.toLowerCase()))].join(', ')}`}
              </dd>
              <dt className="t2">Distance</dt>
              <dd>{Math.max(1, Math.round(km))} km</dd>
              {times.length > 1 && (
                <>
                  <dt className="t2">Time</dt>
                  <dd>
                    {fmtDuration(Math.round((Math.max(...times) - Math.min(...times)) / 60_000))}
                  </dd>
                </>
              )}
            </dl>
          )}
          <p className="p-caption t2">
            No more stops for now. The office may add some; you&apos;ll see them here.
          </p>
          <SyncIndicator count={queue.items.length} />
          <a className="btn primary sz-56" href={href('/')}>
            End shift
          </a>
        </div>
      </>
    );
  }

  const nextFill = binStatus(next.fillPct);
  const nextIndex = stops.indexOf(next);
  const access = ACCESS[next.binId];
  return (
    <>
      {banner}
      <Head done={doneCount} total={stops.length} />
      {map(440)}
      <div className="drv-sheet">
        <span className="handle" />
        {added.length > 0 && (
          <div className="note info" role="status">
            <Info className="i" aria-hidden="true" />
            <span style={{ flex: 1 }}>
              <b style={{ fontWeight: 500 }}>
                {added.length} {added.length === 1 ? 'stop' : 'stops'} added near{' '}
                {binName(added[0].binId).split(',')[0]}
              </b>{' '}
              by the office. They&apos;re filling fast.{' '}
              <button
                type="button"
                className="link"
                style={{ background: 'none', border: 0, padding: 0, font: 'inherit' }}
                onClick={route.acknowledge}
              >
                Got it
              </button>
            </span>
          </div>
        )}
        {!online && (
          <SyncIndicator
            count={queue.items.length}
            label={
              queue.items.length === 1 ? 'collection not sent yet' : 'collections not sent yet'
            }
          />
        )}
        <section
          className="card col"
          style={{ padding: 16, gap: 12, border: '2px solid var(--color-accent)' }}
          aria-label="Next stop"
        >
          <div className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
            <span className="stopn next" style={{ position: 'static', margin: 0, flex: 'none' }}>
              {nextIndex + 1}
            </span>
            <span className="col" style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <span className="p-caption t2">Next stop</span>
              <span className="lg">{binName(next.binId)}</span>
              <span className="p-caption t2">{legText(me, next)}</span>
            </span>
            <span className="col" style={{ alignItems: 'flex-end', gap: 4 }}>
              <span className="xl">{Math.round(next.fillPct)}%</span>
              <Tag kind={nextFill.kind}>{nextFill.word}</Tag>
            </span>
          </div>
          {access && (
            <div
              className="row"
              style={{
                gap: 10,
                alignItems: 'flex-start',
                padding: '10px 12px',
                borderRadius: 8,
                background: 'var(--color-bg-raised)',
              }}
            >
              <Lock className="i" aria-hidden="true" />
              <span className="p-caption">{access}</span>
            </div>
          )}
          <a className="btn primary sz-56" href={href(`/driver/stop/${next.binId}`)}>
            I&apos;m at this stop
          </a>
        </section>
        {stops.length > 1 && (
          <>
            <h2 className="p-section" style={{ paddingTop: 4 }}>
              All stops
            </h2>
            <ol className="col">
              {stops.map((s, i) => {
                if (s === next) return null;
                const entry = log[s.binId];
                const st = binStatus(s.fillPct);
                const isNew = added.some((a) => a.binId === s.binId);
                return (
                  <li key={s.binId} className="stoprow">
                    <span
                      className={`stopn${entry ? ' done' : ''}`}
                      style={{ position: 'static', margin: 0, flex: 'none' }}
                    >
                      {i + 1}
                    </span>
                    <span className="col" style={{ flex: 1, minWidth: 0 }}>
                      <span className={entry ? 't2' : undefined}>
                        {binName(s.binId)}
                        {isNew && (
                          <span className="tag unknown" style={{ marginLeft: 6 }}>
                            New
                          </span>
                        )}
                      </span>
                      <span className="p-caption t2">
                        {entry
                          ? entry.status === 'collected'
                            ? `Collected ${fmtTime(entry.at)}`
                            : `Couldn't collect: ${entry.reason?.toLowerCase()}`
                          : `${Math.round(s.fillPct)}% full`}
                      </span>
                    </span>
                    {!entry && <Tag kind={st.kind}>{st.word}</Tag>}
                  </li>
                );
              })}
            </ol>
          </>
        )}
      </div>
      {why && plan.data && (
        <WhySheet
          plan={plan.data}
          stops={stops.filter((s) => !log[s.binId])}
          onClose={() => setWhy(false)}
        />
      )}
    </>
  );
}
