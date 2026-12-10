import { Download, Filter } from 'lucide-react';
import { useState } from 'react';
import { decisionsApi } from '../../api/mockApi';
import { ErrorState, Note, Sk } from '../../components/ui';
import { fmtDay, fmtTime } from '../../lib/format';
import { useConnection, useResource } from '../../lib/runtime';
import type { Decision, DecisionResponse } from '../../types/redesign';
import { SearchBox } from './Alerts';
import { RANGE_LABEL, RANGE_MS, useConsole } from './data';

const PAGE = 10;
const SYSTEMS = ['Traffic', 'Waste', 'Energy', 'Air', 'Water & flooding', 'Reports'] as const;
const RESPONSES: {
  key: 'any' | 'accepted' | 'overridden';
  label: string;
  match: DecisionResponse[];
}[] = [
  { key: 'any', label: 'Any response', match: [] },
  { key: 'accepted', label: 'Accepted', match: ['accepted', 'auto'] },
  { key: 'overridden', label: 'Overridden or changed', match: ['overridden', 'kept', 'changed'] },
];
const COLS: [string, number][] = [
  ['Time', 7],
  ['System', 8],
  ['Suggestion', 21],
  ['Inputs that mattered', 16],
  ['Model', 12],
  ['Response', 12],
  ['By', 10],
  ['Reason', 14],
];

function csvCell(v: string): string {
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

export function decisionsCsv(rows: Decision[]): string {
  const head = 'decision_id,time_utc,system,suggestion,inputs,model,response,by,reason';
  return [
    head,
    ...rows.map((d) =>
      [
        d.decisionId,
        d.atUtc,
        d.system,
        d.suggestion,
        d.inputs,
        d.model,
        d.responseText,
        d.by,
        d.reason,
      ]
        .map(csvCell)
        .join(','),
    ),
  ].join('\n');
}

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

const selStyle = {
  appearance: 'none' as const,
  border: 0,
  background: 'transparent',
  font: 'inherit',
  color: 'inherit',
  cursor: 'pointer',
};

export function Decisions() {
  const c = useConsole();
  const { online } = useConnection();
  const list = useResource('decisions', decisionsApi.list, { empty: [] as Decision[] });
  const [system, setSystem] = useState('');
  const [resp, setResp] = useState<(typeof RESPONSES)[number]['key']>('any');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const from = c.range === 'today' ? startOfToday.getTime() : Date.now() - RANGE_MS[c.range];
  const rangeText = c.range === 'today' ? fmtDay(new Date()) : `the last ${RANGE_LABEL[c.range]}`;
  const all = list.data ?? [];
  const inRange = all.filter((d) => new Date(d.atUtc).getTime() >= from);
  const match = RESPONSES.find((r) => r.key === resp)?.match ?? [];
  const needle = q.trim().toLowerCase();
  const rows = inRange.filter(
    (d) =>
      (!system || d.system === system) &&
      (match.length === 0 || match.includes(d.response)) &&
      (!needle || `${d.suggestion} ${d.inputs} ${d.by} ${d.reason}`.toLowerCase().includes(needle)),
  );
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const p = Math.min(page, pages - 1);
  const shown = rows.slice(p * PAGE, p * PAGE + PAGE);
  const overridden = inRange.filter(
    (d) => d.response === 'overridden' || d.response === 'kept',
  ).length;
  const changed = inRange.filter((d) => d.response === 'changed').length;
  const filtered = Boolean(system || resp !== 'any' || needle);
  const clear = () => {
    setSystem('');
    setResp('any');
    setQ('');
    setPage(0);
  };

  const intro = (
    <p className="d-body t2">
      Every automated suggestion and every response, with who made it and why. Read-only; nothing
      here can be edited or deleted.
    </p>
  );
  const filters = (
    <div className="row sp" style={{ flexWrap: 'wrap', gap: 12 }}>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <label className="sel">
          <Filter className="i s16" aria-hidden="true" />
          <span className="visually-hidden">System</span>
          <select
            value={system}
            onChange={(e) => (setSystem(e.target.value), setPage(0))}
            style={selStyle}
          >
            <option value="">All systems</option>
            {SYSTEMS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label className="sel">
          <span className="visually-hidden">Response</span>
          <select
            value={resp}
            onChange={(e) => (setResp(e.target.value as typeof resp), setPage(0))}
            style={selStyle}
          >
            {RESPONSES.map((r) => (
              <option key={r.key} value={r.key}>
                {r.label}
              </option>
            ))}
          </select>
        </label>
        <SearchBox
          value={q}
          onChange={(v) => (setQ(v), setPage(0))}
          placeholder="Search suggestion, person or reason"
        />
      </div>
      <button
        type="button"
        className="btn secondary sz-36"
        disabled={!online || rows.length === 0}
        onClick={() =>
          download(
            `decisions-${new Date().toISOString().slice(0, 10)}.csv`,
            decisionsCsv(rows),
            'text/csv',
          )
        }
      >
        <Download className="i s18" aria-hidden="true" />
        Export CSV
      </button>
    </div>
  );

  if (list.status === 'loading') {
    return (
      <>
        {intro}
        {filters}
        <div className="wrapx" aria-busy="true" aria-label="Loading the decision log">
          <table className="tbl">
            <tbody>
              {Array.from({ length: 8 }, (_, i) => (
                <tr key={i}>
                  {COLS.map(([n]) => (
                    <td key={n}>
                      <Sk w="80%" h={14} />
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
  if (list.status === 'error') {
    return (
      <>
        {intro}
        <ErrorState what="Couldn't load the decision log" onRetry={list.reload} />
      </>
    );
  }

  return (
    <>
      {intro}
      {filters}
      {!online && (
        <Note tone="warn">
          Showing decisions saved{c.updatedAt ? ` up to ${fmtTime(c.updatedAt)}` : ''}. Export needs
          a connection.
        </Note>
      )}
      {rows.length === 0 ? (
        <section
          className="card col"
          style={{ padding: '40px 32px', gap: 10, alignItems: 'flex-start' }}
        >
          <h2 className="d-section">
            {filtered ? 'No decisions match these filters' : `No decisions in ${rangeText}`}
          </h2>
          <p className="d-body t2">
            {filtered
              ? `Nothing matches in ${rangeText}. Try a longer time range or another system.`
              : 'Suggestions and responses show here as soon as they happen.'}
          </p>
          {filtered && (
            <button type="button" className="btn secondary sz-36" onClick={clear}>
              Clear filters
            </button>
          )}
        </section>
      ) : (
        <>
          <div className="wrapx">
            <table className="tbl">
              <thead>
                <tr>
                  {COLS.map(([n, w]) => (
                    <th key={n} scope="col" style={{ width: `${w}%` }}>
                      {n}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map((d) => {
                  const cell = {
                    whiteSpace: 'normal' as const,
                    padding: '8px 12px',
                    verticalAlign: 'top' as const,
                  };
                  return (
                    <tr key={d.decisionId}>
                      <td className="m-reading" style={cell}>
                        {c.range === 'today'
                          ? fmtTime(d.atUtc)
                          : `${fmtDay(d.atUtc)}, ${fmtTime(d.atUtc)}`}
                      </td>
                      <td style={cell}>{d.system}</td>
                      <td style={cell}>{d.suggestion}</td>
                      <td style={cell} className="t2">
                        {d.inputs}
                      </td>
                      <td style={cell} className="m-reading">
                        {d.model}
                      </td>
                      <td
                        style={{
                          ...cell,
                          fontWeight:
                            d.response === 'accepted' || d.response === 'auto' ? undefined : 500,
                        }}
                      >
                        {d.responseText}
                      </td>
                      <td style={cell}>{d.by}</td>
                      <td style={cell} className={d.reason ? undefined : 't3'}>
                        {d.reason || 'None given'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="row sp" style={{ flexWrap: 'wrap', gap: 8 }}>
            <p className="d-caption t2">
              {p * PAGE + 1} to {p * PAGE + shown.length} of {rows.length} decisions in {rangeText}{' '}
              · {overridden} overridden, {changed} changed
            </p>
            <div className="row" style={{ gap: 8 }}>
              <button
                type="button"
                className="btn secondary sz-36"
                disabled={p === 0}
                onClick={() => setPage(p - 1)}
              >
                Previous
              </button>
              <button
                type="button"
                className="btn secondary sz-36"
                disabled={p >= pages - 1}
                onClick={() => setPage(p + 1)}
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}
    </>
  );
}
