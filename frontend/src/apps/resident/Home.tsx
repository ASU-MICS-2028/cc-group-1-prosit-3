import { Camera, ChevronRight, LocateFixed, MapPin, Trash2, Waves, Wind } from 'lucide-react';
import { useMemo, useState } from 'react';
import { AIR_MAX_KM, airApi, alertsApi } from '../../api/mockApi';
import { smartCityApi } from '../../api/smartCityApi';
import { MapView, type MapMarker } from '../../components/MapView';
import {
  AqiChip,
  ErrorState,
  FillBar,
  Fresh,
  Note,
  OfflineBanner,
  Round,
  Sk,
  SyncIndicator,
  Tag,
} from '../../components/ui';
import { fmtGhs, fmtTime, relDay } from '../../lib/format';
import { nearestZone, tierName, ZONES, zoneName } from '../../lib/names';
import { useOutbox } from '../../lib/outbox';
import { href } from '../../lib/router';
import { useConnection, useResource } from '../../lib/runtime';
import { BIN_FULL_AT, binStatus } from '../../lib/status';
import type { AirForecast, CityAlert } from '../../types/redesign';
import type { DispatchPlan, SmartBin, SubscriptionRecord } from '../../types/smartCity';
import { airAdvice, OUTSIDE_PILOT, useProfile } from './profile';
import { PLANS } from './Plans';

/** "Collection expected tomorrow before 10:00" from the fill rate and today's route. */
export function collectionLine(bin: SmartBin, plan: DispatchPlan | null, now = new Date()): string {
  if (plan?.stops.some((s) => s.binId === bin.binId)) return "On today's collection route";
  if (bin.fillVelocityPerHr <= 0) return 'Collected when it fills up';
  const hours = Math.max(0, (BIN_FULL_AT - bin.fillPct) / bin.fillVelocityPerHr);
  const due = new Date(now.getTime() + hours * 3_600_000);
  due.setMinutes(0, 0, 0);
  due.setHours(Math.min(18, Math.max(10, due.getHours() + 2)));
  return `Collection expected ${relDay(due, now)} before ${fmtTime(due)}`;
}

function AreaPicker({ onPick }: { onPick: (zoneId: string) => void }) {
  const [geoError, setGeoError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const air = useResource('air:current', () => airApi.current(), {
    empty: [] as Awaited<ReturnType<typeof airApi.current>>,
  });
  const worst = air.data?.reduce<(typeof air.data)[number] | null>(
    (a, b) => (!a || b.aqi > a.aqi ? b : a),
    null,
  );

  function locate(): void {
    if (!('geolocation' in navigator)) {
      setGeoError("This phone can't share its location. Pick your area below.");
      return;
    }
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setBusy(false);
        onPick(nearestZone(p.coords.latitude, p.coords.longitude).id);
      },
      () => {
        setBusy(false);
        setGeoError(
          'Location is off for this app. Pick your area below, or turn location on in your settings.',
        );
      },
      { timeout: 10_000 },
    );
  }

  return (
    <>
      <div className="pad col" style={{ gap: 4, paddingTop: 20, paddingBottom: 12 }}>
        <h1 className="p-title">Home</h1>
        <p className="p-caption t2">Set your area to see your bin, air and alerts</p>
      </div>
      <div className="pad col" style={{ gap: 16 }}>
        <section className="card col" style={{ padding: '20px 16px', gap: 14 }}>
          <Round>
            <MapPin className="i s24" aria-hidden="true" />
          </Round>
          <h2 className="p-section">Where do you live or work?</h2>
          <p className="p-body t2">
            We use it to show the bins, air station and alerts near you. You can change it any time.
          </p>
          <button
            type="button"
            className="btn primary"
            style={{ width: '100%' }}
            onClick={locate}
            disabled={busy}
          >
            <LocateFixed className="i" aria-hidden="true" />
            {busy ? 'Finding you…' : 'Use my location'}
          </button>
          {geoError && <Note tone="warn">{geoError}</Note>}
          <div className="field">
            <label htmlFor="area">Or pick your area</label>
            <select
              id="area"
              className="input"
              defaultValue=""
              onChange={(e) => e.target.value && onPick(e.target.value)}
            >
              <option value="" disabled>
                Choose an area
              </option>
              {Object.values(ZONES).map((z) => (
                <option key={z.id} value={z.id}>
                  {z.name}
                </option>
              ))}
              <option value={OUTSIDE_PILOT}>Somewhere else in Accra</option>
            </select>
          </div>
        </section>
        {worst && (
          <section className="card col" style={{ padding: 16, gap: 8 }}>
            <h2 className="p-section">Air in Accra now</h2>
            <span className="p-body">{worst.station.displayName.replace(/ station$/, '')}</span>
            <span>
              <AqiChip aqi={worst.aqi} />
            </span>
            <p className="p-caption t2">Pick your area for the reading nearest you.</p>
          </section>
        )}
        <ReportButton note="You can report a problem anywhere, without setting an area." />
      </div>
    </>
  );
}

function ReportButton({ note }: { note?: string }) {
  return (
    <div className="col" style={{ gap: 8 }}>
      <a className="btn primary sz-56" href={href('/resident/report')}>
        <Camera className="i" aria-hidden="true" />
        Report a problem
      </a>
      {note && (
        <p className="p-caption t2" style={{ textAlign: 'center' }}>
          {note}
        </p>
      )}
    </div>
  );
}

function HomeLoading({ name }: { name: string }) {
  return (
    <>
      <div className="pad col" style={{ gap: 8, paddingTop: 20, paddingBottom: 12 }}>
        <h1 className="p-title">{name}</h1>
        <Sk w="140px" h={16} />
      </div>
      <div className="pad col" style={{ gap: 16 }} aria-busy="true" aria-label="Loading your area">
        <Sk h={200} r={12} />
        <div className="card col" style={{ padding: 16, gap: 12 }}>
          <Sk w="40%" h={20} />
          <Sk w="30%" h={32} />
          <Sk h={6} />
          <Sk w="80%" h={20} />
        </div>
        <div className="card col" style={{ padding: 16, gap: 12 }}>
          <Sk w="40%" h={20} />
          <Sk w="70%" h={20} />
        </div>
        <ReportButton />
      </div>
    </>
  );
}

export function Home() {
  const [profile, setProfile] = useProfile();
  const { online } = useConnection();
  const outbox = useOutbox(['report']);
  const zoneId = profile.zoneId;
  const zone = zoneId ? ZONES[zoneId] : undefined;

  const bins = useResource(`bins:${zoneId}`, () => smartCityApi.getBins(zoneId ?? undefined), {
    empty: [] as SmartBin[],
  });
  const subs = useResource('subscriptions', () => smartCityApi.getSubscriptions(), {
    empty: [] as SubscriptionRecord[],
  });
  const dispatch = useResource('dispatch', () => smartCityApi.getDispatchPlan(), {
    empty: null as DispatchPlan | null,
  });
  const air = useResource(
    `air:${zoneId}`,
    () => airApi.forecastNear(zone?.lat ?? 0, zone?.lng ?? 0),
    { empty: null as AirForecast | null },
  );
  const alerts = useResource(`alerts:${zoneId}`, () => alertsApi.list(zoneId ?? undefined), {
    empty: [] as CityAlert[],
  });

  const plan = useMemo(() => {
    const list = subs.data ?? [];
    return (
      list.find((s) => s.subscriptionId === profile.subscriptionId) ??
      list.find(
        (s) =>
          s.zoneId === zoneId &&
          s.phoneNumber.replace(/\D/g, '').endsWith(profile.phone.replace(/\D/g, '').slice(-9)),
      )
    );
  }, [subs.data, profile.subscriptionId, profile.phone, zoneId]);

  if (!zoneId) return <AreaPicker onPick={(id) => setProfile({ zoneId: id })} />;

  if (zoneId === OUTSIDE_PILOT) {
    return (
      <div className="pad col" style={{ gap: 16, paddingTop: 20 }}>
        <div className="row sp">
          <h1 className="p-title">Home</h1>
          <button
            type="button"
            className="btn quiet sz-36"
            onClick={() => setProfile({ zoneId: null })}
          >
            Change area
          </button>
        </div>
        <section className="card col" style={{ padding: '20px 16px', gap: 12 }}>
          <h2 className="p-section">Your area isn&apos;t in the pilot yet</h2>
          <p className="p-body t2">
            The pilot runs in 8 areas of Accra. You can still report a problem anywhere, and see air
            quality for the pilot areas.
          </p>
        </section>
        <ReportButton />
      </div>
    );
  }

  const name = zone?.name ?? zoneName(zoneId);
  if (bins.status === 'loading') return <HomeLoading name={name} />;
  if (bins.status === 'error') {
    return (
      <>
        {!online && (
          <OfflineBanner>
            You&apos;re offline, and nothing for {name} is saved on this phone yet. Reports still
            save and send later.
          </OfflineBanner>
        )}
        <div className="pad col" style={{ gap: 16, paddingTop: 20 }}>
          <h1 className="p-title">{name}</h1>
          <ErrorState what={`Couldn't load ${name}`} onRetry={bins.reload} />
          <ReportButton />
        </div>
      </>
    );
  }

  const bin =
    (bins.data ?? []).find((b) => b.binId === plan?.assignedBinId) ?? (bins.data ?? [])[0];
  const firstDay = !bin;
  const st = binStatus(bin?.fillPct);
  const tooFar = air.data ? air.data.distanceKm > AIR_MAX_KM : false;
  const nowPoint = air.data?.points.filter((p) => p.measured).at(-1);
  const residentAlerts = (alerts.data ?? []).filter((a) => a.forResidents);

  const markers: MapMarker[] = [];
  if (bin)
    markers.push({
      id: bin.binId,
      lat: bin.lat,
      lng: bin.lng,
      kind: st.kind,
      icon: Trash2,
      label: 'Your bin',
      detail: `${Math.round(bin.fillPct)}% full, ${st.word.toLowerCase()}`,
    });
  if (air.data && !tooFar && nowPoint)
    markers.push({
      id: air.data.station.stationId,
      lat: air.data.station.lat,
      lng: air.data.station.lng,
      kind: nowPoint.aqi > 100 ? 'act' : nowPoint.aqi > 50 ? 'watch' : 'good',
      icon: Wind,
      label: `Air ${nowPoint.aqi}`,
      detail: air.data.station.displayName,
    });
  if (residentAlerts.length && zone)
    markers.push({
      id: residentAlerts[0].alertId,
      lat: zone.lat - 0.006,
      lng: zone.lng - 0.005,
      kind: residentAlerts[0].severity,
      icon: Waves,
      label: 'Drain',
      detail: residentAlerts[0].forResidents?.title,
    });

  return (
    <>
      {!online && (
        <OfflineBanner>
          You&apos;re offline. Showing the last readings we have. Reports still save and send later.
        </OfflineBanner>
      )}
      <div className="pad col" style={{ gap: 4, paddingTop: 20, paddingBottom: 12 }}>
        <div className="row sp">
          <h1 className="p-title">{name}</h1>
          <button
            type="button"
            className="btn quiet sz-36"
            onClick={() => setProfile({ zoneId: null })}
          >
            Change area
          </button>
        </div>
        {firstDay ? (
          <span className="p-caption t2">New here. Readings for your street start today.</span>
        ) : (
          <Fresh at={bins.updatedAt} fromCache={bins.fromCache} />
        )}
      </div>
      <div className="pad col" style={{ gap: 16 }}>
        <div className="two-up">
          <div className="col" style={{ gap: 16 }}>
            <div
              style={{
                borderRadius: 12,
                overflow: 'hidden',
                border: '1px solid var(--color-border-hairline)',
              }}
            >
              <MapView
                title={`Map of ${name}`}
                center={zone ? [zone.lat, zone.lng] : [5.6, -0.17]}
                zoom={15}
                height={200}
                markers={markers}
                me={zone ? [zone.lat - 0.0006, zone.lng + 0.0014] : undefined}
                hideSwitch
                showLabels
              />
            </div>
            <SyncIndicator count={outbox.items.length} />
            {residentAlerts.length > 0 && (
              <section className="col" style={{ gap: 8 }}>
                <h2 className="p-section">Alerts for {name}</h2>
                {residentAlerts.map((a) => (
                  <div
                    key={a.alertId}
                    className="card row"
                    style={{ padding: '14px 16px', alignItems: 'flex-start', gap: 12 }}
                  >
                    <span className="col" style={{ gap: 4, flex: 1 }}>
                      <span>
                        <Tag kind={a.severity} />
                      </span>
                      <span className="p-body" style={{ fontWeight: 500 }}>
                        {a.forResidents?.title}
                      </span>
                      <span className="p-caption t2">{a.forResidents?.body}</span>
                    </span>
                    <ChevronRight className="i t2" aria-hidden="true" />
                  </div>
                ))}
              </section>
            )}
            {residentAlerts.length === 0 && alerts.status === 'ready' && (
              <section className="col" style={{ gap: 8 }}>
                <h2 className="p-section">Alerts for {name}</h2>
                <p className="p-caption t2">
                  No alerts right now. We&apos;ll tell you about floods and collection delays here.
                </p>
              </section>
            )}
          </div>
          <div className="col" style={{ gap: 16 }}>
            {plan && bin ? (
              <section className="card col" style={{ padding: 16, gap: 10 }} aria-label="Your bin">
                <div className="row sp">
                  <h2 className="p-section">Your bin</h2>
                  <Tag kind={st.kind}>{st.word}</Tag>
                </div>
                <div className="row" style={{ alignItems: 'baseline', gap: 8 }}>
                  <span className="p-figure">{Math.round(bin.fillPct)}%</span>
                  <span className="p-caption t2">full</span>
                </div>
                <FillBar pct={bin.fillPct} kind={st.kind} />
                <p className="p-body">{collectionLine(bin, dispatch.data)}</p>
                <div className="row sp" style={{ flexWrap: 'wrap', gap: '4px 12px' }}>
                  <span className="p-caption t2">{tierName(plan.tier)} plan</span>
                  <Fresh at={new Date(bin.lastUpdatedUtc)} fromCache={bins.fromCache} />
                </div>
              </section>
            ) : plan ? (
              <section className="card col" style={{ padding: 16, gap: 10 }}>
                <h2 className="p-section">Your bin</h2>
                <p className="p-body">
                  Your bin&apos;s first reading arrives within an hour of it being placed.
                </p>
                <span className="p-caption t2">{tierName(plan.tier)} plan</span>
              </section>
            ) : (
              <section className="card col" style={{ padding: 16, gap: 10 }}>
                <h2 className="p-section">Your bin</h2>
                <p className="p-body">You don&apos;t have a bin plan yet.</p>
                <p className="p-caption t2">
                  Plans start at {fmtGhs(PLANS[0].price)} a month. The community plan is a shared
                  bin for compound houses, collected twice a week.
                </p>
                <a className="link" href={href('/resident/plans')}>
                  See bin plans
                </a>
              </section>
            )}
            <section className="card col" style={{ padding: 16, gap: 10 }} aria-label="Air today">
              {air.status === 'loading' ? (
                <>
                  <Sk w="40%" h={20} />
                  <Sk w="70%" h={20} />
                </>
              ) : !air.data || !nowPoint ? (
                <>
                  <h2 className="p-section">Air today</h2>
                  <p className="p-body">No forecast for {name} yet.</p>
                </>
              ) : tooFar ? (
                <>
                  <h2 className="p-section">Air today</h2>
                  <p className="p-body">No air station near {name} yet.</p>
                  <p className="p-caption t2">
                    The nearest is {air.data.station.displayName.replace(/ station$/, '')},{' '}
                    {Math.round(air.data.distanceKm)} km away, too far for a fair forecast.
                  </p>
                </>
              ) : (
                <>
                  <div className="row sp" style={{ flexWrap: 'wrap', gap: 8 }}>
                    <h2 className="p-section">Air today</h2>
                    <AqiChip aqi={nowPoint.aqi} />
                  </div>
                  <p className="p-body">{airAdvice(air.data.points)}</p>
                  <div className="row sp" style={{ flexWrap: 'wrap', gap: '4px 12px' }}>
                    <a className="link p-caption" href={href('/resident/air')}>
                      See the next 48 hours
                    </a>
                    <Fresh at={new Date(air.data.generatedAtUtc)} fromCache={air.fromCache} />
                  </div>
                </>
              )}
            </section>
            <ReportButton
              note={!online ? "Saved on your phone until you're back online" : undefined}
            />
          </div>
        </div>
      </div>
    </>
  );
}
