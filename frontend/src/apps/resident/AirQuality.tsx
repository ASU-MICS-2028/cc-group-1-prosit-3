import { ArrowLeft, Wind } from 'lucide-react';
import { useState } from 'react';
import { AIR_MAX_KM, airApi } from '../../api/mockApi';
import { AirChart } from '../../components/charts';
import { AqiChip, ErrorState, Fresh, OfflineBanner, Round, Sk } from '../../components/ui';
import { fmtDay, fmtTime } from '../../lib/format';
import { ZONES, zoneName } from '../../lib/names';
import { href } from '../../lib/router';
import { useConnection, useResource } from '../../lib/runtime';
import { aqiCategory } from '../../lib/status';
import type { AirForecast } from '../../types/redesign';
import { ADVICE_GROUPS, airSummary, useProfile } from './profile';

function Top() {
  return (
    <header className="ptop">
      <a className="iconbtn" href={href('/resident')} aria-label="Back to home">
        <ArrowLeft className="i" aria-hidden="true" />
      </a>
      <h1>Air quality</h1>
    </header>
  );
}

export function AirQuality() {
  const [profile, setProfile] = useProfile();
  const { online } = useConnection();
  const [table, setTable] = useState(false);
  const zone = ZONES[profile.zoneId ?? ''] ?? ZONES.EAST_LEGON;
  const air = useResource(`air:${zone.id}`, () => airApi.forecastNear(zone.lat, zone.lng), {
    empty: null as AirForecast | null,
  });

  const areaRow = (
    <div className="row sp">
      <span className="p-body">{zone.name}</span>
      <a
        className="link p-caption"
        href={href('/resident')}
        onClick={() => setProfile({ zoneId: null })}
      >
        Change area
      </a>
    </div>
  );

  if (air.status === 'loading') {
    return (
      <>
        <Top />
        <div
          className="pad col"
          style={{ gap: 16, paddingTop: 8 }}
          aria-busy="true"
          aria-label="Loading air quality"
        >
          {areaRow}
          <div className="card col" style={{ padding: 16, gap: 10 }}>
            <Sk w="50%" h={28} />
            <Sk h={20} />
            <Sk w="80%" h={20} />
          </div>
          <div className="card col" style={{ padding: 16, gap: 10 }}>
            <Sk w="40%" h={20} />
            <Sk h={220} r={8} />
          </div>
        </div>
      </>
    );
  }
  if (air.status === 'error') {
    return (
      <>
        {!online && (
          <OfflineBanner>
            You&apos;re offline, and no forecast is saved on this phone yet.
          </OfflineBanner>
        )}
        <Top />
        <div className="pad col" style={{ gap: 16, paddingTop: 8 }}>
          {areaRow}
          <ErrorState what="Couldn't load the air forecast" onRetry={air.reload} />
        </div>
      </>
    );
  }

  const f = air.data;
  if (!f || f.points.length === 0 || f.distanceKm > AIR_MAX_KM) {
    const nearest = f?.station.displayName.replace(/ station$/, '');
    return (
      <>
        <Top />
        <div className="pad col" style={{ gap: 16, paddingTop: 8 }}>
          {areaRow}
          <section className="card col" style={{ padding: '20px 16px', gap: 12 }}>
            <Round>
              <Wind className="i s24" aria-hidden="true" />
            </Round>
            <h2 className="p-section">No air station near {zoneName(zone.id)} yet</h2>
            <p className="p-body t2">
              {f
                ? `The nearest one is at ${nearest}, ${Math.round(f.distanceKm)} km away. That's too far to give you a fair forecast, so we don't show one.`
                : 'There are no readings for this area yet.'}
            </p>
          </section>
          <section className="card col" style={{ padding: 16, gap: 8, boxShadow: 'none' }}>
            <h3 className="p-section">Want a station here?</h3>
            <p className="p-caption t2">Residents will vote on where the next stations go.</p>
            <a className="link" href={href('/resident/say')}>
              Have your say
            </a>
          </section>
        </div>
      </>
    );
  }

  const nowIdx = Math.max(0, f.points.findIndex((p) => !p.measured) - 1);
  const now = f.points[nowIdx];
  const peak = f.points.slice(nowIdx).reduce((a, b) => (b.aqi > a.aqi ? b : a));
  const summary = airSummary(f.points);
  const offlineTime = air.updatedAt ? fmtTime(air.updatedAt) : '';

  return (
    <>
      {!online && (
        <OfflineBanner>You&apos;re offline. This forecast is from {offlineTime}.</OfflineBanner>
      )}
      <Top />
      <div className="pad col" style={{ gap: 16, paddingTop: 8, paddingBottom: 16 }}>
        {areaRow}
        <section className="card col" style={{ padding: 16, gap: 10 }}>
          <div className="row sp">
            <span className="p-caption t2">{online ? 'Now' : `At ${offlineTime}`}</span>
            <Fresh at={new Date(f.generatedAtUtc)} fromCache={air.fromCache} />
          </div>
          <span>
            <AqiChip aqi={now.aqi} />
          </span>
          <p className="p-body">{summary}</p>
        </section>
        <section className="card col" style={{ padding: 16, gap: 10 }}>
          <div className="row sp">
            <h2 className="p-section">Next 48 hours</h2>
            <button
              type="button"
              className="btn quiet sz-36"
              onClick={() => setTable((t) => !t)}
              aria-pressed={table}
            >
              {table ? 'Show as a chart' : 'Show as a table'}
            </button>
          </div>
          {table ? (
            <div style={{ maxHeight: 320, overflowY: 'auto' }}>
              <table className="tbl">
                <thead>
                  <tr>
                    <th scope="col" style={{ width: '40%' }}>
                      Time
                    </th>
                    <th scope="col" className="num" style={{ width: '20%' }}>
                      AQI
                    </th>
                    <th scope="col" style={{ width: '40%' }}>
                      Category
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {f.points
                    .slice(nowIdx)
                    .filter((_, i) => i % 3 === 0)
                    .map((p) => (
                      <tr key={p.hourUtc}>
                        <td>
                          {fmtDay(p.hourUtc)}, {fmtTime(p.hourUtc)}
                        </td>
                        <td className="num">{p.aqi}</td>
                        <td style={{ whiteSpace: 'normal' }}>{aqiCategory(p.aqi).word}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          ) : (
            <>
              <AirChart
                points={f.points}
                nowLabel={online ? 'Now' : offlineTime}
                summary={summary}
              />
              <div className="row p-meta t2" style={{ gap: 16, flexWrap: 'wrap' }}>
                <span className="row" style={{ gap: 6 }}>
                  <span style={{ width: 16, height: 2, background: 'var(--color-text-primary)' }} />
                  Measured
                </span>
                <span className="row" style={{ gap: 6 }}>
                  <span style={{ width: 16, borderTop: '2px dashed var(--color-text-primary)' }} />
                  Forecast
                </span>
                <span className="row" style={{ gap: 6 }}>
                  <span
                    style={{
                      width: 12,
                      height: 10,
                      background: 'var(--color-text-primary)',
                      opacity: 0.15,
                    }}
                  />
                  Likely range
                </span>
              </div>
            </>
          )}
        </section>
        <section className="card col" style={{ padding: '16px 16px 6px', gap: 6 }}>
          <h2 className="p-section" style={{ paddingBottom: 4 }}>
            What to do
          </h2>
          <ul>
            {ADVICE_GROUPS(peak.aqi).map((a) => (
              <li
                key={a.group}
                className="col"
                style={{
                  gap: 2,
                  padding: '10px 0',
                  borderTop: '1px solid var(--color-border-hairline)',
                }}
              >
                <span className="p-body" style={{ fontWeight: 500 }}>
                  {a.group}
                </span>
                <span className="p-caption t2">{a.text}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="card row sp" style={{ padding: '14px 16px', boxShadow: 'none' }}>
          <span className="col">
            <span className="p-body">{f.station.displayName}</span>
            <span className="p-caption t2">
              {f.distanceKm < 1
                ? `${Math.round(f.distanceKm * 1000)} m`
                : `${f.distanceKm.toFixed(1)} km`}{' '}
              from the middle of {zone.short}
            </span>
          </span>
        </section>
      </div>
    </>
  );
}
