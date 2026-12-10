import { useState } from 'react';
import { sdgApi } from '../../api/mockApi';
import { AirDaysChart, DAY_NAMES } from '../../components/charts';
import { Batch, ErrorState, PilotTag, Sk } from '../../components/ui';
import { fmtDay, fmtTime } from '../../lib/format';
import { href } from '../../lib/router';
import { useForcedState, useResource } from '../../lib/runtime';
import type { AirDaysMonth, SdgDashboard } from '../../types/redesign';

function airCsv(months: AirDaysMonth[]): string {
  return [
    'month,good,moderate,unhealthy_for_sensitive_groups,unhealthy',
    ...months.map((m) => `"${m.month}",${m.good},${m.moderate},${m.usg},${m.unhealthy}`),
  ].join('\n');
}

/** Before a full month of readings, a figure says when it will appear (spec 10, empty state). */
function firstFigureDate(): string {
  const d = new Date();
  d.setMonth(d.getMonth() + 1, 1);
  return fmtDay(d);
}

export function SdgPage() {
  const forced = useForcedState();
  const sdg = useResource('sdg', sdgApi.get, { empty: null as SdgDashboard | null });
  const [table, setTable] = useState(false);
  const notEnough = forced === 'empty' || (sdg.status === 'ready' && !sdg.data);
  const data = sdg.data;
  const since = notEnough
    ? `1 ${new Date().toLocaleDateString('en-GB', { month: 'short' })} ${new Date().getFullYear()}`
    : (data?.since ?? '');

  const head = (
    <div className="col" style={{ gap: 10, maxWidth: 760 }}>
      <h1 className="d-title" style={{ fontSize: 36, lineHeight: '44px' }}>
        How Accra is doing on SDG 11
      </h1>
      <p className="d-body" style={{ fontSize: 16, lineHeight: '26px' }}>
        Sustainable cities and communities: figures from the SmartCity pilot in 8 areas of Accra
        {since ? ` since ${since}` : ''}. Each figure says how it&apos;s worked out, in the notes at
        the bottom.
      </p>
      <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
        <PilotTag />
        {data && (
          <Batch>
            {sdg.fromCache
              ? `Saved copy from ${fmtDay(data.updatedAtUtc)}, ${fmtTime(data.updatedAtUtc)}`
              : `Updated last night at ${fmtTime(data.updatedAtUtc)}`}
          </Batch>
        )}
      </div>
    </div>
  );

  if (sdg.status === 'loading') {
    return (
      <>
        {head}
        <div className="sdg-grid" aria-busy="true" aria-label="Loading the SDG 11 figures">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="card fig">
              <Sk w="60%" h={16} />
              <Sk w="40%" h={36} />
              <Sk w="80%" h={16} />
            </div>
          ))}
        </div>
        <Sk h={260} r={12} />
      </>
    );
  }
  if (sdg.status === 'error') {
    return (
      <>
        {head}
        <ErrorState what="Couldn't load the SDG 11 figures" onRetry={sdg.reload} />
      </>
    );
  }

  const figures = data?.figures ?? [];
  const notes = [
    ...(figures.length ? figures : sdgPlaceholders()).map((f) => f.method),
    data?.airDaysMethod ?? AIR_DAYS_METHOD,
  ];
  const first = firstFigureDate();

  return (
    <>
      {head}
      <div className="sdg-grid">
        {(notEnough ? sdgPlaceholders() : figures).map((f, i) => {
          const ready = !notEnough && f.ready;
          return (
            <section key={f.id} className="card fig" style={{ padding: '20px 24px' }}>
              <h2 className="d-caption t2" style={{ fontWeight: 500 }}>
                {f.label}
                <sup className="fn">
                  <a
                    href={`#fn-${i + 1}`}
                    onClick={(e) => (
                      e.preventDefault(),
                      document.getElementById(`fn-${i + 1}`)?.scrollIntoView()
                    )}
                    aria-label={`Note ${i + 1}`}
                  >
                    {i + 1}
                  </a>
                </sup>
              </h2>
              {ready ? (
                <>
                  <span className={i === 0 ? 'd-figure-lg' : 'd-figure'}>{f.value}</span>
                  <p className="cmp">{f.comparison}</p>
                </>
              ) : (
                <>
                  <span className="d-section t2">Not enough data yet</span>
                  <p className="cmp">First figure on {first}, after a full month of readings</p>
                </>
              )}
            </section>
          );
        })}
      </div>

      <section className="card col" style={{ padding: 24, gap: 16 }}>
        <div className="row sp" style={{ flexWrap: 'wrap', gap: 8 }}>
          <h2 className="d-section">
            Air quality days by category<sup className="fn">7</sup>
          </h2>
          {!notEnough && data && (
            <a
              className="link"
              style={{ fontSize: 14 }}
              href={`data:text/csv;charset=utf-8,${encodeURIComponent(airCsv(data.airDays))}`}
              download="air-quality-days.csv"
            >
              Download this data
            </a>
          )}
        </div>
        {notEnough || !data ? (
          <p className="d-body t2">
            Not enough data yet. The first monthly count comes out on {first}.
          </p>
        ) : (
          <>
            <p className="d-body t2">
              Harmattan dust has pushed more days into the higher categories since late November.
            </p>
            {table ? (
              <div className="wrapx">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th scope="col">Month</th>
                      {DAY_NAMES.map((n) => (
                        <th key={n} scope="col" className="num">
                          {n}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.airDays.map((m) => (
                      <tr key={m.month}>
                        <td>{m.month}</td>
                        <td className="num m-reading">{m.good}</td>
                        <td className="num m-reading">{m.moderate}</td>
                        <td className="num m-reading">{m.usg}</td>
                        <td className="num m-reading">{m.unhealthy}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <AirDaysChart months={data.airDays} />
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
          </>
        )}
      </section>

      <section
        className="col"
        style={{ gap: 10, borderTop: '1px solid var(--color-border-hairline)', paddingTop: 20 }}
      >
        <h2 className="d-section">How each figure is worked out</h2>
        <ol className="col" style={{ gap: 6, maxWidth: 900 }}>
          {notes.map((t, i) => (
            <li
              key={i}
              id={`fn-${i + 1}`}
              className="row d-caption t2"
              style={{ gap: 8, alignItems: 'flex-start' }}
            >
              <span style={{ minWidth: 16 }}>{i + 1}.</span>
              <span>{t}</span>
            </li>
          ))}
        </ol>
        <p className="d-caption t2">
          Every figure comes from data in the{' '}
          <a className="link" href={href('/portal/data/traffic-hourly')}>
            open data catalogue
          </a>
          . Questions about a figure:{' '}
          <a className="link" href="mailto:opendata@smartcity-accra.example">
            ask the open data team
          </a>
          .
        </p>
      </section>
    </>
  );
}

const AIR_DAYS_METHOD =
  'Days whose highest hourly AQI falls in each US EPA category, across the 6 air stations.';

/** Labels and methods shown before the first month of readings is in. */
function sdgPlaceholders() {
  return [
    [
      'Commute delay on main corridors',
      'Average minutes per km on the 8 pilot corridors, weekday rush hours, against the first month of the pilot.',
    ],
    [
      'Waste collected on time',
      'Share of bins emptied before they passed 95% full. Bins with no reading for over 2 hours are left out.',
    ],
    [
      'Energy losses found',
      'Difference between estimated and metered load, kept up for at least 6 hours. Estimated by state estimation from feeder meters.',
    ],
    [
      'Reports fixed within 7 days',
      'Citizen reports marked fixed by the assigned team and not reopened by the resident within 7 days.',
    ],
    [
      'Residents who reported or voted',
      'People with at least one report sent or one vote cast. Counted once each, whatever they did.',
    ],
    [
      'Homes on the community plan',
      'Homes on the community plan, from the subscriptions list, against all homes with a bin plan.',
    ],
  ].map(([label, method], i) => ({
    id: String(i),
    label,
    value: '',
    comparison: '',
    method,
    ready: false,
  }));
}
