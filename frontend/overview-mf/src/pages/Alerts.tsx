import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertChip, AlertPanel, Card, EmptyBlock, ErrorBlock, Page, Segmented, alertAge, alertLink, useAlertCounts, useCityAlerts, type AlertView } from '@smartcity/design';
import { TextResidents } from '../components/TextResidents';

const EMPTY: Record<AlertView, { title: string; sub: string }> = {
  open: { title: 'No open alerts', sub: 'Reports, power, roads, bins, drains and air all look normal right now.' },
  mine: { title: 'Nothing assigned to you', sub: 'Open an alert and press Assign to me to pick it up.' },
  closed: { title: 'Nothing closed yet', sub: 'Alerts land here once they are resolved, marked not a problem, or the readings go back to normal.' },
};

export function Alerts(): React.ReactElement {
  const [params, setParams] = useSearchParams();
  const view = (['open', 'mine', 'closed'].includes(params.get('view') ?? '') ? params.get('view') : 'open') as AlertView;
  // The API raises these from live readings and keeps what staff did about each one.
  const { alerts, source, failed, refresh } = useCityAlerts(view);
  const counts = useAlertCounts();
  const selected = params.get('id') ?? alerts[0]?.id ?? null;
  const selectedZone = alerts.find((a) => a.id === selected)?.zoneId ?? null;

  const pick = (next: Partial<{ view: AlertView; id: string | null }>): void => {
    const p = new URLSearchParams(params);
    if (next.view) {
      p.set('view', next.view);
      p.delete('id');
    }
    if (next.id !== undefined) {
      if (next.id) p.set('id', next.id);
      else p.delete('id');
    }
    setParams(p, { replace: true });
  };

  return (
    <Page
      title="Alerts"
      sub="Every alert across the city, worst first. Open one to see why it was raised, act on it, and see what was done."
      source={source}
      actions={
        <Segmented
          label="Which alerts"
          value={view}
          onChange={(v) => pick({ view: v })}
          options={[
            { value: 'open', label: counts ? `Open · ${counts.open}` : 'Open' },
            { value: 'mine', label: counts ? `Mine · ${counts.mine}` : 'Mine' },
            { value: 'closed', label: 'Closed' },
          ]}
        />
      }
    >
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="flex flex-col gap-6">
          {failed ? (
            <ErrorBlock title="Alerts could not be loaded" message="The city API did not answer, so no alerts are shown. Nothing here is made up." onRetry={refresh} />
          ) : alerts.length === 0 && source === 'live' ? (
            <EmptyBlock title={EMPTY[view].title} sub={EMPTY[view].sub} />
          ) : (
            <ul className="flex flex-col rounded-card border border-line px-5">
              {alerts.map((a) => (
                <li key={a.id} className="border-b border-line last:border-b-0">
                  <button
                    type="button"
                    onClick={() => pick({ id: a.id })}
                    aria-pressed={a.id === selected}
                    className={`flex w-full flex-wrap items-center gap-3 py-3.5 text-left text-ink hover:text-brand-dark ${a.id === selected ? 'text-brand-dark' : ''}`}
                  >
                    <span className="w-[100px] shrink-0">
                      <AlertChip alert={a} />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-[15px] font-medium">{a.title}</span>
                      <span className="text-xs text-muted">
                        {a.domain} · {a.place} · {view === 'closed' ? `closed ${alertAge(a.closedAtUtc)}` : `raised ${alertAge(a.firstSeenUtc)}`}
                        {a.assignedTo ? ` · with ${a.mine ? 'you' : a.assignedTo}` : ''}
                      </span>
                      {a.lastStep ? <span className="text-xs text-muted">Last step: {a.lastStep}</span> : null}
                    </span>
                    <span className="text-[13px] font-medium text-brand-dark">{a.id === selected ? 'Showing' : 'Open'}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="flex flex-col gap-6">
          {selected ? (
            <Card>
              <AlertPanel key={selected} id={selected} onChanged={refresh} />
              <Link to={alertLink(alerts.find((a) => a.id === selected)?.kind ?? '')} className="mt-4 inline-block text-[13px] font-medium text-brand-dark">
                See the readings
              </Link>
            </Card>
          ) : null}
          <TextResidents key={selectedZone ?? 'none'} zone={selectedZone} />
        </div>
      </div>
    </Page>
  );
}
