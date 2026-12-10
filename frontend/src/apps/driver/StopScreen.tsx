import {
  ArrowLeft,
  Ban,
  Camera,
  Check,
  Info,
  Lock,
  OctagonAlert,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { ErrorState, FillBar, Fresh, OfflineBanner, Sheet, Sk, Tag } from '../../components/ui';
import { fmtTime } from '../../lib/format';
import { binName } from '../../lib/names';
import { href, navigate } from '../../lib/router';
import { useConnection, useForcedState, type Resource } from '../../lib/runtime';
import { binStatus, SENSOR_SILENT_AFTER_MS } from '../../lib/status';
import type { DispatchPlan, DispatchStop, SmartBin } from '../../types/smartCity';
import { legText, useTruckPosition } from './RouteScreen';
import { ACCESS, type DriverLog, type LogEntry, type SkipReason } from './state';

const REASONS: { reason: SkipReason; icon: LucideIcon }[] = [
  { reason: 'Blocked', icon: Ban },
  { reason: 'Gate locked', icon: Lock },
  { reason: 'Bin damaged', icon: TriangleAlert },
  { reason: 'Unsafe', icon: OctagonAlert },
];

function PhotoButton({ count, onAdd }: { count: number; onAdd: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture="environment"
        className="visually-hidden"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          if (e.target.files?.length) onAdd();
          e.target.value = '';
        }}
      />
      <button
        type="button"
        className="btn quiet"
        style={{ alignSelf: 'flex-start', padding: '0 4px', height: 48, fontSize: 18 }}
        onClick={() => input.current?.click()}
      >
        {count > 0 ? (
          <Check className="i s24" aria-hidden="true" />
        ) : (
          <Camera className="i s24" aria-hidden="true" />
        )}
        {count > 0 ? 'Photo added' : 'Add a photo (optional)'}
      </button>
    </>
  );
}

export function StopScreen({
  binId,
  plan,
  bins,
  stops,
  log,
  setLog,
  onCollect,
}: {
  binId: string;
  plan: Resource<DispatchPlan>;
  bins: Resource<SmartBin[]>;
  stops: DispatchStop[];
  log: DriverLog;
  setLog: (binId: string, entry: LogEntry | null) => void;
  onCollect: (binId: string, photo: boolean, nextBinId: string | null) => void;
}) {
  const { online } = useConnection();
  const forced = useForcedState();
  const me = useTruckPosition(stops, log);
  const [photos, setPhotos] = useState(0);
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState<SkipReason | null>(null);
  const index = stops.findIndex((s) => s.binId === binId);
  const stop = stops[index];
  const bin = bins.data?.find((b) => b.binId === binId);
  const nextStop = stops.find((s) => s.binId !== binId && !log[s.binId]) ?? null;

  const head = (
    <header
      className="row"
      style={{
        gap: 4,
        minHeight: 64,
        padding: '0 8px',
        background: 'var(--color-bg-card)',
        borderBottom: '1px solid var(--color-border-hairline)',
      }}
    >
      <a className="iconbtn" href={href('/driver')} aria-label="Back to route">
        <ArrowLeft className="i" aria-hidden="true" />
      </a>
      <span className="lg" style={{ flex: 1 }}>
        {stop ? `Stop ${index + 1} of ${stops.length}` : 'Stop'}
      </span>
    </header>
  );

  if (plan.status === 'loading' || (bins.status === 'loading' && !bin)) {
    return (
      <>
        {head}
        <div
          className="col"
          style={{ gap: 16, padding: '20px 16px' }}
          aria-busy="true"
          aria-label="Loading this stop"
        >
          <Sk w="70%" h={32} />
          <Sk h={120} r={12} />
          <Sk h={64} r={12} />
        </div>
      </>
    );
  }
  if (!stop) {
    return (
      <>
        {head}
        <div className="pad" style={{ paddingTop: 16 }}>
          {plan.status === 'error' ? (
            <ErrorState what="Couldn't load this stop" onRetry={plan.reload} />
          ) : (
            <section className="card col" style={{ padding: 16, gap: 12 }}>
              <h1 className="lg">This stop isn&apos;t on today&apos;s route</h1>
              <p className="t2">The office may have moved it to another truck.</p>
              <a className="btn primary sz-56" href={href('/driver')}>
                Back to route
              </a>
            </section>
          )}
        </div>
      </>
    );
  }

  const entry = log[binId];
  const fill = bin?.fillPct ?? stop.fillPct;
  const updated = bin ? new Date(bin.lastUpdatedUtc) : null;
  // `?state=empty` shows the no-reading state for review.
  const silent =
    forced === 'empty' ||
    (updated ? Date.now() - updated.getTime() > SENSOR_SILENT_AFTER_MS : false);
  const st = binStatus(silent ? null : fill);
  const access = ACCESS[binId];
  const disabled = Boolean(entry);

  return (
    <>
      {!online && (
        <OfflineBanner>
          You&apos;re offline. Tap Collected as usual. It sends when you&apos;re back.
        </OfflineBanner>
      )}
      {head}
      <div className="col" style={{ gap: 16, padding: '20px 16px 16px' }}>
        <div className="col" style={{ gap: 4 }}>
          {!entry && (
            <span className="p-caption t2">
              {nextStop === null ? 'Last stop · ' : ''}
              {legText(me, stop)}
            </span>
          )}
          <h1 className="xl">{binName(binId)}</h1>
        </div>
        {entry && (
          <div className={`note ${entry.status === 'collected' ? 'info' : 'warn'}`} role="status">
            <Info className="i" aria-hidden="true" />
            <span>
              {entry.status === 'collected'
                ? `Collected at ${fmtTime(entry.at)}.`
                : `Marked couldn't collect at ${fmtTime(entry.at)}: ${entry.reason?.toLowerCase()}.`}
            </span>
          </div>
        )}
        <section className="card col" style={{ padding: 16, gap: 10 }}>
          {silent ? (
            <>
              <div className="row sp">
                <span className="col" style={{ gap: 4 }}>
                  <span className="p-caption t2">Fill level</span>
                  <span className="xl t2">No reading</span>
                </span>
                <Tag kind="unknown" />
              </div>
              <span className="p-caption t2">
                The bin sensor stopped sending at {updated ? fmtTime(updated) : 'an unknown time'}.
                Check the bin and collect it if it needs it.
              </span>
              <span className="fresh offline">
                <i />
                Offline since {updated ? fmtTime(updated) : 'unknown'}
              </span>
            </>
          ) : (
            <>
              <div className="row sp" style={{ alignItems: 'flex-end' }}>
                <span className="col" style={{ gap: 4 }}>
                  <span className="p-caption t2">Fill level</span>
                  <span className="big">{Math.round(fill)}%</span>
                </span>
                <Tag kind={st.kind}>{st.word}</Tag>
              </div>
              <FillBar pct={fill} kind={st.kind} />
              <Fresh at={updated} fromCache={bins.fromCache} />
            </>
          )}
        </section>
        <section
          className="row"
          style={{
            gap: 12,
            alignItems: 'flex-start',
            padding: '14px 16px',
            borderRadius: 12,
            background: 'var(--color-bg-raised)',
          }}
        >
          {access ? (
            <Lock className="i s24" aria-hidden="true" />
          ) : (
            <Info className="i s24" aria-hidden="true" />
          )}
          <span className="col" style={{ gap: 2 }}>
            <span style={{ fontWeight: 500 }}>Access</span>
            <span className="p-caption">{access ?? 'No access notes for this stop.'}</span>
          </span>
        </section>
        {!disabled && <PhotoButton count={photos} onAdd={() => setPhotos((n) => n + 1)} />}
      </div>
      <div className="drv-foot">
        {disabled ? (
          <a
            className="btn primary sz-56"
            href={href(nextStop ? `/driver/stop/${nextStop.binId}` : '/driver')}
          >
            {nextStop ? 'Go to the next stop' : 'Back to route'}
          </a>
        ) : (
          <>
            <button
              type="button"
              className="btn primary sz-56"
              onClick={() => onCollect(binId, photos > 0, nextStop?.binId ?? null)}
            >
              <Check className="i" aria-hidden="true" />
              Collected
            </button>
            <button type="button" className="btn secondary sz-56" onClick={() => setAsking(true)}>
              Couldn&apos;t collect
            </button>
          </>
        )}
      </div>
      {asking && (
        <Sheet
          title="Why couldn't you collect?"
          label="Why couldn't you collect?"
          onClose={() => setAsking(false)}
        >
          <div className="col" style={{ gap: 10 }} role="radiogroup" aria-label="Reason">
            {REASONS.map(({ reason: r, icon: Icon }) => (
              <button
                key={r}
                type="button"
                role="radio"
                aria-checked={reason === r}
                className="bigrow"
                style={
                  reason === r
                    ? {
                        border: '2px solid var(--color-accent)',
                        background: 'var(--color-accent-subtle)',
                      }
                    : undefined
                }
                onClick={() => setReason(r)}
              >
                <Icon className="i s24" aria-hidden="true" />
                {r}
              </button>
            ))}
          </div>
          <PhotoButton count={photos} onAdd={() => setPhotos((n) => n + 1)} />
          <button
            type="button"
            className="btn primary sz-56"
            disabled={!reason}
            onClick={() => {
              if (!reason) return;
              setLog(binId, { status: 'skipped', at: Date.now(), reason, photo: photos > 0 });
              setAsking(false);
              navigate(nextStop ? `/driver/stop/${nextStop.binId}` : '/driver');
            }}
          >
            Send and go to the next stop
          </button>
        </Sheet>
      )}
    </>
  );
}
