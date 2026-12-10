import {
  ArrowLeft,
  Camera,
  Check,
  CircleHelp,
  CloudUpload,
  Construction,
  Droplet,
  Image as ImageIcon,
  LightbulbOff,
  LocateFixed,
  Mic,
  RefreshCw,
  Search,
  TrafficCone,
  Trash,
  Trash2,
  Waves,
  Wind,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { reportsApi } from '../../api/mockApi';
import { MapView } from '../../components/MapView';
import { Done, Note, OfflineBanner, Round, SyncIndicator } from '../../components/ui';
import { fmtDay, fmtPhone } from '../../lib/format';
import { ZONES } from '../../lib/names';
import { enqueue, useOutbox } from '../../lib/outbox';
import { href, navigate } from '../../lib/router';
import { useConnection, useForcedState } from '../../lib/runtime';
import type {
  CitizenReport,
  Classification,
  NearbyReports,
  NewReport,
  ReportCategory,
} from '../../types/redesign';
import { useProfile } from './profile';

export const CATEGORIES: { name: ReportCategory; icon: LucideIcon }[] = [
  { name: 'Bin full or overflowing', icon: Trash2 },
  { name: 'Illegal dumping', icon: Trash },
  { name: 'Blocked drain or flooding', icon: Waves },
  { name: 'Broken streetlight', icon: LightbulbOff },
  { name: 'Burst or leaking pipe', icon: Droplet },
  { name: 'Traffic light not working', icon: TrafficCone },
  { name: 'Pothole', icon: Construction },
  { name: 'Bad smell or smoke', icon: Wind },
  { name: 'Something else', icon: CircleHelp },
];

type Step = 1 | 2 | 3 | 4 | 'sent' | 'saved' | 'photo-failed';

interface Photo {
  url: string;
  name: string;
}

function Steps({ step, onBack }: { step: 1 | 2 | 3 | 4; onBack: () => void }) {
  return (
    <>
      <header className="ptop">
        <button
          type="button"
          className="iconbtn"
          aria-label={step === 1 ? 'Leave report' : 'Back'}
          onClick={onBack}
        >
          <ArrowLeft className="i" aria-hidden="true" />
        </button>
        <h1>Report a problem</h1>
        <a className="iconbtn" href={href('/resident')} aria-label="Close">
          <X className="i" aria-hidden="true" />
        </a>
      </header>
      <div className="col" style={{ gap: 6 }}>
        <div className="steps" aria-hidden="true">
          {[1, 2, 3, 4].map((i) => (
            <i key={i} className={i <= step ? 'on' : ''} />
          ))}
        </div>
        <p className="pad p-caption t2">Step {step} of 4</p>
      </div>
    </>
  );
}

function Timeline({ done }: { done: number }) {
  const steps = ['Sent', 'Received', 'Assigned to a team', 'Fixed'];
  return (
    <ol className="col">
      {steps.map((s, i) => (
        <li
          key={s}
          className="row"
          style={{ position: 'relative', gap: 12, height: 36, alignItems: 'flex-start' }}
        >
          {i < done ? (
            <span
              style={{
                width: 20,
                height: 20,
                borderRadius: '50%',
                background: 'var(--color-good-shape)',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flex: 'none',
              }}
            >
              <Check className="i s16" aria-hidden="true" />
            </span>
          ) : (
            <span
              style={{
                width: 20,
                height: 20,
                borderRadius: '50%',
                border: '1.5px solid var(--color-border-control)',
                flex: 'none',
              }}
            />
          )}
          {i < 3 && (
            <span
              style={{
                position: 'absolute',
                left: 9,
                top: 22,
                bottom: -2,
                width: 2,
                background: 'var(--color-border-hairline)',
              }}
            />
          )}
          <span className={`p-body${i < done ? '' : ' t2'}`} style={{ marginTop: -2 }}>
            {s}
            <span className="visually-hidden">{i < done ? ', done' : ', not yet'}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

export function Report() {
  const [profile] = useProfile();
  const { online } = useConnection();
  const forced = useForcedState();
  const outbox = useOutbox(['report']);
  const zone = ZONES[profile.zoneId ?? ''] ?? ZONES.CIRCLE;

  const [step, setStep] = useState<Step>(1);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [loc, setLoc] = useState({ lat: zone.lat, lng: zone.lng, fromPhoto: false });
  const [geo, setGeo] = useState<'idle' | 'busy' | 'denied'>('idle');
  const [address, setAddress] = useState('');
  const [landmark, setLandmark] = useState('');
  const [nearby, setNearby] = useState<NearbyReports[]>([]);
  const [joins, setJoins] = useState<string | null>(null);
  const [dismissedNearby, setDismissedNearby] = useState(false);
  const [desc, setDesc] = useState('');
  const [suggestion, setSuggestion] = useState<Classification | null>(null);
  const [category, setCategory] = useState<ReportCategory | null>(null);
  const [details, setDetails] = useState('');
  const [voice, setVoice] = useState<'none' | 'recording' | 'saved'>('none');
  const [contact, setContact] = useState<NewReport['contact']>('text');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<CitizenReport | null>(null);
  const [categoryError, setCategoryError] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const recorder = useRef<MediaRecorder | null>(null);

  useEffect(() => {
    let alive = true;
    reportsApi.nearby(loc.lat, loc.lng).then((n) => alive && setNearby(n));
    return () => {
      alive = false;
    };
  }, [loc.lat, loc.lng]);

  useEffect(() => {
    if (desc.trim().length < 6) {
      setSuggestion(null);
      return;
    }
    let alive = true;
    const t = window.setTimeout(() => {
      reportsApi.classify(desc).then((c) => {
        if (!alive) return;
        setSuggestion(c);
        if (c) setCategory((cur) => cur ?? c.category);
      });
    }, 350);
    return () => {
      alive = false;
      window.clearTimeout(t);
    };
  }, [desc]);

  useEffect(() => () => photos.forEach((p) => URL.revokeObjectURL(p.url)), [photos]);

  function addPhotos(files: FileList | null): void {
    if (!files) return;
    const next = [...photos];
    for (const f of Array.from(files).slice(0, 3 - photos.length))
      next.push({ url: URL.createObjectURL(f), name: f.name });
    setPhotos(next);
    if (next.length) setStep(2);
  }

  function locate(): void {
    if (!('geolocation' in navigator)) {
      setGeo('denied');
      return;
    }
    setGeo('busy');
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setLoc({ lat: p.coords.latitude, lng: p.coords.longitude, fromPhoto: false });
        setGeo('idle');
      },
      () => setGeo('denied'),
      { timeout: 10_000 },
    );
  }

  async function toggleVoice(): Promise<void> {
    if (voice === 'recording') {
      recorder.current?.stop();
      setVoice('saved');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      rec.onstop = () => stream.getTracks().forEach((t) => t.stop());
      rec.start();
      recorder.current = rec;
      setVoice('recording');
    } catch {
      setVoice('none');
    }
  }

  function payload(withPhotos = true): NewReport {
    return {
      category: category ?? 'Something else',
      description: [desc, details].filter(Boolean).join('\n'),
      lat: loc.lat,
      lng: loc.lng,
      address,
      landmark,
      photoCount: withPhotos ? photos.length : 0,
      hasVoiceNote: voice === 'saved',
      contact,
      phone: contact === 'none' ? undefined : profile.phone,
      joinsReportId: joins ?? undefined,
    };
  }

  async function send(withPhotos = true): Promise<void> {
    if (!online) {
      enqueue('report', `${category ?? 'Report'} report`, payload(withPhotos));
      setStep('saved');
      return;
    }
    if (withPhotos && photos.length > 0 && forced === 'error') {
      setStep('photo-failed');
      return;
    }
    setSending(true);
    try {
      setSent(await reportsApi.create(payload(withPhotos)));
      setStep('sent');
    } catch {
      enqueue('report', `${category ?? 'Report'} report`, payload(withPhotos));
      setStep('saved');
    } finally {
      setSending(false);
    }
  }

  const back = () => {
    if (step === 1) navigate('/resident');
    else if (typeof step === 'number') setStep((step - 1) as Step);
  };

  const banner = !online ? (
    <OfflineBanner>
      You&apos;re offline. Reports will send when you&apos;re back online.
    </OfflineBanner>
  ) : null;

  if (step === 'saved') {
    return (
      <>
        {banner}
        <header className="ptop">
          <span style={{ width: 12 }} />
          <h1>Report a problem</h1>
        </header>
        <div className="pad col" style={{ gap: 16, paddingTop: 16 }}>
          <Round>
            <CloudUpload className="i s24" aria-hidden="true" />
          </Round>
          <h2 className="p-title">Saved on your phone</h2>
          <p className="p-body">
            Your {(category ?? 'report').toLowerCase()} report will send when you&apos;re back
            online. You don&apos;t need to keep the app open.
          </p>
          <SyncIndicator count={outbox.items.length} />
          <p className="p-caption t2">You&apos;ll get a reference number once it&apos;s sent.</p>
        </div>
        <div className="foot">
          <a className="btn primary" href={href('/resident')}>
            Back to home
          </a>
          <button type="button" className="btn secondary" onClick={() => window.location.reload()}>
            Report another problem
          </button>
        </div>
      </>
    );
  }

  if (step === 'sent' && sent) {
    return (
      <>
        <header className="ptop">
          <span style={{ width: 12 }} />
          <h1>Report a problem</h1>
          <a className="iconbtn" href={href('/resident')} aria-label="Close">
            <X className="i" aria-hidden="true" />
          </a>
        </header>
        <div className="pad col" style={{ gap: 16, paddingTop: 8 }}>
          <Done />
          <h2 className="p-title" role="status">
            Report sent
          </h2>
          <dl className="card col" style={{ padding: 16, gap: 12, boxShadow: 'none' }}>
            <div className="col">
              <dt className="p-caption t2">Reference</dt>
              <dd className="p-section">{sent.reportId}</dd>
            </div>
            <div className="col">
              <dt className="p-caption t2">It went to</dt>
              <dd className="p-body">
                {sent.assignedTo}. You don&apos;t need to contact them yourself.
              </dd>
            </div>
          </dl>
          <section className="col" style={{ gap: 10 }}>
            <h3 className="p-section">What happens next</h3>
            <Timeline done={1} />
            <p className="p-caption t2">
              {sent.contact === 'none'
                ? 'You asked us not to contact you. Check progress with the reference above.'
                : `We'll text ${fmtPhone(profile.phone)} when a team is assigned and when it's fixed.`}
              {sent.joinsReportId
                ? ' Your report joins the others here, so it counts for more.'
                : ''}
            </p>
          </section>
        </div>
        <div className="foot">
          <a className="btn primary" href={href('/resident')}>
            Track this report
          </a>
          <a className="btn secondary" href={href('/resident')}>
            Back to home
          </a>
        </div>
      </>
    );
  }

  if (step === 'photo-failed') {
    return (
      <>
        <Steps step={4} onBack={() => setStep(4)} />
        <div className="pad col" style={{ gap: 16, paddingTop: 16 }}>
          <h2 className="p-title">Your photo didn&apos;t upload</h2>
          <div className="row" style={{ gap: 10 }}>
            <span
              className="p-caption"
              style={{
                width: 108,
                height: 108,
                borderRadius: 12,
                background: 'var(--color-act-bg)',
                border: '1.5px solid var(--color-act-fg)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 4,
                color: 'var(--color-act-fg)',
              }}
            >
              <span className="shape act" aria-hidden="true" />
              Didn&apos;t upload
            </span>
          </div>
          <Note tone="err">
            <b style={{ fontWeight: 500 }}>The connection dropped while sending your photo.</b> Try
            again, or send the report without it. You can add it later.
          </Note>
        </div>
        <div className="foot">
          <button
            type="button"
            className="btn primary"
            onClick={() => void send(true)}
            disabled={sending}
          >
            <RefreshCw className="i" aria-hidden="true" />
            Try again
          </button>
          <button
            type="button"
            className="btn secondary"
            onClick={() => void send(false)}
            disabled={sending}
          >
            Send without the photo
          </button>
        </div>
      </>
    );
  }

  if (step === 1) {
    return (
      <>
        {banner}
        <Steps step={1} onBack={back} />
        <div className="pad col" style={{ gap: 12, paddingTop: 16 }}>
          <h2 className="p-title">Take a photo of the problem</h2>
          <p className="p-body t2">A photo helps the team find and fix it faster.</p>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            capture="environment"
            multiple
            className="visually-hidden"
            id="photo"
            onChange={(e) => addPhotos(e.target.files)}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            style={{
              width: '100%',
              height: 320,
              borderRadius: 16,
              border: 0,
              background: 'var(--color-photo-slot)',
              color: 'var(--color-photo-slot-fg)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              font: '500 16px/24px var(--font-sans)',
            }}
          >
            <Camera className="i s24" aria-hidden="true" />
            Open the camera
          </button>
          <div className="row sp" style={{ padding: '4px 0' }}>
            <label htmlFor="photo" className="btn quiet">
              <ImageIcon className="i" aria-hidden="true" />
              Choose from gallery
            </label>
            <button type="button" className="btn quiet" onClick={() => setStep(2)}>
              Skip
            </button>
          </div>
          <p className="p-caption t2" style={{ textAlign: 'center' }}>
            Up to 3 photos. No photo? Skip, it&apos;s optional.
          </p>
        </div>
      </>
    );
  }

  if (step === 2) {
    const dup = nearby[0];
    return (
      <>
        {banner}
        <Steps step={2} onBack={back} />
        <div className="pad col" style={{ gap: 14, paddingTop: 16, paddingBottom: 16 }}>
          <h2 className="p-title">Where is it?</h2>
          <div
            style={{
              borderRadius: 12,
              overflow: 'hidden',
              border: '1px solid var(--color-border-hairline)',
            }}
          >
            <MapView
              title="Problem location"
              center={[loc.lat, loc.lng]}
              zoom={16}
              height={240}
              pin={{
                lat: loc.lat,
                lng: loc.lng,
                onMove: (lat, lng) => setLoc({ lat, lng, fromPhoto: false }),
              }}
              hideSwitch
            />
          </div>
          {geo === 'denied' ? (
            <Note tone="warn">
              Location is off for this app, so the pin starts at your area. Drag it to the right
              spot, tap the map, or type a place.
            </Note>
          ) : (
            <p className="p-caption t2">Drag the pin or tap the map to put it on the exact spot.</p>
          )}
          <button
            type="button"
            className="btn secondary"
            style={{ width: '100%' }}
            onClick={locate}
            disabled={geo === 'busy' || geo === 'denied'}
          >
            <LocateFixed className="i" aria-hidden="true" />
            {geo === 'busy' ? 'Finding you…' : 'Use my location'}
          </button>
          <div className="field">
            <label htmlFor="addr">Place or GhanaPost address</label>
            <div className="input">
              <Search className="i t2" aria-hidden="true" />
              <input
                id="addr"
                value={address}
                placeholder="For example GA-183-8164"
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>
          </div>
          <div className="field">
            <label htmlFor="lm">Landmark (optional)</label>
            <input
              id="lm"
              className="input"
              value={landmark}
              placeholder="Opposite the Total filling station"
              onChange={(e) => setLandmark(e.target.value)}
            />
          </div>
          {dup && !dismissedNearby && !joins && (
            <section
              className="card col"
              style={{ padding: '14px 16px', gap: 10, boxShadow: 'none' }}
              aria-live="polite"
            >
              <p className="p-body">
                <b style={{ fontWeight: 500 }}>
                  {dup.count} {dup.count === 1 ? 'person has' : 'people have'} already reported{' '}
                  {dup.category === 'Pothole' ? 'a pothole' : 'a blocked drain'} here.
                </b>{' '}
                Add yours to theirs?
              </p>
              <p className="p-caption t2">
                {dup.where} · first reported {fmtDay(dup.firstAtUtc)} · with {dup.assignedTo}
              </p>
              <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn secondary sz-36"
                  onClick={() => {
                    setJoins(dup.reportId);
                    setCategory(dup.category);
                  }}
                >
                  Add mine to theirs
                </button>
                <button
                  type="button"
                  className="btn quiet sz-36"
                  onClick={() => setDismissedNearby(true)}
                >
                  Mine is different
                </button>
              </div>
            </section>
          )}
          {joins && (
            <Note tone="info">
              Your report will be added to the {nearby[0]?.count ?? ''} already there.
            </Note>
          )}
        </div>
        <div className="foot">
          <button type="button" className="btn primary" onClick={() => setStep(3)}>
            Continue
          </button>
        </div>
      </>
    );
  }

  if (step === 3) {
    return (
      <>
        {banner}
        <Steps step={3} onBack={back} />
        <div className="pad col" style={{ gap: 14, paddingTop: 16, paddingBottom: 16 }}>
          <h2 className="p-title">What is it?</h2>
          <div className="field">
            <label htmlFor="d">Say it in a few words (optional)</label>
            <input
              id="d"
              className="input"
              value={desc}
              placeholder="For example: gutter full of rubbish"
              onChange={(e) => setDesc(e.target.value)}
            />
          </div>
          {suggestion && (
            <Note tone="info">
              We think this is{' '}
              {suggestion.category === 'Something else' ? (
                'something else'
              ) : (
                <b style={{ fontWeight: 500 }}>{suggestion.category.toLowerCase()}</b>
              )}
              . Change it if not.
            </Note>
          )}
          {categoryError && (
            <Note tone="err">Pick what the problem is, or choose Something else.</Note>
          )}
          <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="visually-hidden">Category</legend>
            <div
              style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}
            >
              {CATEGORIES.map((c) => {
                const on = category === c.name;
                return (
                  <button
                    key={c.name}
                    type="button"
                    className={`tile${on ? ' on' : ''}`}
                    aria-pressed={on}
                    style={{
                      width: 'auto',
                      textAlign: 'left',
                      padding: 0,
                      color: 'var(--color-text-primary)',
                    }}
                    onClick={() => {
                      setCategory(c.name);
                      setCategoryError(false);
                    }}
                  >
                    <span className="media" style={{ height: 64, width: '100%' }}>
                      <c.icon className="i s24" aria-hidden="true" />
                    </span>
                    <span className="label" style={{ fontSize: 15, lineHeight: '20px' }}>
                      {c.name}
                    </span>
                    <span className="mark">
                      {on && <Check className="i s16" aria-hidden="true" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>
        </div>
        <div className="foot">
          <button
            type="button"
            className="btn primary"
            onClick={() => {
              if (!category) setCategoryError(true);
              else setStep(4);
            }}
          >
            Continue
          </button>
        </div>
      </>
    );
  }

  const canRecord = typeof window !== 'undefined' && 'MediaRecorder' in window;
  return (
    <>
      {banner}
      <Steps step={4} onBack={back} />
      <div className="pad col" style={{ gap: 16, paddingTop: 16, paddingBottom: 16 }}>
        <h2 className="p-title">Anything else?</h2>
        <div className="card row" style={{ padding: 12, gap: 12, boxShadow: 'none' }}>
          {photos[0] ? (
            <img
              src={photos[0].url}
              alt="Your photo"
              style={{ width: 56, height: 56, borderRadius: 8, objectFit: 'cover', flex: 'none' }}
            />
          ) : (
            <span
              className="photo"
              style={{
                width: 56,
                height: 56,
                borderRadius: 8,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flex: 'none',
              }}
            >
              <Camera className="i" aria-hidden="true" />
            </span>
          )}
          <span className="col" style={{ gap: 2, minWidth: 0 }}>
            <span className="p-body" style={{ fontWeight: 500 }}>
              {category}
            </span>
            <span className="p-caption t2">{landmark || address || 'Location set on the map'}</span>
          </span>
        </div>
        <div className="field">
          <label htmlFor="t">Details (optional)</label>
          <textarea
            id="t"
            className="input area"
            rows={3}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
          />
        </div>
        {canRecord && (
          <button
            type="button"
            className="btn secondary"
            style={{ width: '100%' }}
            onClick={() => void toggleVoice()}
          >
            <Mic className="i" aria-hidden="true" />
            {voice === 'recording'
              ? 'Stop recording'
              : voice === 'saved'
                ? 'Voice note added. Record again'
                : 'Record a voice note instead'}
          </button>
        )}
        <fieldset style={{ border: 0, padding: 0, margin: 0 }} className="col">
          <legend className="p-section" style={{ padding: '0 0 4px' }}>
            How should we keep you posted?
          </legend>
          {(
            [
              ['text', 'Text me updates', `To ${fmtPhone(profile.phone)}`],
              ['call', 'Call me if they need to ask something', 'Same number'],
              ['none', "Don't contact me", "You won't hear back about it"],
            ] as const
          ).map(([v, t, s]) => (
            <label
              key={v}
              className="choice-row"
              style={{ alignItems: 'flex-start', padding: '6px 0' }}
            >
              <input
                type="radio"
                name="contact"
                value={v}
                checked={contact === v}
                onChange={() => setContact(v)}
                style={{ width: 20, height: 20, marginTop: 2, accentColor: 'var(--color-accent)' }}
              />
              <span className="col">
                <span className="p-body">{t}</span>
                <span className="p-caption t2">{s}</span>
              </span>
            </label>
          ))}
        </fieldset>
      </div>
      <div className="foot">
        <button
          type="button"
          className="btn primary"
          onClick={() => void send(true)}
          disabled={sending}
        >
          {sending ? 'Sending…' : online ? 'Send report' : 'Save and send later'}
        </button>
      </div>
    </>
  );
}
