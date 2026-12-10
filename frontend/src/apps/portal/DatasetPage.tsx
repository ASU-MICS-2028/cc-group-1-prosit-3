import { Check, ChevronRight, Download } from 'lucide-react';
import { useState } from 'react';
import { openDataApi, toCsv, trafficRows } from '../../api/mockApi';
import { ErrorState, PilotTag, Sk } from '../../components/ui';
import { fmtDay, fmtTime } from '../../lib/format';
import { ZONE_IDS, ZONES } from '../../lib/names';
import { href } from '../../lib/router';
import { useConnection, useForcedState, useResource } from '../../lib/runtime';
import type { Dataset, TrafficHourRow } from '../../types/redesign';

const PREVIEW_ROWS = 8;

/** The last 7 full days, newest first, as YYYY-MM-DD. */
function lastDays(n = 7): string[] {
  const out: string[] = [];
  for (let i = 1; i <= n; i += 1) {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - i);
    out.push(d.toISOString().slice(0, 10));
  }
  return out;
}

function size(text: string): string {
  const mb = new Blob([text]).size / 1_048_576;
  return mb < 0.1 ? `${Math.max(1, Math.round(mb * 1024))} KB` : `${mb.toFixed(1)} MB`;
}

function save(name: string, text: string, type: string) {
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

export function DatasetPage({ id }: { id: string }) {
  const { online } = useConnection();
  const forced = useForcedState();
  const days = lastDays();
  const [zone, setZone] = useState('');
  const [date, setDate] = useState(days[0]);
  const [hour, setHour] = useState(7);
  const meta = useResource(`dataset:${id}`, () => openDataApi.dataset(id), {
    empty: null as Dataset | null,
  });
  const rows = useResource(
    `rows:${date}:${zone}`,
    () => openDataApi.rows(date, zone || undefined),
    { empty: [] as TrafficHourRow[] },
  );

  const d = meta.data;
  const crumbs = (
    <nav className="crumbs" aria-label="Breadcrumb">
      <a className="link" href={href('/portal/data/traffic-hourly')}>
        Open data
      </a>
      <ChevronRight className="i s16" aria-hidden="true" />
      <span>{d?.title ?? 'Dataset'}</span>
    </nav>
  );

  if (meta.status === 'loading') {
    return (
      <>
        {crumbs}
        <div className="col" style={{ gap: 12 }} aria-busy="true" aria-label="Loading the dataset">
          <Sk w="50%" h={44} />
          <Sk w="70%" h={20} />
          <Sk h={80} r={12} />
          <Sk h={320} r={12} />
        </div>
      </>
    );
  }
  if (meta.status === 'error' || !d) {
    return (
      <>
        {crumbs}
        <ErrorState what="Couldn't load this dataset" onRetry={meta.reload} />
      </>
    );
  }

  const all = rows.data ?? [];
  const atHour = all.filter((r) => Number(r.hour_start.slice(11, 13)) === hour);
  const preview = forced === 'empty' ? [] : atHour.slice(0, PREVIEW_ROWS);
  const nextHour = Array.from({ length: 24 }, (_, i) => (hour + 1 + i) % 24).find((h) =>
    all.some((r) => Number(r.hour_start.slice(11, 13)) === h),
  );
  const fullDay = trafficRows(date);
  const csv = toCsv(fullDay);
  const json = JSON.stringify(fullDay);
  const areaName = zone ? ZONES[zone].name : 'all areas';
  const metaRows: [string, string][] = [
    ['Updated', d.updateFrequency],
    [
      'Last updated',
      `${fmtDay(d.lastUpdatedUtc)} ${new Date(d.lastUpdatedUtc).getFullYear()}, ${fmtTime(d.lastUpdatedUtc)}`,
    ],
    ['Covers', d.covers],
    ['Rows', d.rowCount.toLocaleString('en-GB')],
    ['Formats', d.formats.join(', ')],
    ['Licence', d.licence],
  ];

  const filters = (
    <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
      <label className="sel">
        Area:
        <select value={zone} onChange={(e) => setZone(e.target.value)} style={selStyle}>
          <option value="">All areas</option>
          {ZONE_IDS.map((z) => (
            <option key={z} value={z}>
              {ZONES[z].name}
            </option>
          ))}
        </select>
      </label>
      <label className="sel">
        <span className="visually-hidden">Day</span>
        <select value={date} onChange={(e) => setDate(e.target.value)} style={selStyle}>
          {days.map((x) => (
            <option key={x} value={x}>
              {fmtDay(`${x}T12:00:00Z`)}
            </option>
          ))}
        </select>
      </label>
      <label className="sel">
        <span className="visually-hidden">Hour</span>
        <select value={hour} onChange={(e) => setHour(Number(e.target.value))} style={selStyle}>
          {Array.from({ length: 24 }, (_, h) => (
            <option key={h} value={h}>
              {String(h).padStart(2, '0')}:00
            </option>
          ))}
        </select>
      </label>
    </div>
  );

  return (
    <>
      {crumbs}
      <div className="row sp" style={{ alignItems: 'flex-start', flexWrap: 'wrap', gap: 24 }}>
        <div className="col" style={{ gap: 10, maxWidth: 720 }}>
          <h1 className="d-title" style={{ fontSize: 36, lineHeight: '44px' }}>
            {d.title}
          </h1>
          <p className="d-body" style={{ fontSize: 16, lineHeight: '26px' }}>
            {d.description}
          </p>
          <span>
            <PilotTag />
          </span>
        </div>
        <div className="col" style={{ gap: 8, minWidth: 240 }}>
          <button
            type="button"
            className="btn primary"
            disabled={!online}
            onClick={() => save(`traffic-hourly-${date}.csv`, csv, 'text/csv')}
          >
            <Download className="i" aria-hidden="true" />
            Download CSV, {size(csv)}
          </button>
          <button
            type="button"
            className="btn secondary"
            disabled={!online}
            onClick={() => save(`traffic-hourly-${date}.json`, json, 'application/json')}
          >
            Download JSON, {size(json)}
          </button>
          <p className="d-caption t2">
            {online ? `${fmtDay(`${date}T12:00:00Z`)}, all areas` : 'Downloads need a connection'}
          </p>
        </div>
      </div>
      <dl className="card meta-grid">
        {metaRows.map(([k, v]) => (
          <div key={k} className="col">
            <dt className="d-caption t2">{k}</dt>
            <dd className="d-body">{v}</dd>
          </div>
        ))}
      </dl>

      <section className="col" style={{ gap: 12 }}>
        <div className="row sp" style={{ flexWrap: 'wrap', gap: 8 }}>
          <h2 className="d-section">
            {preview.length ? `Preview, first ${preview.length} rows` : 'Preview'}
          </h2>
          {filters}
        </div>
        {rows.status === 'loading' ? (
          <Sk h={320} r={12} />
        ) : preview.length === 0 ? (
          <div className="card col" style={{ padding: 32, gap: 10, alignItems: 'flex-start' }}>
            <h3 className="d-section">
              No rows for {areaName} on {fmtDay(`${date}T12:00:00Z`)} at{' '}
              {String(hour).padStart(2, '0')}:00
            </h3>
            <p className="d-body t2">
              {zone === 'SPINTEX'
                ? 'The Flower Pot counter was switched off for road works that morning, so those hours have no count. Other hours that day are in the download.'
                : 'No counter sent readings for that hour. Other hours that day are in the download.'}
            </p>
            <div className="row" style={{ gap: 8 }}>
              {nextHour != null && forced !== 'empty' && (
                <button
                  type="button"
                  className="btn secondary sz-36"
                  onClick={() => setHour(nextHour)}
                >
                  Next hour with data
                </button>
              )}
              <button
                type="button"
                className="btn quiet sz-36"
                onClick={() => {
                  setZone('');
                  setHour(7);
                }}
              >
                Clear filters
              </button>
            </div>
          </div>
        ) : (
          <div className="wrapx">
            <table className="tbl">
              <thead>
                <tr>
                  {d.columns.map((col) => (
                    <th
                      key={col.name}
                      scope="col"
                      className={
                        ['intersections', 'vehicle_count', 'avg_speed_kmh'].includes(col.name)
                          ? 'num'
                          : undefined
                      }
                    >
                      {col.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {preview.map((r) => (
                  <tr key={`${r.hour_start}-${r.zone_id}`}>
                    <td className="m-reading">{r.hour_start}</td>
                    <td className="m-reading">{r.zone_id}</td>
                    <td>{r.zone_name}</td>
                    <td className="num m-reading">{r.intersections}</td>
                    <td className="num m-reading">
                      {r.vehicle_count == null ? '<10' : r.vehicle_count.toLocaleString('en-GB')}
                    </td>
                    <td className="num m-reading">{r.avg_speed_kmh?.toFixed(2) ?? ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="ds-grid">
        <section className="col" style={{ gap: 12 }}>
          <h2 className="d-section">Columns</h2>
          <div className="wrapx">
            <table className="tbl">
              <thead>
                <tr>
                  <th scope="col" style={{ width: '26%' }}>
                    Column
                  </th>
                  <th scope="col" style={{ width: '50%' }}>
                    What it means
                  </th>
                  <th scope="col" style={{ width: '24%' }}>
                    Type
                  </th>
                </tr>
              </thead>
              <tbody>
                {d.columns.map((col) => (
                  <tr key={col.name}>
                    <td className="m-reading">{col.name}</td>
                    <td style={{ whiteSpace: 'normal' }}>{col.meaning}</td>
                    <td className="t2" style={{ whiteSpace: 'normal' }}>
                      {col.type}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <div className="col" style={{ gap: 28 }}>
          <section className="col" style={{ gap: 12 }}>
            <h2 className="d-section">Use the API</h2>
            <p className="d-body t2">
              Same data as the download, one area and day at a time. No key needed for up to 60
              calls a minute.
            </p>
            <pre className="code">
              {`${d.apiExample}\n\n${JSON.stringify(trafficRows(days[0], 'CIRCLE').slice(7, 8)).replace(/]$/, ', …]')}`}
            </pre>
          </section>
          <section className="col" style={{ gap: 8 }}>
            <h2 className="d-section">How personal data was removed</h2>
            <ul className="col d-body" style={{ gap: 6 }}>
              {[
                'Counters count vehicles only. No cameras, no number plates, no phone tracking.',
                '30-second readings are added up into whole hours per area.',
                "Counts under 10 show as <10, with no speed, so quiet streets can't point to one household.",
                'Broken sensor packets, about 1 in 200, are dropped.',
              ].map((t) => (
                <li key={t} className="row" style={{ gap: 8, alignItems: 'flex-start' }}>
                  <Check
                    className="i s16"
                    aria-hidden="true"
                    style={{ marginTop: 3, flex: 'none' }}
                  />
                  {t}
                </li>
              ))}
            </ul>
          </section>
          <section className="col" style={{ gap: 8 }}>
            <h2 className="d-section">Licence and contact</h2>
            <p className="d-body">
              Free to use, share and adapt under{' '}
              <a
                className="link"
                href="https://creativecommons.org/licenses/by/4.0/"
                target="_blank"
                rel="noreferrer"
              >
                {d.licence}
              </a>
              . Credit &quot;SmartCity Accra pilot, Accra Metropolitan Assembly&quot;.
            </p>
            <p className="d-body">
              Questions or a mistake in the data?{' '}
              <a className="link" href="mailto:opendata@smartcity-accra.example">
                Write to the open data team
              </a>
              .
            </p>
          </section>
        </div>
      </div>
    </>
  );
}
