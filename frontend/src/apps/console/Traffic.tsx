import { Info } from 'lucide-react';
import { useState } from 'react';
import { decisionsApi, trafficApi } from '../../api/mockApi';
import { SpeedChart } from '../../components/charts';
import { ExplanationCard, Fresh, Sk, Tag } from '../../components/ui';
import { fmtTime } from '../../lib/format';
import { congestion } from '../../lib/names';
import { useConnection } from '../../lib/runtime';
import type { TrafficCorridorState } from '../../types/smartCity';
import { OFFICER, useConsole } from './data';

/** Suggestions within this many seconds of the running green time are not shown. */
const MIN_CHANGE_SEC = 5;
/** Vehicles in 15 minutes at which a corridor counts as jammed (simulator constant). */
const JAM_COUNT = 140;
const FREE_FLOW_KMH = 60;

function useGreens(): [Record<string, number>, () => void] {
  const [greens, setGreens] = useState(() => trafficApi.greens());
  return [greens, () => setGreens(trafficApi.greens())];
}

function Suggestion({
  t,
  green,
  onDone,
}: {
  t: TrafficCorridorState;
  green: number;
  onDone: (msg: string) => void;
}) {
  const { online } = useConnection();
  const [mode, setMode] = useState<'ask' | 'change' | 'keep'>('ask');
  const [value, setValue] = useState(String(t.recommendedGreenSplitSec));
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const cg = congestion(t.congestionLevel);
  const s = t.recommendedGreenSplitSec;
  const base = {
    system: 'Traffic' as const,
    suggestion: `${t.corridorName} green ${green} s → ${s} s`,
    inputs: `${Math.round(t.estimatedVehicleCount)} vehicles, ${Math.round(t.estimatedSpeedKmh)} km/h`,
    model: 'Traffic forecast 1.4.0',
    by: OFFICER.name,
  };
  const n = Number(value);
  const validChange = Number.isFinite(n) && n >= 20 && n <= 90;

  const record = async (fn: () => Promise<string>) => {
    setBusy(true);
    const msg = await fn();
    setBusy(false);
    onDone(msg);
  };

  return (
    <ExplanationCard
      subtitle={t.corridorName}
      decision={
        <>
          Give {t.corridorName} <b style={{ fontWeight: 600 }}>{s} s</b> of green instead of {green}{' '}
          s for the next hour.
        </>
      }
      inputs={[
        {
          label: 'Vehicles in the last 15 min',
          value: `${Math.round(t.estimatedVehicleCount)} of ${JAM_COUNT} jam level`,
        },
        {
          label: 'Speed now',
          value: `${Math.round(t.estimatedSpeedKmh)} km/h, free flow is ${FREE_FLOW_KMH}`,
        },
        { label: 'State', value: cg.word },
      ]}
      model="Traffic forecast 1.4.0"
    >
      {mode === 'ask' && (
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn primary sz-36"
            disabled={!online || busy}
            onClick={() =>
              record(async () => {
                await trafficApi.setGreen(t.zoneId, s);
                await decisionsApi.record({
                  ...base,
                  response: 'accepted',
                  responseText: 'Accepted',
                  reason: '',
                });
                return `${t.corridorName} now has ${s} s of green.`;
              })
            }
          >
            Accept {s} s
          </button>
          <button
            type="button"
            className="btn secondary sz-36"
            disabled={!online || busy}
            onClick={() => setMode('keep')}
          >
            Keep {green} s
          </button>
          <button
            type="button"
            className="btn secondary sz-36"
            disabled={!online || busy}
            onClick={() => setMode('change')}
          >
            Change…
          </button>
        </div>
      )}
      {mode !== 'ask' && (
        <form
          className="col"
          style={{ gap: 10 }}
          onSubmit={(e) => {
            e.preventDefault();
            if (mode === 'change' && !validChange) return;
            void record(async () => {
              if (mode === 'change') {
                await trafficApi.setGreen(t.zoneId, n);
                await decisionsApi.record({
                  ...base,
                  response: 'changed',
                  responseText: `Changed to ${n} s`,
                  reason: reason.trim(),
                });
                return `${t.corridorName} now has ${n} s of green.`;
              }
              await decisionsApi.record({
                ...base,
                response: 'kept',
                responseText: `Overridden: kept ${green} s`,
                reason: reason.trim(),
              });
              return `Kept ${green} s at ${t.corridorName}.`;
            });
          }}
        >
          {mode === 'change' && (
            <div className="field">
              <label htmlFor="green">Green time, seconds</label>
              <input
                id="green"
                className={`input${validChange ? '' : ' is-error'}`}
                inputMode="numeric"
                value={value}
                aria-invalid={!validChange}
                aria-describedby="green-hint"
                onChange={(e) => setValue(e.target.value)}
                style={{ height: 36, width: 120 }}
              />
              <span className={validChange ? 'hint' : 'err'} id="green-hint">
                Between 20 and 90 seconds
              </span>
            </div>
          )}
          <div className="field">
            <label htmlFor="reason">Reason (optional, goes in the decision log)</label>
            <textarea
              id="reason"
              className="input"
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              style={{ height: 'auto', padding: 8 }}
            />
          </div>
          <div className="row" style={{ gap: 8 }}>
            <button type="submit" className="btn primary sz-36" disabled={!online || busy}>
              {mode === 'change' ? `Set ${validChange ? n : '…'} s` : `Keep ${green} s`}
            </button>
            <button type="button" className="btn quiet sz-36" onClick={() => setMode('ask')}>
              Cancel
            </button>
          </div>
        </form>
      )}
      <p className="d-caption t2">
        {online
          ? 'You decide. Every choice goes to the decision log with your name.'
          : "Paused while you're offline. Accepting would act on old data."}
      </p>
    </ExplanationCard>
  );
}

export function Traffic() {
  const c = useConsole();
  const { online } = useConnection();
  const [greens, refreshGreens] = useGreens();
  const [selected, setSelected] = useState<string | null>(null);
  const [kept, setKept] = useState<string[]>([]);
  const [done, setDone] = useState<string | null>(null);
  const [table, setTable] = useState(false);

  const all = (c.traffic.data ?? []).filter((t) => !c.area || t.zoneId === c.area);
  const green = (z: string) => greens[z] ?? trafficApi.greenFor(z);
  const needs = (t: TrafficCorridorState) =>
    !kept.includes(t.zoneId) &&
    Math.abs(t.recommendedGreenSplitSec - green(t.zoneId)) >= MIN_CHANGE_SEC;
  const rows = [...all].sort((a, b) => a.estimatedSpeedKmh - b.estimatedSpeedKmh);
  const waiting = rows.filter(needs);
  const sel = rows.find((t) => t.zoneId === selected && needs(t)) ?? waiting[0];
  const chartFor = sel ?? rows[0];

  const head = (
    <thead>
      <tr>
        <th scope="col" style={{ width: '28%' }}>
          Corridor
        </th>
        <th scope="col" className="num" style={{ width: '12%' }}>
          Vehicles, last 15 min
        </th>
        <th scope="col" className="num" style={{ width: '10%' }}>
          Speed
        </th>
        <th scope="col" style={{ width: '19%' }}>
          State
        </th>
        <th scope="col" className="num" style={{ width: '11%' }}>
          Green now
        </th>
        <th scope="col" className="num" style={{ width: '12%' }}>
          Suggested
        </th>
        <th scope="col" style={{ width: '11%' }}>
          <span className="visually-hidden">Action</span>
        </th>
      </tr>
    </thead>
  );

  if (c.loading) {
    return (
      <div className="col" style={{ gap: 16 }} aria-busy="true" aria-label="Loading traffic">
        <div className="side-row">
          <Sk h={420} r={12} />
          <div className="expl">
            <Sk w="40%" h={20} />
            <Sk h={48} />
            <Sk h={80} />
            <Sk w="60%" h={36} />
          </div>
        </div>
        <Sk h={300} r={12} />
      </div>
    );
  }
  if (rows.length === 0) {
    return (
      <section
        className="card col"
        style={{ padding: '40px 32px', gap: 10, alignItems: 'flex-start' }}
      >
        <h2 className="d-section">No traffic counts {c.area ? 'for this area' : 'yet'}</h2>
        <p className="d-body t2">
          The junction counters haven&apos;t sent anything. Readings come in every 30 seconds once
          they do.
        </p>
      </section>
    );
  }

  const speed = chartFor ? trafficApi.speedByHour(chartFor.estimatedSpeedKmh) : [];
  const weekday = new Date().toLocaleDateString('en-GB', { weekday: 'long' });
  const nowLabel = online
    ? `Now, ${fmtTime(new Date())}`
    : `${c.updatedAt ? fmtTime(c.updatedAt) : ''}, last data`;
  const lastNow = speed.filter((r) => r.today != null).pop();
  const lw = lastNow?.lastWeek ?? 0;
  const summary = chartFor
    ? `Speed at ${chartFor.corridorName} by hour: today ${Math.round(chartFor.estimatedSpeedKmh)} km/h now, ${Math.abs(Math.round(chartFor.estimatedSpeedKmh - lw))} km/h ${chartFor.estimatedSpeedKmh < lw ? 'slower' : 'faster'} than last ${weekday}.`
    : '';

  return (
    <>
      {done && (
        <div className="note info" role="status">
          <Info className="i" aria-hidden="true" />
          <span>{done} It&apos;s in the decision log.</span>
        </div>
      )}
      {waiting.length === 0 && (
        <div className="note info" role="status">
          <Info className="i" aria-hidden="true" />
          <span>
            No suggestions right now. Every corridor is within {MIN_CHANGE_SEC} s of its best green
            time. The next check runs in under a minute.
          </span>
        </div>
      )}
      <div className={sel ? 'side-row' : undefined}>
        <div className="col" style={{ gap: 8, minWidth: 0 }}>
          <div className="row sp" style={{ flexWrap: 'wrap', gap: 8 }}>
            <h2 className="d-section">Corridors</h2>
            <span className="d-caption t2">
              {waiting.length} {waiting.length === 1 ? 'suggestion' : 'suggestions'} waiting ·{' '}
              {rows.length - waiting.length} need no change
            </span>
          </div>
          <div className="wrapx">
            <table className="tbl">
              {head}
              <tbody>
                {rows.map((t) => {
                  const cg = congestion(t.congestionLevel);
                  const g = green(t.zoneId);
                  const n = needs(t);
                  return (
                    <tr key={t.zoneId} className={sel?.zoneId === t.zoneId ? 'sel' : undefined}>
                      <td style={{ whiteSpace: 'normal' }}>{t.corridorName}</td>
                      <td className="num m-reading">{Math.round(t.estimatedVehicleCount)}</td>
                      <td className="num m-reading">{Math.round(t.estimatedSpeedKmh)} km/h</td>
                      <td>
                        <Tag kind={cg.kind}>{cg.word}</Tag>
                      </td>
                      <td className="num m-reading">{g} s</td>
                      {n ? (
                        <td className="num m-reading" style={{ fontWeight: 500 }}>
                          {t.recommendedGreenSplitSec} s
                        </td>
                      ) : (
                        <td className="num m-reading t3">no change</td>
                      )}
                      <td>
                        {n && (
                          <button
                            type="button"
                            className="btn quiet sz-36"
                            aria-label={`Review ${t.corridorName}`}
                            onClick={() => setSelected(t.zoneId)}
                          >
                            Review
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
        {sel && (
          <Suggestion
            key={sel.zoneId}
            t={sel}
            green={green(sel.zoneId)}
            onDone={(msg) => {
              refreshGreens();
              if (msg.startsWith('Kept')) setKept((k) => [...k, sel.zoneId]);
              setSelected(null);
              setDone(msg);
            }}
          />
        )}
      </div>
      {chartFor && (
        <section className="card col" style={{ padding: '16px 20px', gap: 12 }}>
          <div className="row sp" style={{ flexWrap: 'wrap', gap: 8 }}>
            <h2 className="d-section">
              Speed by hour: {chartFor.corridorName}, today against last {weekday}
            </h2>
            <Fresh at={c.traffic.updatedAt} fromCache={c.traffic.fromCache} />
          </div>
          {table ? (
            <div className="wrapx" style={{ maxHeight: 360, overflowY: 'auto' }}>
              <table className="tbl">
                <thead>
                  <tr>
                    <th scope="col">Hour</th>
                    <th scope="col" className="num">
                      Today
                    </th>
                    <th scope="col" className="num">
                      Last {weekday}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {speed.map((r) => (
                    <tr key={r.hour}>
                      <td className="m-reading">{String(r.hour).padStart(2, '0')}:00</td>
                      <td className="num m-reading">
                        {r.today != null
                          ? `${Math.round(r.today)} km/h`
                          : r.forecast != null
                            ? `${Math.round(r.forecast)} km/h, forecast`
                            : '–'}
                      </td>
                      <td className="num m-reading">{Math.round(r.lastWeek)} km/h</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <SpeedChart rows={speed} nowLabel={nowLabel} summary={summary} />
          )}
          <button
            type="button"
            className="link"
            style={{
              alignSelf: 'flex-start',
              background: 'none',
              border: 0,
              padding: 0,
              fontSize: 14,
            }}
            onClick={() => setTable((v) => !v)}
          >
            {table ? 'Show as a chart' : 'Show as a table'}
          </button>
        </section>
      )}
    </>
  );
}
