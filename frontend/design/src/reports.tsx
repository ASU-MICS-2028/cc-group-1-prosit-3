import React, { useEffect, useState } from 'react';
import { Button, Card, Chip, H2, Note, Table, type Tone } from './ui';
import { resolveApiBaseUrl, type TelemetryReading } from './api';

/**
 * Citizen reports shared between the citizen app and the officials' dashboards. The API has no
 * reports endpoint yet (reports go to telemetry/ingest), so the report itself and its status are
 * also kept in this browser; every micro-frontend runs on the shell's origin and sees the same list.
 */
export type ReportStatus = 'new' | 'assigned' | 'resolved';

export interface CitizenReport {
  id: string;
  label: string;
  domain: TelemetryReading['domain'];
  goesTo: string;
  zoneId: string;
  notes: string;
  hasPhoto: boolean;
  sentAt: string;
  status: ReportStatus;
  sample?: boolean;
}

const KEY = 'smartcity.reports';
const EVENT = 'smartcity:reports';

export function readReports(): CitizenReport[] {
  try {
    const list = JSON.parse(window.localStorage.getItem(KEY) ?? '[]') as CitizenReport[];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function writeReports(list: CitizenReport[]): void {
  window.localStorage.setItem(KEY, JSON.stringify(list.slice(0, 100)));
  window.dispatchEvent(new Event(EVENT));
}

export function addReport(r: Omit<CitizenReport, 'status' | 'sentAt'>): void {
  writeReports([{ ...r, status: 'new', sentAt: new Date().toISOString() }, ...readReports().filter((x) => x.id !== r.id)]);
}

export function setReportStatus(id: string, status: ReportStatus): void {
  writeReports(readReports().map((r) => (r.id === id ? { ...r, status } : r)));
  void fetch(`${resolveApiBaseUrl()}/api/v1/reports/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', 'X-User-Role': 'ama_official' },
    body: JSON.stringify({ status }),
  }).catch(() => undefined);
}

/** The stored reports, kept current from the backend API and synced across tabs. */
export function useReports(): CitizenReport[] {
  const [list, setList] = useState<CitizenReport[]>(readReports);
  useEffect(() => {
    const refresh = (): void => setList(readReports());
    window.addEventListener(EVENT, refresh);
    window.addEventListener('storage', refresh);

    let active = true;
    void fetch(`${resolveApiBaseUrl()}/api/v1/reports`)
      .then((res) => (res.ok ? (res.json() as Promise<CitizenReport[]>) : null))
      .then((serverRows) => {
        if (!active || !Array.isArray(serverRows)) return;
        const localRows = readReports();
        const byId = new Map<string, CitizenReport>();
        for (const row of localRows) byId.set(row.id, row);
        for (const row of serverRows) byId.set(row.id, row);
        const merged = Array.from(byId.values()).sort((a, b) => b.sentAt.localeCompare(a.sentAt));
        writeReports(merged);
      })
      .catch(() => undefined);

    return () => {
      active = false;
      window.removeEventListener(EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);
  return list;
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
  const stored = useReports();
  const [sampleStatus, setSampleStatus] = useState<Record<string, ReportStatus>>({});
  const rows = [
    ...stored.filter((r) => r.domain === domain),
    ...SAMPLE_QUEUE.filter((r) => r.domain === domain).map((r) => ({ ...r, status: sampleStatus[r.id] ?? r.status })),
  ];
  const open = rows.filter((r) => r.status !== 'resolved').length;
  const update = (r: CitizenReport, status: ReportStatus): void => {
    if (r.sample) setSampleStatus((s) => ({ ...s, [r.id]: status }));
    else setReportStatus(r.id, status);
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
                <span className="block font-medium">{r.label}{r.hasPhoto ? ' · photo' : ''}</span>
                <span className="text-[13px] text-muted">{r.notes || 'No details given'} · #{r.id}{r.sample ? '' : ' · from AccraLife'}</span>
              </td>
              <td>{placeOf(r.zoneId)}</td>
              <td>{timeOf(r.sentAt)}</td>
              <td><Chip tone={st.tone}>{st.label}</Chip></td>
              <td>
                {r.status === 'new' ? (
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
      <Note>Reports sent from AccraLife on this device appear here at once; the resident sees each change in My reports.</Note>
    </Card>
  );
}
