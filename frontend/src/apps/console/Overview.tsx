import { CircleCheck, TrafficCone, Trash2, Wind, Zap } from 'lucide-react';
import { useState } from 'react';
import { AIR_STATIONS, airApi, baselineApi, reportsApi, sdgApi } from '../../api/mockApi';
import { MapView, type MapMarker } from '../../components/MapView';
import { Batch, ErrorState, Fresh, Sk, Tag } from '../../components/ui';
import { fmtTime } from '../../lib/format';
import { ACCRA_CENTRE, binName, congestion, feederName, ZONES, zoneName } from '../../lib/names';
import { href, navigate } from '../../lib/router';
import { useResource } from '../../lib/runtime';
import { aqiCategory, binStatus, BIN_FULL_AT } from '../../lib/status';
import type { SdgDashboard } from '../../types/redesign';
import { useConsole } from './data';

type Layer = 'Bins' | 'Traffic' | 'Feeders' | 'Air';
const LAYERS: Layer[] = ['Bins', 'Traffic', 'Feeders', 'Air'];

function Figure({
  label,
  value,
  sub,
  cmp,
  fresh,
  kind,
  big,
}: {
  label: string;
  value: string;
  sub: string;
  cmp: string;
  fresh: React.ReactNode;
  kind?: 'act' | 'watch';
  big?: boolean;
}) {
  return (
    <section className="card fig">
      <h2 className="d-caption t2" style={{ fontWeight: 500 }}>
        {label}
      </h2>
      <div className="row" style={{ alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
        <span className={big ? 'd-figure-lg' : 'd-figure'}>{value}</span>
        <span className="d-body">
          {kind && (
            <span
              className={`shape ${kind}${kind === 'watch' ? ' strong' : ''}`}
              style={{ marginRight: 4 }}
              aria-hidden="true"
            />
          )}
          {sub}
        </span>
      </div>
      <p className="cmp">{cmp}</p>
      {fresh}
    </section>
  );
}

function diff(
  now: number,
  then: number,
  unit: string,
  more: string,
  less: string,
  when: string,
): string {
  const d = Math.round(now - then);
  if (d === 0) return `Same as ${when}`;
  return `${Math.abs(d)}${unit} ${d > 0 ? more : less} than ${when}`;
}

export function Overview() {
  const c = useConsole();
  const [layers, setLayers] = useState<Layer[]>(['Bins', 'Traffic']);
  const base = useResource('baseline', baselineApi.get, {
    empty: { binsFullYesterday: 0, avgSpeedLastWeek: 0, lossFeedersYesterday: 0 },
  });
  const reports = useResource('reportStats', reportsApi.stats, {
    empty: { open: 0, overdue: 0, lastWeekOpen: 0 },
  });
  const sdg = useResource('sdg', sdgApi.get, { empty: null as SdgDashboard | null });
  const air = useResource('airNow', airApi.current, {
    empty: [] as Awaited<ReturnType<typeof airApi.current>>,
  });

  if (c.loading) {
    return (
      <div
        className="col"
        style={{ gap: 16 }}
        aria-busy="true"
        aria-label="Loading the city overview"
      >
        <div className="fig-grid">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="card fig">
              <Sk w="60%" h={16} />
              <Sk w="50%" h={36} />
              <Sk w="80%" h={16} />
            </div>
          ))}
        </div>
        <div className="map-row">
          <Sk h={520} r={12} />
          <div className="card col" style={{ padding: 16, gap: 14 }}>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Sk key={i} h={40} />
            ))}
          </div>
        </div>
      </div>
    );
  }
  if (c.failed && !c.bins.data) {
    return (
      <ErrorState
        what="Couldn't load the city overview"
        onRetry={() => [c.bins, c.traffic, c.energy].forEach((r) => r.reload())}
      />
    );
  }

  const bins = (c.bins.data ?? []).filter((b) => !c.area || b.zoneId === c.area);
  const traffic = (c.traffic.data ?? []).filter((t) => !c.area || t.zoneId === c.area);
  const energy = (c.energy.data ?? []).filter((f) => !c.area || f.zoneId === c.area);
  const full = bins.filter((b) => b.fillPct >= BIN_FULL_AT);
  const fullByZone = Object.entries(
    full.reduce<Record<string, number>>(
      (acc, b) => ({ ...acc, [b.zoneId]: (acc[b.zoneId] ?? 0) + 1 }),
      {},
    ),
  ).map(([z, n]) => `${n} at ${ZONES[z]?.short ?? zoneName(z)}`);
  const avg = traffic.length
    ? traffic.reduce((s, t) => s + t.estimatedSpeedKmh, 0) / traffic.length
    : 0;
  const slowest = [...traffic].sort((a, b) => a.estimatedSpeedKmh - b.estimatedSpeedKmh)[0];
  const loss = energy.filter((f) => f.lossOrFaultDetected);
  const b = base.data;
  const open = c.alerts.filter((a) => a.status !== 'Resolved');
  const weekday = new Date().toLocaleDateString('en-GB', { weekday: 'long' });

  const markers: MapMarker[] = [];
  if (layers.includes('Bins')) {
    for (const bin of bins) {
      const s = binStatus(bin.fillPct);
      markers.push({
        id: `ALR-BIN-${bin.binId}`,
        lat: bin.lat,
        lng: bin.lng,
        kind: s.kind,
        icon: Trash2,
        label: binName(bin.binId),
        detail: `${s.word}, ${Math.round(bin.fillPct)}% full`,
      });
    }
  }
  if (layers.includes('Traffic')) {
    for (const t of traffic) {
      const z = ZONES[t.zoneId];
      if (!z) continue;
      const cg = congestion(t.congestionLevel);
      markers.push({
        id: `ALR-TRF-${t.zoneId}`,
        lat: z.lat + 0.002,
        lng: z.lng - 0.003,
        kind: cg.kind,
        icon: TrafficCone,
        label: t.corridorName,
        detail: `${cg.word}, ${Math.round(t.estimatedSpeedKmh)} km/h`,
      });
    }
  }
  if (layers.includes('Feeders')) {
    for (const f of energy) {
      const z = ZONES[f.zoneId];
      if (!z) continue;
      markers.push({
        id: `ALR-NRG-${f.feederId}`,
        lat: z.lat - 0.003,
        lng: z.lng + 0.003,
        kind: f.lossOrFaultDetected ? 'act' : 'good',
        icon: Zap,
        label: feederName(f.feederId),
        detail: f.lossOrFaultDetected ? 'Suspected loss' : 'Normal',
      });
    }
  }
  if (layers.includes('Air')) {
    for (const a of air.data ?? []) {
      if (c.area && a.station.zoneId !== c.area) continue;
      const cat = aqiCategory(a.aqi);
      markers.push({
        id: `AIR-${a.station.stationId}`,
        lat: a.station.lat,
        lng: a.station.lng,
        kind: cat.kind,
        icon: Wind,
        label: a.station.displayName,
        detail: `Air ${a.aqi}, ${cat.word}`,
      });
    }
  }
  const center: [number, number] =
    c.area && ZONES[c.area] ? [ZONES[c.area].lat, ZONES[c.area].lng] : ACCRA_CENTRE;
  const figs = sdg.data?.figures ?? [];
  const strip = ['waste', 'reports', 'commute', 'energy']
    .map((id) => figs.find((f) => f.id === id))
    .filter((f) => f != null);

  return (
    <>
      <div className="fig-grid">
        <Figure
          big
          label="Bins full now"
          value={`${full.length} of ${bins.length}`}
          sub={full.length ? fullByZone.join(', ') : 'None over 80%'}
          cmp={
            b
              ? diff(full.length, b.binsFullYesterday, '', 'more', 'fewer', 'this time yesterday')
              : ''
          }
          fresh={<Fresh at={c.bins.updatedAt} fromCache={c.bins.fromCache} />}
          kind={full.length ? 'act' : undefined}
        />
        <Figure
          label="Average speed on main corridors"
          value={`${Math.round(avg)} km/h`}
          sub={
            slowest
              ? `${slowest.corridorName} slowest, ${Math.round(slowest.estimatedSpeedKmh)} km/h`
              : ''
          }
          cmp={
            b
              ? diff(
                  avg,
                  b.avgSpeedLastWeek,
                  ' km/h',
                  'faster',
                  'slower',
                  `last ${weekday} at ${fmtTime(new Date())}`,
                )
              : ''
          }
          fresh={<Fresh at={c.traffic.updatedAt} fromCache={c.traffic.fromCache} />}
        />
        <Figure
          label="Feeders with suspected losses"
          value={String(loss.length)}
          sub={loss.map((f) => feederName(f.feederId).replace(' feeder', '')).join(', ') || 'None'}
          cmp={b ? diff(loss.length, b.lossFeedersYesterday, '', 'more', 'fewer', 'yesterday') : ''}
          fresh={<Fresh at={c.energy.updatedAt} verb="Estimated" fromCache={c.energy.fromCache} />}
          kind={loss.length ? 'watch' : undefined}
        />
        <Figure
          label="Open citizen reports"
          value={String(reports.data?.open ?? '–')}
          sub={reports.data ? `${reports.data.overdue} overdue` : ''}
          cmp={
            reports.data
              ? diff(
                  reports.data.open,
                  reports.data.lastWeekOpen,
                  '',
                  'more',
                  'fewer',
                  `last ${weekday}`,
                )
              : ''
          }
          fresh={<Fresh at={reports.updatedAt} fromCache={reports.fromCache} />}
        />
      </div>

      <div className="map-row">
        <section className="card col" style={{ overflow: 'hidden' }}>
          <MapView
            title="City map"
            center={center}
            zoom={c.area ? 14 : 12}
            height={480}
            markers={markers}
            rounded={false}
            onSelect={(id) =>
              id.startsWith('ALR-') ? navigate(`/console/alerts/${id}`) : undefined
            }
            toolbar={
              <div
                className="row"
                style={{ gap: 6, flexWrap: 'wrap' }}
                role="group"
                aria-label="Map layers"
              >
                {LAYERS.map((l) => (
                  <button
                    key={l}
                    type="button"
                    className={`chip${layers.includes(l) ? ' on' : ''}`}
                    aria-pressed={layers.includes(l)}
                    style={{ height: 32 }}
                    onClick={() =>
                      setLayers((ls) => (ls.includes(l) ? ls.filter((x) => x !== l) : [...ls, l]))
                    }
                  >
                    {l}
                  </button>
                ))}
              </div>
            }
          />
          <div
            className="row"
            style={{
              gap: 16,
              padding: '10px 12px',
              flexWrap: 'wrap',
              borderTop: '1px solid var(--color-border-hairline)',
            }}
          >
            {(
              [
                ['good', 'Good'],
                ['watch', 'Watch'],
                ['act', 'Act now'],
                ['unknown', 'No reading'],
              ] as const
            ).map(([k, w]) => (
              <span key={k} className="row d-meta t2" style={{ gap: 6 }}>
                <span
                  className={`shape ${k}${k === 'watch' ? ' strong' : ''}`}
                  aria-hidden="true"
                />
                {w}
              </span>
            ))}
            <span className="row d-meta t2" style={{ gap: 6 }}>
              <Trash2 className="i s16" aria-hidden="true" />
              Bin
            </span>
            <span className="row d-meta t2" style={{ gap: 6 }}>
              <TrafficCone className="i s16" aria-hidden="true" />
              Junction
            </span>
            <span className="row d-meta t2" style={{ gap: 6 }}>
              <Zap className="i s16" aria-hidden="true" />
              Feeder
            </span>
            <span className="row d-meta t2" style={{ gap: 6 }}>
              <Wind className="i s16" aria-hidden="true" />
              Air station
            </span>
          </div>
        </section>

        <section className="card col" style={{ overflow: 'hidden' }}>
          <div className="row sp" style={{ padding: '14px 16px' }}>
            <h2 className="d-section">Alerts</h2>
            <span className="d-caption t2">
              {open.length ? `Top ${Math.min(5, open.length)} of ${open.length}` : '0 open'}
            </span>
          </div>
          {open.length === 0 ? (
            <div
              className="col"
              style={{ gap: 10, padding: '24px 16px', alignItems: 'flex-start' }}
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
              <p className="d-section">No open alerts</p>
              <p className="d-body t2">
                {c.area
                  ? `Nothing needs action in ${zoneName(c.area)} right now.`
                  : 'Nothing needs action right now.'}
              </p>
            </div>
          ) : (
            <>
              <ul>
                {open.slice(0, 5).map((a) => (
                  <li
                    key={a.alertId}
                    className="row"
                    style={{
                      gap: 10,
                      padding: '10px 16px',
                      borderTop: '1px solid var(--color-border-hairline)',
                      alignItems: 'flex-start',
                    }}
                  >
                    <span className="col" style={{ flex: 1, minWidth: 0, gap: 2 }}>
                      <span>
                        <Tag kind={a.severity} />
                      </span>
                      <span className="d-body" style={{ fontWeight: 500 }}>
                        {a.what}
                      </span>
                      <span className="d-caption t2">
                        {a.where} · since {fmtTime(a.sinceUtc)}
                      </span>
                    </span>
                    <a
                      className="btn quiet sz-36"
                      href={href(`/console/alerts/${a.alertId}`)}
                      aria-label={`Open ${a.what}, ${a.where}`}
                    >
                      Open
                    </a>
                  </li>
                ))}
              </ul>
              <div
                style={{
                  padding: '10px 16px',
                  borderTop: '1px solid var(--color-border-hairline)',
                }}
              >
                <a className="link" style={{ fontSize: 14 }} href={href('/console/alerts')}>
                  All {open.length} alerts
                </a>
              </div>
            </>
          )}
        </section>
      </div>

      <section className="card col" style={{ padding: '16px 0', gap: 12 }}>
        <div className="row sp" style={{ padding: '0 20px', flexWrap: 'wrap', gap: 8 }}>
          <h2 className="d-section">SDG 11 summary</h2>
          <span className="row" style={{ gap: 16 }}>
            {sdg.data && <Batch>Updated last night at {fmtTime(sdg.data.updatedAtUtc)}</Batch>}
            <a className="link" style={{ fontSize: 14 }} href={href('/portal/sdg11')}>
              Open the public SDG 11 page
            </a>
          </span>
        </div>
        {sdg.status === 'loading' ? (
          <div style={{ padding: '0 20px' }}>
            <Sk h={56} />
          </div>
        ) : strip.length === 0 ? (
          <p className="d-body t2" style={{ padding: '0 20px' }}>
            Not enough data yet. The first figures come after a full month of readings.
          </p>
        ) : (
          <div className="fig-grid" style={{ gap: 0 }}>
            {strip.map((f) => (
              <div
                key={f.id}
                className="col"
                style={{
                  gap: 2,
                  padding: '0 20px',
                  borderLeft: '1px solid var(--color-border-hairline)',
                }}
              >
                <span className="d-caption t2">{f.label}</span>
                <span className="d-section">{f.value}</span>
                <span className="d-caption t2">{f.comparison}</span>
              </div>
            ))}
          </div>
        )}
      </section>
      <p className="d-caption t2">
        Air stations: {AIR_STATIONS.length}. Waste, traffic and energy come from the live API; air,
        reports and SDG figures are simulated until their endpoints land.
      </p>
    </>
  );
}
