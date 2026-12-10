import {
  CircleCheck,
  Clock,
  CloudUpload,
  Info,
  RefreshCw,
  TriangleAlert,
  WifiOff,
  X,
} from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { fmtAgo, fmtTime, freshKind } from '../lib/format';
import type { StatusKind } from '../lib/names';
import { href } from '../lib/router';
import { useConnection, useNow } from '../lib/runtime';
import { aqiCategory, STATUS_WORD } from '../lib/status';

/** Lucide at the design system's stroke (CSS sets 1.5). */
export const ic = 'i';

export function Shape({ kind }: { kind: StatusKind }) {
  return (
    <span className={`shape ${kind}${kind === 'watch' ? ' strong' : ''}`} aria-hidden="true" />
  );
}

/** Status is always colour + shape + word. */
export function Tag({ kind, children }: { kind: StatusKind; children?: ReactNode }) {
  return (
    <span className={`tag ${kind}`}>
      <span className={`shape ${kind}`} aria-hidden="true" />
      {children ?? STATUS_WORD[kind]}
    </span>
  );
}

/**
 * The freshness mark (signature component). Live < 1 min, recent 1 to 15
 * min, stale > 15 min, offline shows when the connection dropped.
 */
export function Fresh({
  at,
  verb = 'Updated',
  fromCache,
}: {
  at: Date | null;
  verb?: string;
  fromCache?: boolean;
}) {
  const now = useNow();
  const { online, since } = useConnection();
  if (!online || fromCache) {
    const when = since ?? at;
    return (
      <span className="fresh offline">
        <i />
        {when ? `Offline since ${fmtTime(when)}` : 'Offline'}
      </span>
    );
  }
  if (!at) return null;
  const kind = freshKind(now - at.getTime());
  return (
    <span className={`fresh${kind === 'live' ? '' : ` ${kind}`}`}>
      <i />
      {verb} {fmtAgo(at, now)}
    </span>
  );
}

/** Batch numbers look different from live ones: a clock, never a dot. */
export function Batch({ children }: { children: ReactNode }) {
  return (
    <span className="batch">
      <Clock className="i s16" aria-hidden="true" />
      {children}
    </span>
  );
}

export function AqiChip({ aqi }: { aqi: number }) {
  const c = aqiCategory(aqi);
  return (
    <span className={`aqi ${c.cls}`}>
      <b>{aqi}</b> · {c.word}
    </span>
  );
}

export function FillBar({ pct, kind }: { pct: number; kind: StatusKind }) {
  const col: Record<StatusKind, string> = {
    good: 'var(--color-good-shape)',
    watch: 'var(--color-watch-shape-strong)',
    act: 'var(--color-act-shape)',
    unknown: 'var(--color-text-muted)',
  };
  return (
    <span
      className="bar"
      style={{ display: 'block' }}
      role="img"
      aria-label={`${Math.round(pct)}% full`}
    >
      <i style={{ width: `${Math.min(100, Math.max(0, pct))}%`, background: col[kind] }} />
    </span>
  );
}

export function OfflineBanner({
  children,
  console: wide,
}: {
  children: ReactNode;
  console?: boolean;
}) {
  return (
    <div
      className="inverse banner"
      role="status"
      style={wide ? { padding: '12px 32px' } : undefined}
    >
      <WifiOff className="i" aria-hidden="true" />
      <span>{children}</span>
    </div>
  );
}

export function Note({ tone, children }: { tone: 'info' | 'warn' | 'err'; children: ReactNode }) {
  const Icon = tone === 'info' ? Info : TriangleAlert;
  return (
    <div className={`note ${tone}`} role={tone === 'err' ? 'alert' : 'status'}>
      <Icon className="i" aria-hidden="true" />
      <span>{children}</span>
    </div>
  );
}

export function Sk({ w = '100%', h, r }: { w?: string; h: number; r?: number }) {
  return <span className="sk" style={{ display: 'block', width: w, height: h, borderRadius: r }} />;
}

export function Round({
  tone = 'raised',
  children,
}: {
  tone?: 'raised' | 'good';
  children: ReactNode;
}) {
  return (
    <span
      style={{
        width: 48,
        height: 48,
        borderRadius: '50%',
        flex: 'none',
        background: tone === 'good' ? 'var(--color-good-bg)' : 'var(--color-bg-raised)',
        color: tone === 'good' ? 'var(--color-good-fg)' : 'var(--color-text-primary)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {children}
    </span>
  );
}

export function Done({ children }: { children?: ReactNode }) {
  return (
    <Round tone="good">
      <CircleCheck className="i s24" aria-hidden="true" />
      {children}
    </Round>
  );
}

/** Error with what happened and what to try (spec 6.3). */
export function ErrorState({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <section
      className="card col"
      style={{ padding: '20px 16px', gap: 12, alignItems: 'flex-start' }}
      role="alert"
    >
      <Round>
        <TriangleAlert className="i s24" aria-hidden="true" />
      </Round>
      <h2 className="p-section">{what}</h2>
      <p className="p-body t2">
        The server didn&apos;t answer. Check your connection and try again.
      </p>
      <button type="button" className="btn secondary" onClick={onRetry}>
        <RefreshCw className="i" aria-hidden="true" />
        Try again
      </button>
    </section>
  );
}

export function SyncIndicator({
  count,
  label = 'not sent yet',
  queueHref,
}: {
  count: number;
  label?: string;
  queueHref?: string;
}) {
  if (count === 0) return null;
  return (
    <div className="card row sp" style={{ padding: '12px 16px', boxShadow: 'none' }} role="status">
      <span className="row p-caption" style={{ gap: 8 }}>
        <CloudUpload className="i" aria-hidden="true" />
        {count} {label}
      </span>
      {queueHref && (
        <a className="link p-caption" href={href(queueHref)}>
          See queue
        </a>
      )}
    </div>
  );
}

/** Phone bottom sheet with a grab handle and a close button. Focus moves into it. */
export function Sheet({
  title,
  onClose,
  children,
  label,
}: {
  title: ReactNode;
  onClose?: () => void;
  children: ReactNode;
  label: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus();
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);
  return (
    <>
      <div className="scrim" onClick={onClose} aria-hidden="true" style={{ position: 'fixed' }} />
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={label}
        ref={ref}
        tabIndex={-1}
        style={{ position: 'fixed', maxWidth: 560, margin: '0 auto', zIndex: 1000 }}
      >
        <span className="handle" />
        <div className="row sp">
          <h2 className="p-title">{title}</h2>
          {onClose && (
            <button type="button" className="iconbtn" aria-label="Close" onClick={onClose}>
              <X className="i" aria-hidden="true" />
            </button>
          )}
        </div>
        {children}
      </div>
    </>
  );
}

export function Toast({
  children,
  action,
  bottom = 88,
}: {
  children: ReactNode;
  action?: ReactNode;
  bottom?: number;
}) {
  return (
    <div
      className="toast"
      role="status"
      style={{
        position: 'fixed',
        left: 16,
        right: 16,
        bottom,
        maxWidth: 560,
        margin: '0 auto',
        zIndex: 1100,
      }}
    >
      <span className="shape good" aria-hidden="true" />
      <span style={{ flex: 1 }}>{children}</span>
      {action}
    </div>
  );
}

export interface ExplanationInputs {
  decision: ReactNode;
  inputs: { label: string; value: string }[];
  model: string;
}

/** "Why this?" card for every automated suggestion (spec 6.4). */
export function ExplanationCard({
  title = 'Why this?',
  subtitle,
  decision,
  inputs,
  model,
  children,
}: ExplanationInputs & { title?: string; subtitle?: string; children?: ReactNode }) {
  return (
    <section className="expl" aria-label={title}>
      <div className="row sp">
        <h2 className="d-section">{title}</h2>
        {subtitle && <span className="d-caption t2">{subtitle}</span>}
      </div>
      <p className="d-body" style={{ fontSize: 16, lineHeight: '24px' }}>
        {decision}
      </p>
      <dl className="kv2">
        {inputs.map((i) => (
          <div key={i.label} style={{ display: 'contents' }}>
            <dt className="t2">{i.label}</dt>
            <dd className="m-reading">{i.value}</dd>
          </div>
        ))}
      </dl>
      <p className="d-caption t2">{model}</p>
      {children}
    </section>
  );
}

export function DemoTag({ children }: { children: ReactNode }) {
  return (
    <span className="demo">
      <Info className="i s16" aria-hidden="true" />
      {children}
    </span>
  );
}

/** Shown on every public figure until real sensors replace the simulator (spec 13). */
export function PilotTag() {
  return <span className="demo">Pilot data, simulated until the sensors go live</span>;
}
