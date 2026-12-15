import React, { useState } from 'react';
import { ApiError, postJson, type DataSource } from './api';
import { usePoll } from './sim';
import { Button, Callout, Chip, Dropdown, H2, agoText, inputClass, type Tone } from './ui';

/**
 * One alert on the staff Alerts page, as the API keeps it (/api/v1/alerts). The API raises it from live readings
 * (resident reports, power feeders, road speeds, bin levels, and drains and air from the city simulator), keeps
 * when it was first seen and what staff did about it, and clears it when the readings go back to normal.
 */
export interface CityAlert {
  id: string;
  kind: string;
  domain: string;
  tone: Tone;
  title: string;
  detail: string;
  zoneId: string;
  place: string;
  /** open, resolved, dismissed or cleared */
  status: string;
  firstSeenUtc: string;
  closedAtUtc: string | null;
  assignedTo: string;
  mine: boolean;
  lastStep: string | null;
  lastStepAtUtc: string | null;
  /** What staff may do now: assign_me, send_team, work_order, dispatch_crew, warn_sms, resolve, dismiss, reopen. */
  actions: string[];
}

export interface AlertStep {
  action: string;
  text: string;
  by: string;
  atUtc: string;
}

export interface AlertDetail {
  alert: CityAlert;
  history: AlertStep[];
}

export interface AlertCounts {
  open: number;
  act: number;
  mine: number;
  /** Open alerts per kind: energy, flood, bin or report. */
  byKind?: Record<string, number>;
}

export type AlertView = 'open' | 'mine' | 'closed';

/** The page that shows the readings behind an alert. */
export const alertLink = (kind: string): string =>
  ({ energy: '/power/alarms', traffic: '/traffic/signals', bin: '/waste/ops', flood: '/overview/water', air: '/overview/impact' })[kind] ?? '/overview/alerts';

/** "just now", "12 min ago", "3 hours ago" from an ISO time. */
export const alertAge = (iso: string | null | undefined): string => (iso ? agoText(Math.max(0, Date.now() - new Date(iso).getTime())) : '');

/** Open, mine or closed alerts, read again every 15 seconds. */
export function useCityAlerts(view: AlertView = 'open'): { alerts: CityAlert[]; source: DataSource; failed: boolean; refresh: () => void } {
  const { data, failed, refresh } = usePoll<CityAlert[]>(`/api/v1/alerts?view=${view}`, 15000);
  // No samples: when the API can't be reached the page says so instead of showing made-up alerts.
  return { alerts: data ?? [], source: data ? 'live' : 'loading', failed: failed && !data, refresh };
}

/** How many alerts are open: the number beside Alerts in the staff menu. Null until the API answers. */
export function useAlertCounts(): AlertCounts | null {
  return usePoll<AlertCounts>('/api/v1/alerts/counts', 15000).data;
}

/** One alert and everything done about it. Null while it loads; failed when the API has no such alert. */
export function useAlertDetail(id: string): { detail: AlertDetail | null; failed: boolean; set: (d: AlertDetail) => void; refresh: () => void } {
  const { data, failed, set, refresh } = usePoll<AlertDetail>(`/api/v1/alerts/${encodeURIComponent(id)}`, 15000);
  return { detail: data && data.alert.id === id ? data : null, failed, set, refresh };
}

/** Steps since the alert was last raised (history is newest first), so a flood that comes back starts a fresh response. */
export const stepsSinceRaised = (history: AlertStep[]): AlertStep[] => {
  const last = history.findIndex((h) => h.action === 'raised');
  return last < 0 ? history : history.slice(0, last);
};

export const actOnAlert = (id: string, action: string, team?: string, note?: string): Promise<AlertDetail> =>
  postJson<AlertDetail>(`/api/v1/alerts/${encodeURIComponent(id)}/actions`, { action, team, note });

const TEAMS: Record<string, string[]> = {
  energy: ['ECG field team', 'AMA Energy desk', 'ECG revenue protection'],
  traffic: ['AMA Traffic desk', 'MTTD police unit'],
  bin: ['AMA Waste depot', 'Zoomlion crew'],
  report: ['AMA Waste depot', 'AMA Traffic desk', 'AMA Energy desk', 'ECG field team'],
};

const STATUS_WORD: Record<string, [Tone, string]> = {
  resolved: ['good', 'Resolved'],
  dismissed: ['neutral', 'Not a problem'],
  cleared: ['good', 'Cleared'],
};

/** Chip for an alert: how urgent while open, how it closed once closed. */
export function AlertChip({ alert }: { alert: CityAlert }): React.ReactElement {
  if (alert.status !== 'open') {
    const [tone, word] = STATUS_WORD[alert.status] ?? ['neutral', alert.status];
    return <Chip tone={tone}>{word}</Chip>;
  }
  return <Chip tone={alert.tone}>{alert.tone === 'act' ? 'Act now' : 'Watch'}</Chip>;
}

/**
 * What staff can do about one alert. Every button calls the API, which records the step with who did it, writes
 * it to the audit log, and for a drain crew or a text, sends the crew in the simulated city or sends the texts.
 */
export function AlertActions({ detail, onChange, compact }: { detail: AlertDetail; onChange: (d: AlertDetail) => void; compact?: boolean }): React.ReactElement {
  const a = detail.alert;
  const teams = TEAMS[a.kind] ?? TEAMS.report;
  const [team, setTeam] = useState(teams[0]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const can = (x: string): boolean => a.actions.includes(x);
  const crewOut = stepsSinceRaised(detail.history).some((h) => h.action === 'dispatch_crew') && a.status === 'open';

  const run = async (action: string, withTeam?: string): Promise<void> => {
    setBusy(action);
    setError(null);
    try {
      onChange(await actOnAlert(a.id, action, withTeam, note.trim() || undefined));
      setNote('');
    } catch (problem) {
      setError(problem instanceof ApiError ? problem.message : 'Could not reach the city API. Nothing was sent.');
    } finally {
      setBusy(null);
    }
  };

  if (a.status !== 'open') {
    return (
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-sm text-muted">Closed {alertAge(a.closedAtUtc)}.</span>
          {can('reopen') ? (
            <Button variant="secondary" disabled={busy !== null} onClick={() => void run('reopen')}>
              Open again
            </Button>
          ) : null}
        </div>
        {error ? <Callout tone="act">{error}</Callout> : null}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {can('send_team') ? (
        <div className="flex flex-col gap-1.5 text-sm font-medium">
          Send to
          <div className="flex flex-wrap gap-2.5">
            <div className="min-w-[200px] flex-1">
              <Dropdown label="Send to" value={team} onChange={setTeam} options={teams.map((t) => ({ value: t, label: t }))} />
            </div>
            <Button disabled={busy !== null} onClick={() => void run('send_team', team)}>
              {busy === 'send_team' ? 'Sending…' : 'Send'}
            </Button>
          </div>
        </div>
      ) : null}
      <div className="flex flex-wrap gap-2.5">
        {can('dispatch_crew') ? (
          <Button disabled={busy !== null || crewOut} onClick={() => void run('dispatch_crew')}>
            {crewOut ? 'Drain crew sent' : busy === 'dispatch_crew' ? 'Sending crew…' : 'Send a drain crew'}
          </Button>
        ) : null}
        {can('warn_sms') ? (
          <Button variant={can('dispatch_crew') ? 'secondary' : 'primary'} disabled={busy !== null} onClick={() => void run('warn_sms')}>
            {busy === 'warn_sms' ? 'Texting…' : `Text residents in ${a.place}`}
          </Button>
        ) : null}
        {can('work_order') ? (
          <Button variant="secondary" disabled={busy !== null} onClick={() => void run('work_order', team)}>
            Create work order
          </Button>
        ) : null}
        {can('assign_me') && !a.mine ? (
          <Button variant="secondary" disabled={busy !== null} onClick={() => void run('assign_me')}>
            Assign to me
          </Button>
        ) : null}
        {can('resolve') ? (
          <Button variant="secondary" disabled={busy !== null} onClick={() => void run('resolve')}>
            Resolve
          </Button>
        ) : null}
        {can('dismiss') ? (
          <Button variant="danger" disabled={busy !== null} onClick={() => void run('dismiss')}>
            Not a problem
          </Button>
        ) : null}
      </div>
      {compact ? null : (
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Note to keep with the next step (optional)
          <input className={inputClass} value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="For example: gate locked, crew back at 7" />
        </label>
      )}
      {error ? <Callout tone="act">{error}</Callout> : null}
    </div>
  );
}

/** Everything done about an alert, newest first, with who did it and when. */
export function AlertHistory({ history, limit }: { history: AlertStep[]; limit?: number }): React.ReactElement {
  const shown = limit ? history.slice(0, limit) : history;
  return (
    <ol className="flex flex-col text-sm">
      {shown.map((h, i) => (
        <li key={`${h.atUtc}-${i}`} className="flex gap-3 border-b border-line py-2.5 last:border-b-0">
          <span className="w-[92px] shrink-0 text-muted">{alertAge(h.atUtc)}</span>
          <span className="flex min-w-0 flex-col">
            <span>{h.text}</span>
            <span className="text-xs text-muted">{h.by}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

/** One alert in full: what it is, who has it, what can be done, and what has been done. */
export function AlertPanel({ id, onChanged }: { id: string; onChanged?: () => void }): React.ReactElement {
  const { detail, failed, set } = useAlertDetail(id);
  if (!detail) {
    return <p className="text-sm text-muted">{failed ? 'This alert could not be loaded.' : 'Loading the alert…'}</p>;
  }
  const a = detail.alert;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <span className="flex flex-wrap items-center gap-2">
          <AlertChip alert={a} />
          <span className="text-xs text-muted">
            {a.domain} · {a.place} · raised {alertAge(a.firstSeenUtc)}
          </span>
        </span>
        <H2>{a.title}</H2>
        {a.detail ? <p className="text-sm text-muted">{a.detail}</p> : null}
        <p className="text-sm">{a.assignedTo ? `With ${a.assignedTo}${a.mine ? ' (you)' : ''}` : 'Nobody has picked it up yet.'}</p>
      </div>
      <AlertActions
        detail={detail}
        onChange={(d) => {
          set(d);
          onChanged?.();
        }}
      />
      <div className="flex flex-col gap-1">
        <span className="text-sm font-medium">What happened</span>
        <AlertHistory history={detail.history} />
      </div>
    </div>
  );
}
