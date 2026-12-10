import { CircleCheck, Search, X } from 'lucide-react';
import { useState } from 'react';
import { alertsApi, feederHistory } from '../../api/mockApi';
import { LoadChart } from '../../components/charts';
import { ExplanationCard, FillBar, Fresh, Sk, Tag } from '../../components/ui';
import { fmtDuration, fmtTime } from '../../lib/format';
import { href, navigate } from '../../lib/router';
import { useConnection } from '../../lib/runtime';
import { binStatus } from '../../lib/status';
import type { AlertSystem, CityAlert } from '../../types/redesign';
import { OFFICER, useConsole } from './data';

const SYSTEMS: (AlertSystem | 'All')[] = [
  'All',
  'Waste',
  'Traffic',
  'Energy',
  'Water & flooding',
  'Air',
];
const SEVERITY_WORD = {
  act: 'Act now',
  watch: 'Watch',
  unknown: 'No reading',
  good: 'Good',
} as const;

export function SearchBox({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <div className="input" style={{ height: 36, width: 280, maxWidth: '100%', fontSize: 14 }}>
      <Search className="i s16 t2" aria-hidden="true" />
      <input
        aria-label="Search"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

function Drawer({
  alert,
  onClose,
  onChanged,
}: {
  alert: CityAlert;
  onClose: () => void;
  onChanged: () => void;
}) {
  const { online } = useConnection();
  const c = useConsole();
  const [busy, setBusy] = useState(false);
  const feeder =
    alert.system === 'Energy'
      ? c.energy.data?.find((f) => f.feederId === alert.targetId)
      : undefined;
  const bin =
    alert.system === 'Waste' ? c.bins.data?.find((b) => b.binId === alert.targetId) : undefined;
  const act = async (change: Parameters<typeof alertsApi.update>[1]) => {
    setBusy(true);
    await alertsApi.update(alert.alertId, change);
    setBusy(false);
    onChanged();
  };
  const disabled = !online || busy;
  const resolved = alert.status === 'Resolved';

  return (
    <aside
      className="drawer"
      aria-label="Alert detail"
      style={{ flex: 'none', borderRadius: 12, border: '1px solid var(--color-border-hairline)' }}
    >
      <div className="row sp">
        <span className="d-caption t2">
          {alert.system} · since {fmtTime(alert.sinceUtc)}
        </span>
        <button type="button" className="iconbtn sm" aria-label="Close" onClick={onClose}>
          <X className="i" aria-hidden="true" />
        </button>
      </div>
      <div className="col" style={{ gap: 6 }}>
        <h2 className="d-title" style={{ fontSize: 22, lineHeight: '28px' }}>
          {alert.what}
        </h2>
        <p className="d-body row" style={{ gap: 8, flexWrap: 'wrap' }}>
          {alert.where} <Tag kind={alert.severity}>{SEVERITY_WORD[alert.severity]}</Tag>
        </p>
        <span className="m-meta t3">{alert.targetId}</span>
      </div>
      {feeder && (
        <section className="col" style={{ gap: 8 }}>
          <div className="row sp">
            <h3 className="d-section">Last 24 hours</h3>
            <Fresh at={c.energy.updatedAt} verb="Estimated" fromCache={c.energy.fromCache} />
          </div>
          {(() => {
            const h = feederHistory(feeder);
            return (
              <LoadChart
                metered={h.metered}
                estimated={h.estimated}
                summary={`${alert.where} load, last 24 hours: metered about ${feeder.measuredKw.toFixed(1)} kW; estimated rises to ${feeder.estimatedKw.toFixed(1)} kW`}
              />
            );
          })()}
        </section>
      )}
      {bin && (
        <section className="col" style={{ gap: 8 }}>
          <div className="row sp">
            <h3 className="d-section">Fill level</h3>
            <Fresh at={new Date(bin.lastUpdatedUtc)} fromCache={c.bins.fromCache} />
          </div>
          <FillBar pct={bin.fillPct} kind={binStatus(bin.fillPct).kind} />
          <span className="d-caption t2">
            {Math.round(bin.fillPct)}% full, filling {bin.fillVelocityPerHr.toFixed(1)}% an hour.
            Sensor battery {Math.round(bin.batteryPct)}%.
          </span>
        </section>
      )}
      {alert.explanation && (
        <ExplanationCard
          decision={alert.explanation.decision}
          inputs={alert.explanation.inputs}
          model={alert.explanation.model}
        />
      )}
      {!online && <p className="d-caption t2">Actions are paused while you&apos;re offline.</p>}
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        {resolved ? (
          <button
            type="button"
            className="btn secondary sz-36"
            disabled={disabled}
            onClick={() => act({ status: 'Open' })}
          >
            Reopen
          </button>
        ) : (
          <>
            <button
              type="button"
              className="btn primary sz-36"
              disabled={disabled || alert.status === 'Work order created'}
              onClick={() =>
                act({ status: 'Work order created', assignee: alert.assignee ?? OFFICER.name })
              }
            >
              {alert.status === 'Work order created' ? 'Work order created' : 'Create work order'}
            </button>
            {alert.assignee !== OFFICER.name && (
              <button
                type="button"
                className="btn secondary sz-36"
                disabled={disabled}
                onClick={() =>
                  act({
                    assignee: OFFICER.name,
                    status: alert.status === 'Open' ? 'Assigned' : alert.status,
                  })
                }
              >
                Assign to me
              </button>
            )}
            <button
              type="button"
              className="btn secondary sz-36"
              disabled={disabled}
              onClick={() => act({ status: 'Resolved' })}
            >
              Resolve
            </button>
            {alert.acknowledgedBy ? (
              <span className="d-caption t2" style={{ alignSelf: 'center' }}>
                Acknowledged by {alert.acknowledgedBy}
                {alert.acknowledgedAtUtc ? `, ${fmtTime(alert.acknowledgedAtUtc)}` : ''}
              </span>
            ) : (
              <button
                type="button"
                className="btn quiet sz-36"
                disabled={disabled}
                onClick={() =>
                  act({
                    status: alert.status === 'Open' ? 'Acknowledged' : alert.status,
                    acknowledgedBy: OFFICER.name,
                    acknowledgedAtUtc: new Date().toISOString(),
                  })
                }
              >
                Acknowledge
              </button>
            )}
          </>
        )}
      </div>
    </aside>
  );
}

export function Alerts({ selectedId }: { selectedId?: string }) {
  const c = useConsole();
  const [system, setSystem] = useState<AlertSystem | 'All'>('All');
  const [q, setQ] = useState('');
  const [showResolved, setShowResolved] = useState(false);
  const [closed, setClosed] = useState(false);

  const pool = c.alerts.filter((a) =>
    showResolved ? a.status === 'Resolved' : a.status !== 'Resolved',
  );
  const count = (s: AlertSystem | 'All') =>
    pool.filter((a) => s === 'All' || a.system === s).length;
  const needle = q.trim().toLowerCase();
  const rows = pool.filter(
    (a) =>
      (system === 'All' || a.system === system) &&
      (!needle || `${a.what} ${a.where} ${a.assignee ?? ''}`.toLowerCase().includes(needle)),
  );
  const selected = closed
    ? undefined
    : (rows.find((a) => a.alertId === selectedId) ??
      (selectedId ? c.alerts.find((a) => a.alertId === selectedId) : undefined) ??
      rows[0]);
  const now = Date.now();

  const filters = (
    <div className="row sp" style={{ flexWrap: 'wrap', gap: 12 }}>
      <div
        className="row"
        style={{ gap: 8, flexWrap: 'wrap' }}
        role="group"
        aria-label="Filter by system"
      >
        {SYSTEMS.map((s) => (
          <button
            key={s}
            type="button"
            className={`chip${system === s ? ' on' : ''}`}
            aria-pressed={system === s}
            onClick={() => setSystem(s)}
          >
            {s} <span className="t2">{count(s)}</span>
          </button>
        ))}
      </div>
      <SearchBox value={q} onChange={setQ} placeholder="Search place or alert" />
    </div>
  );
  const head = (
    <thead>
      <tr>
        <th scope="col" style={{ width: '17%' }}>
          Severity
        </th>
        <th scope="col" style={{ width: '23%' }}>
          What
        </th>
        <th scope="col" style={{ width: '22%' }}>
          Where
        </th>
        <th scope="col" style={{ width: '12%' }}>
          Since
        </th>
        <th scope="col" style={{ width: '14%' }}>
          Assigned
        </th>
        <th scope="col" style={{ width: '12%' }}>
          Status
        </th>
      </tr>
    </thead>
  );

  if (c.loading) {
    return (
      <>
        {filters}
        <div className="wrapx" aria-busy="true" aria-label="Loading alerts">
          <table className="tbl">
            {head}
            <tbody>
              {Array.from({ length: 8 }, (_, i) => (
                <tr key={i}>
                  {[70, 160, 140, 50, 80, 60].map((w, j) => (
                    <td key={j}>
                      <Sk w={`${w}px`} h={14} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    );
  }

  if (rows.length === 0) {
    const sysWord = system === 'All' ? '' : `${system.toLowerCase()} `;
    return (
      <>
        {filters}
        <section
          className="card col"
          style={{ padding: '40px 32px', gap: 10, alignItems: 'flex-start' }}
        >
          <span
            className="row"
            style={{
              width: 40,
              height: 40,
              borderRadius: '50%',
              background: 'var(--color-good-bg)',
              color: 'var(--color-good-fg)',
              justifyContent: 'center',
            }}
          >
            <CircleCheck className="i" aria-hidden="true" />
          </span>
          <h2 className="d-section">
            {needle
              ? `No alerts match "${q.trim()}"`
              : showResolved
                ? `No resolved ${sysWord}alerts`
                : `No open ${sysWord}alerts`}
          </h2>
          <p className="d-body t2">
            {showResolved
              ? 'Alerts you resolve show here until the end of the day.'
              : 'Every reading in this view is inside its normal range.'}
          </p>
          <div className="row" style={{ gap: 8 }}>
            {(system !== 'All' || needle) && (
              <button
                type="button"
                className="btn secondary sz-36"
                onClick={() => {
                  setSystem('All');
                  setQ('');
                }}
              >
                Show all systems
              </button>
            )}
            <button
              type="button"
              className="btn quiet sz-36"
              onClick={() => setShowResolved((v) => !v)}
            >
              {showResolved ? 'See open alerts' : 'See resolved alerts'}
            </button>
          </div>
        </section>
      </>
    );
  }

  return (
    <>
      {filters}
      <div className={selected ? 'side-row' : undefined}>
        <div className="col" style={{ gap: 8, minWidth: 0 }}>
          <div className="wrapx">
            <table className="tbl">
              {head}
              <tbody>
                {rows.map((a) => {
                  const mins = Math.round((now - new Date(a.sinceUtc).getTime()) / 60_000);
                  const sel = selected?.alertId === a.alertId;
                  return (
                    <tr
                      key={a.alertId}
                      className={`clickable${sel ? ' sel' : ''}`}
                      onClick={() => {
                        setClosed(false);
                        navigate(`/console/alerts/${a.alertId}`);
                      }}
                    >
                      <td>
                        <Tag kind={a.severity}>{SEVERITY_WORD[a.severity]}</Tag>
                      </td>
                      <td style={{ whiteSpace: 'normal' }}>
                        <a
                          href={href(`/console/alerts/${a.alertId}`)}
                          style={{ fontWeight: 500 }}
                          aria-current={sel ? 'true' : undefined}
                          onClick={(e) => {
                            e.stopPropagation();
                            setClosed(false);
                          }}
                        >
                          {a.what}
                        </a>
                      </td>
                      <td style={{ whiteSpace: 'normal' }}>{a.where}</td>
                      <td>
                        <span className="col" style={{ lineHeight: '18px', padding: '4px 0' }}>
                          <span className="m-reading">{fmtTime(a.sinceUtc)}</span>
                          <span className="d-meta t2">{fmtDuration(mins)}</span>
                        </span>
                      </td>
                      <td className={a.assignee ? '' : 't2'} style={{ whiteSpace: 'normal' }}>
                        {a.assignee ?? 'Nobody yet'}
                      </td>
                      <td style={{ whiteSpace: 'normal' }}>{a.status}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="row sp" style={{ flexWrap: 'wrap', gap: 8 }}>
            <p className="d-caption t2">
              Sorted by severity, then by how long it&apos;s been open. {pool.length}{' '}
              {showResolved ? 'resolved' : 'open'}, {rows.length} shown.
            </p>
            <button
              type="button"
              className="btn quiet sz-36"
              onClick={() => setShowResolved((v) => !v)}
            >
              {showResolved ? 'See open alerts' : 'See resolved alerts'}
            </button>
          </div>
        </div>
        {selected && (
          <Drawer
            key={selected.alertId}
            alert={selected}
            onClose={() => setClosed(true)}
            onChanged={c.refreshAlerts}
          />
        )}
      </div>
    </>
  );
}
