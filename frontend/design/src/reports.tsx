import React, { useCallback, useEffect, useState } from 'react';
import { Button, Card, Chip, H2, Note, Table, type Tone } from './ui';
import { ApiError, getBlobUrl, getJson, sendJson, type TelemetryReading } from './api';

/**
 * Residents' reports, shared by the resident app and the officials' dashboards through the city
 * API (/api/v1/reports). A resident sees the reports sent from their own device; staff see all of
 * them and move each from new to assigned to resolved. A report made with no connection waits in
 * this browser and is sent the next time a screen with reports opens.
 */
export type ReportStatus = 'new' | 'assigned' | 'resolved';

export interface CitizenReport {
  id: string;
  category?: string;
  label: string;
  domain: TelemetryReading['domain'];
  goesTo: string;
  zoneId: string;
  place?: string;
  latitude?: number | null;
  longitude?: number | null;
  notes: string;
  hasPhoto: boolean;
  photoUrl?: string | null;
  sentAt: string;
  updatedAt?: string;
  status: ReportStatus;
  sample?: boolean;
  /** Made with no connection; still waiting in this browser to be sent. */
  pending?: boolean;
}

/** What the report screen sends. `photo` is a JPEG data URL, already shrunk and blurred where the resident chose. */
export interface NewReport {
  category: string;
  label: string;
  domain: TelemetryReading['domain'];
  goesTo: string;
  zoneId: string;
  place: string;
  latitude?: number | null;
  longitude?: number | null;
  notes: string;
  photo?: string | null;
}

interface PendingReport extends NewReport {
  localId: string;
  sentAt: string;
}

const PENDING_KEY = 'smartcity.reports.pending';
const EVENT = 'smartcity:reports';

function readPending(): PendingReport[] {
  try {
    const list = JSON.parse(window.localStorage.getItem(PENDING_KEY) ?? '[]') as PendingReport[];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function writePending(list: PendingReport[]): void {
  try {
    window.localStorage.setItem(PENDING_KEY, JSON.stringify(list.slice(0, 20)));
  } catch {
    // Storage full (photos are large): keep the newest without photos.
    window.localStorage.setItem(PENDING_KEY, JSON.stringify(list.slice(0, 20).map((r) => ({ ...r, photo: null }))));
  }
}

const changed = (): void => {
  window.dispatchEvent(new Event(EVENT));
};

const body = (r: NewReport): Record<string, unknown> => ({
  category: r.category,
  label: r.label,
  domain: r.domain,
  goesTo: r.goesTo,
  zoneId: r.zoneId,
  place: r.place,
  latitude: r.latitude ?? null,
  longitude: r.longitude ?? null,
  notes: r.notes,
  photoBase64: r.photo ?? null,
});

/**
 * Sends a report to the city API. With no connection (or the API down) it is kept in this browser
 * and `queued` is true; a refused report (bad data) throws so the screen can say why.
 */
export async function sendReport(r: NewReport): Promise<{ report: CitizenReport; queued: boolean }> {
  try {
    const report = await sendJson<CitizenReport>('POST', '/api/v1/reports', body(r));
    changed();
    return { report, queued: false };
  } catch (e) {
    if (e instanceof ApiError && e.status >= 400 && e.status < 500) {
      throw e;
    }
    const localId = `L-${Date.now().toString(36).toUpperCase()}`;
    const sentAt = new Date().toISOString();
    writePending([{ ...r, localId, sentAt }, ...readPending()]);
    changed();
    return { report: { ...r, id: localId, hasPhoto: !!r.photo, sentAt, status: 'new', pending: true }, queued: true };
  }
}

let flushing = false;
/** Tries again to send reports made with no connection. */
export async function flushPending(): Promise<void> {
  if (flushing) return;
  const waiting = readPending();
  if (!waiting.length) return;
  flushing = true;
  const left: PendingReport[] = [];
  for (const p of waiting) {
    try {
      await sendJson('POST', '/api/v1/reports', body(p));
    } catch (e) {
      // Refused for good (4xx) is dropped; anything else waits for next time.
      if (!(e instanceof ApiError && e.status >= 400 && e.status < 500)) left.push(p);
    }
  }
  writePending(left);
  flushing = false;
  if (left.length !== waiting.length) changed();
}

export async function setReportStatus(id: string, status: ReportStatus): Promise<void> {
  await sendJson('PATCH', `/api/v1/reports/${encodeURIComponent(id)}/status`, { status });
  changed();
}

export interface ReportsState {
  list: CitizenReport[];
  /** live: from the API; offline: the API did not answer, so only reports waiting on this device show. */
  source: 'loading' | 'live' | 'offline';
}

/**
 * Reports from the API (a resident gets their own; staff get every report, or one domain's),
 * plus any still waiting on this device. Refreshes when a report is sent or changed, and every 30 s.
 */
export function useReports(domain?: TelemetryReading['domain']): ReportsState {
  const [state, setState] = useState<ReportsState>({ list: [], source: 'loading' });
  const load = useCallback(async (): Promise<void> => {
    await flushPending();
    const pending: CitizenReport[] = readPending().map((p) => ({ ...p, id: p.localId, hasPhoto: !!p.photo, status: 'new', pending: true }));
    const mine = pending.filter((p) => !domain || p.domain === domain);
    try {
      const live = await getJson<CitizenReport[]>(`/api/v1/reports${domain ? `?domain=${domain}` : ''}`);
      setState({ list: [...mine, ...live], source: 'live' });
    } catch {
      setState({ list: mine, source: 'offline' });
    }
  }, [domain]);
  useEffect(() => {
    void load();
    const refresh = (): void => void load();
    const timer = window.setInterval(refresh, 30_000);
    window.addEventListener(EVENT, refresh);
    window.addEventListener('online', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener(EVENT, refresh);
      window.removeEventListener('online', refresh);
    };
  }, [load]);
  return state;
}

/** A report's photo as a small picture; it is fetched with the role headers, so a plain img src would not work. */
export function ReportPhoto({ report, className = 'h-12 w-12' }: { report: CitizenReport; className?: string }): React.ReactElement | null {
  const [url, setUrl] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!report.photoUrl) return undefined;
    const ctl = new AbortController();
    let made: string | null = null;
    getBlobUrl(report.photoUrl, ctl.signal)
      .then((u) => {
        made = u;
        setUrl(u);
      })
      .catch(() => setUrl(null));
    return () => {
      ctl.abort();
      if (made) URL.revokeObjectURL(made);
    };
  }, [report.photoUrl]);
  if (!url) return null;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={`Open the photo for report ${report.id}`} className="shrink-0">
        <img src={url} alt="" className={`${className} rounded-lg object-cover`} />
      </button>
      {open ? (
        <div role="dialog" aria-modal="true" aria-label={`Photo for report ${report.id}`} className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onClick={() => setOpen(false)}>
          <img src={url} alt={`${report.label}, report ${report.id}`} className="max-h-full max-w-full rounded-lg" />
          <button type="button" className="absolute right-4 top-4 rounded-full bg-white px-3 py-1.5 text-sm font-medium text-ink" onClick={() => setOpen(false)}>
            Close
          </button>
        </div>
      ) : null}
    </>
  );
}

export const REPORT_STATUS: Record<ReportStatus, { label: string; tone: Tone }> = {
  new: { label: 'New', tone: 'watch' },
  assigned: { label: 'Crew assigned', tone: 'ai' },
  resolved: { label: 'Fixed', tone: 'good' },
};

const SAMPLE_QUEUE: CitizenReport[] = [
  { id: 'S-2471', label: 'Broken traffic light', domain: 'traffic', goesTo: 'Urban Roads', zoneId: 'CIRCLE', notes: 'All four lights dark at Circle, Ring Road side', hasPhoto: true, sentAt: '2026-12-12T07:15:00Z', status: 'new', sample: true },
  { id: 'S-2466', label: 'Traffic jam', domain: 'traffic', goesTo: 'Urban Roads and MTTD', zoneId: 'MADINA', notes: 'Broken-down trotro blocking Madina Zongo Junction', hasPhoto: false, sentAt: '2026-12-12T06:50:00Z', status: 'assigned', sample: true },
  { id: 'S-2478', label: 'Bin overflowing', domain: 'waste', goesTo: 'AMA Waste', zoneId: 'MAKOLA', notes: 'Bin by the fish market is overflowing onto the road', hasPhoto: true, sentAt: '2026-12-12T08:02:00Z', status: 'new', sample: true },
  { id: 'S-2470', label: 'Blocked drain', domain: 'waste', goesTo: 'AMA Waste', zoneId: 'EAST_LEGON', notes: 'Drain on Boundary Road full of plastic', hasPhoto: true, sentAt: '2026-12-12T07:42:00Z', status: 'assigned', sample: true },
  { id: 'S-2475', label: 'Power cut or flicker', domain: 'energy', goesTo: 'ECG', zoneId: 'MADINA', notes: 'Lights flickering since 6 am, fridge cut out twice', hasPhoto: false, sentAt: '2026-12-12T07:30:00Z', status: 'new', sample: true },
  { id: 'S-2462', label: 'Street light out', domain: 'energy', goesTo: 'AMA Works', zoneId: 'OSU', notes: 'Three street lights out on Oxford Street', hasPhoto: true, sentAt: '2026-12-11T19:10:00Z', status: 'resolved', sample: true },
];

const timeOf = (iso: string): string => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const placeOf = (zoneId: string): string => zoneId.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

/** Officials' triage queue: residents' reports for one domain, newest first, with assign and fix actions. */
export function ReportsQueue({ domain, title = 'Reports from residents' }: { domain: TelemetryReading['domain']; title?: string }): React.ReactElement {
  const { list, source } = useReports(domain);
  const [sampleStatus, setSampleStatus] = useState<Record<string, ReportStatus>>({});
  const [error, setError] = useState<string | null>(null);
  // Sample rows only while the API has no reports yet (or cannot be reached), so the screen is never empty in a demo.
  const showSamples = source !== 'loading' && !list.some((r) => !r.pending);
  const rows = [
    ...list,
    ...(showSamples ? SAMPLE_QUEUE.filter((r) => r.domain === domain).map((r) => ({ ...r, status: sampleStatus[r.id] ?? r.status })) : []),
  ];
  const open = rows.filter((r) => r.status !== 'resolved').length;
  const update = (r: CitizenReport, status: ReportStatus): void => {
    setError(null);
    if (r.sample) {
      setSampleStatus((s) => ({ ...s, [r.id]: status }));
      return;
    }
    setReportStatus(r.id, status).catch((e: unknown) => setError(e instanceof Error ? e.message : 'Could not change the report.'));
  };

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <H2>{title}</H2>
        <Chip tone={open ? 'watch' : 'good'}>{open} open</Chip>
      </div>
      <Table head={['Report', 'Where', 'Sent', 'State', '']} widths={[38, 16, 16, 14, 16]} minWidth={680} caption={`${title}, newest first`}>
        {rows.map((r) => {
          const st = REPORT_STATUS[r.status];
          return (
            <tr key={r.id}>
              <td>
                <span className="flex items-start gap-3">
                  {r.hasPhoto && !r.sample ? <ReportPhoto report={r} /> : null}
                  <span>
                    <span className="block font-medium">{r.label}{r.hasPhoto ? ' · photo' : ''}</span>
                    <span className="text-[13px] text-muted">{r.notes || 'No details given'} · #{r.id}{r.sample ? ' · sample' : ' · from AccraLife'}</span>
                  </span>
                </span>
              </td>
              <td>
                {r.place || placeOf(r.zoneId)}
                {r.latitude != null && r.longitude != null ? (
                  <span className="block text-[13px] text-muted">{r.latitude.toFixed(4)}, {r.longitude.toFixed(4)}</span>
                ) : null}
              </td>
              <td>{timeOf(r.sentAt)}</td>
              <td><Chip tone={st.tone}>{st.label}</Chip></td>
              <td>
                {r.pending ? (
                  <span className="text-[13px] text-muted">Not sent yet</span>
                ) : r.status === 'new' ? (
                  <Button variant="secondary" className="h-9 text-[13px]" onClick={() => update(r, 'assigned')}>Assign crew</Button>
                ) : r.status === 'assigned' ? (
                  <Button variant="secondary" className="h-9 text-[13px]" onClick={() => update(r, 'resolved')}>Mark fixed</Button>
                ) : (
                  <span className="text-[13px] text-muted">Resident told</span>
                )}
              </td>
            </tr>
          );
        })}
      </Table>
      {error ? <Note>{error}</Note> : null}
      <Note>
        {source === 'offline'
          ? 'The city API is not answering, so these are sample reports. Reports from residents show here once it is back.'
          : showSamples
            ? 'No resident has sent a report yet, so these are samples. A report sent from AccraLife shows here within 30 seconds.'
            : 'Reports come from AccraLife through the city API. The resident sees each change in My reports.'}
      </Note>
    </Card>
  );
}
