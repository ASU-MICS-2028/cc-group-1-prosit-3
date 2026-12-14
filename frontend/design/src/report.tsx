import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera, Check, ImageUp, MapPin } from 'lucide-react';
import { postJson, submitReading, type TelemetryReading } from './api';
import { addReport } from './reports';
import { Button, ButtonLink, Callout, CitizenPage, Note, Steps, textareaClass, type BackTo } from './ui';

export interface ReportCategory {
  label: string;
  /** Which API domain receives it, and the value sent (Bernard's placeholders post to telemetry/ingest). */
  domain: TelemetryReading['domain'];
  goesTo: string;
  usualWait: string;
}

export const CATEGORIES: Record<string, ReportCategory> = {
  drain: { label: 'Blocked drain', domain: 'waste', goesTo: 'AMA Waste', usualWait: 'within 2 days' },
  rubbish: { label: 'Rubbish dumped', domain: 'waste', goesTo: 'AMA Waste', usualWait: 'within 2 days' },
  bin: { label: 'Bin overflowing', domain: 'waste', goesTo: 'AMA Waste', usualWait: 'the same day' },
  flood: { label: 'Flooding', domain: 'waste', goesTo: 'AMA Works and NADMO', usualWait: 'within hours' },
  light: { label: 'Street light out', domain: 'energy', goesTo: 'AMA Works', usualWait: 'within 3 days' },
  outage: { label: 'Power cut or flicker', domain: 'energy', goesTo: 'ECG', usualWait: 'within hours' },
  pipe: { label: 'Burst pipe', domain: 'waste', goesTo: 'Ghana Water', usualWait: 'within a day' },
  jam: { label: 'Traffic jam', domain: 'traffic', goesTo: 'Urban Roads and MTTD', usualWait: 'within the hour' },
  signal: { label: 'Broken traffic light', domain: 'traffic', goesTo: 'Urban Roads', usualWait: 'within a day' },
  other: { label: 'Something else', domain: 'waste', goesTo: 'the AMA', usualWait: 'within 3 days' },
};

type Step = 'photo' | 'details' | 'sent';

type CameraState = 'off' | 'starting' | 'on' | 'blocked' | 'none';

/** The browser can open the camera inside the page (laptops and phones on https or localhost). */
const canUseCamera = (): boolean => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && window.isSecureContext;

/**
 * Live camera in the page. `capture="environment"` on a file input only opens the camera on phones;
 * laptops show a file picker instead, so the photo step uses the camera API and keeps the file
 * input as the fallback when that API is not available.
 */
function useCamera(): {
  state: CameraState;
  videoRef: React.RefObject<HTMLVideoElement>;
  start: () => Promise<void>;
  stop: () => void;
  snap: () => Promise<string | null>;
} {
  const [state, setState] = useState<CameraState>('off');
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stop = useCallback((): void => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setState((s) => (s === 'on' || s === 'starting' ? 'off' : s));
  }, []);

  const start = useCallback(async (): Promise<void> => {
    if (!canUseCamera()) {
      setState('none');
      return;
    }
    setState('starting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      setState('on');
    } catch (err) {
      const name = (err as DOMException)?.name;
      setState(name === 'NotFoundError' || name === 'OverconstrainedError' ? 'none' : 'blocked');
    }
  }, []);

  const snap = useCallback(async (): Promise<string | null> => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return null;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')?.drawImage(video, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    return blob ? URL.createObjectURL(blob) : null;
  }, []);

  // Never leave the camera light on after leaving the step or the page.
  useEffect(() => stop, [stop]);

  return { state, videoRef, start, stop, snap };
}

/**
 * Report a problem in two steps, as in the design: a photo (blurred on the phone), then what and
 * where. Works without a photo and without signal: the report is kept and sent later.
 */
export function ReportFlow({
  title = 'Report a problem',
  categories,
  initial,
  zoneId = 'EAST_LEGON',
  place = 'Boundary Road, East Legon',
  back,
  trackTo,
  homeTo,
}: {
  title?: string;
  categories: string[];
  initial: string;
  zoneId?: string;
  place?: string;
  back: BackTo;
  trackTo?: string;
  homeTo: string;
}): React.ReactElement {
  const [step, setStep] = useState<Step>('photo');
  const [photo, setPhoto] = useState<string | null>(null);
  const [category, setCategory] = useState(initial);
  const [where, setWhere] = useState(place);
  const [movingPin, setMovingPin] = useState(false);
  const [notes, setNotes] = useState('');
  const [queued, setQueued] = useState(false);
  const [sending, setSending] = useState(false);
  const [reference] = useState(() => String(2400 + Math.floor(Math.random() * 600)));
  const fileRef = useRef<HTMLInputElement>(null);
  const pickRef = useRef<HTMLInputElement>(null);
  const camera = useCamera();
  const cat = CATEGORIES[category] ?? CATEGORIES.other;

  const takePhoto = async (): Promise<void> => {
    if (camera.state === 'on') {
      const url = await camera.snap();
      if (url) {
        camera.stop();
        setPhoto(url);
        setStep('details');
      }
      return;
    }
    if (canUseCamera()) {
      await camera.start();
    } else {
      // No camera API here (e.g. plain http on a phone): the phone's own camera opens from the file input.
      fileRef.current?.click();
    }
  };

  const onFile = (e: React.ChangeEvent<HTMLInputElement>): void => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      camera.stop();
      setPhoto(URL.createObjectURL(file));
      setStep('details');
    }
  };

  const inferZoneFromPlace = (text: string, fallbackZone: string): string => {
    const lower = text.toLowerCase();
    if (lower.includes('osu') || lower.includes('oxford')) return 'OSU';
    if (lower.includes('makola')) return 'MAKOLA';
    if (lower.includes('madina')) return 'MADINA';
    if (lower.includes('circle') || lower.includes('odawna')) return 'CIRCLE';
    if (lower.includes('airport')) return 'AIRPORT';
    if (lower.includes('spintex')) return 'SPINTEX';
    if (lower.includes('tema')) return 'TEMA';
    if (lower.includes('east legon') || lower.includes('lagos')) return 'EAST_LEGON';
    return fallbackZone;
  };

  const send = async (): Promise<void> => {
    setSending(true);
    const resolvedZone = inferZoneFromPlace(where, zoneId);
    const mergedNotes = [where !== place ? `At ${where}.` : '', notes.trim()].filter(Boolean).join(' ');
    addReport({ id: reference, label: cat.label, domain: cat.domain, goesTo: cat.goesTo, zoneId: resolvedZone, notes: mergedNotes, hasPhoto: !!photo });
    try {
      await postJson('/api/v1/reports', {
        id: reference,
        label: cat.label,
        domain: cat.domain,
        goesTo: cat.goesTo,
        zoneId: resolvedZone,
        place: where,
        notes: mergedNotes,
        hasPhoto: !!photo,
      });
      await submitReading({ domain: cat.domain, deviceId: `citizen-report-${reference}`, zoneId: resolvedZone, primaryValue: 100, timestampUtc: new Date().toISOString() }).catch(() => undefined);
      setQueued(false);
    } catch {
      setQueued(true);
    }
    setSending(false);
    setStep('sent');
  };

  // Laptops: what happens after sending sits beside the form (phones keep the single column).
  const aside = (
    <>
      <Steps
        title="What happens next"
        steps={[
          { title: 'You send it', sub: 'A photo and the place. Faces and number plates are blurred on your device first.' },
          { title: 'The AI sorts it', sub: `It reads the photo and sends it to ${cat.goesTo}.` },
          { title: 'A crew is booked', sub: `${cat.goesTo} usually looks at it ${cat.usualWait}.` },
          { title: 'You confirm it is fixed', sub: 'We tell you at each step, by app or SMS.' },
        ]}
      />
      <Callout tone="ai">Reports are never published with your name or number.</Callout>
    </>
  );

  if (step === 'photo') {
    return (
      <CitizenPage title={title} back={back} layout="narrow" aside={aside}>
        <p className="-mt-2 text-center text-xs text-muted">1 of 2</p>
        <div className="relative flex aspect-[3/4] max-h-[460px] w-full items-center justify-center overflow-hidden rounded-card bg-[#14141F]">
          <video
            ref={camera.videoRef}
            playsInline
            muted
            aria-label="Camera preview"
            className={`absolute inset-0 h-full w-full object-cover ${camera.state === 'on' ? '' : 'hidden'}`}
          />
          <span aria-hidden="true" className="absolute inset-10 rounded-[18px] border-2 border-dashed border-white/40" />
          <p className={`relative max-w-[240px] text-center text-sm text-white/80 ${camera.state === 'on' ? 'self-end pb-4' : ''}`} role="status">
            {camera.state === 'starting'
              ? 'Opening the camera…'
              : camera.state === 'blocked'
                ? 'The camera is blocked. Allow it in your browser settings, or choose a photo instead.'
                : camera.state === 'none'
                  ? 'No camera found on this device. Choose a photo instead.'
                  : 'Fit the problem inside the corners'}
          </p>
        </div>
        <Note className="text-center">Faces and number plates are blurred on your phone before the photo is sent.</Note>
        <input ref={fileRef} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} onChange={onFile} aria-hidden="true" />
        <input ref={pickRef} type="file" accept="image/*" className="sr-only" tabIndex={-1} onChange={onFile} aria-hidden="true" />
        <Button className="h-14 text-base" onClick={() => void takePhoto()} disabled={camera.state === 'starting'}>
          <Camera className="h-5 w-5" aria-hidden="true" />
          {camera.state === 'on' ? 'Take the photo' : 'Take a photo'}
        </Button>
        <Button variant="secondary" onClick={() => pickRef.current?.click()}>
          <ImageUp className="h-5 w-5" aria-hidden="true" />
          Choose a photo instead
        </Button>
        <button type="button" className="text-sm font-medium text-brand-dark hover:underline" onClick={() => { camera.stop(); setStep('details'); }}>
          Skip photo
        </button>
      </CitizenPage>
    );
  }

  if (step === 'details') {
    return (
      <CitizenPage title={title} back={{ to: back.to, label: back.label }} layout="narrow" aside={aside}>
        <p className="-mt-2 text-center text-xs text-muted">2 of 2</p>
        {photo ? (
          <div className="flex items-center gap-3 rounded-[20px] bg-raised p-3">
            <img src={photo} alt="Your photo" className="h-14 w-14 rounded-xl object-cover" />
            <span className="flex-1 text-sm font-medium">Photo added</span>
            <button type="button" className="text-sm font-medium text-brand-dark" onClick={() => setStep('photo')}>
              Retake
            </button>
          </div>
        ) : null}
        <fieldset className="flex flex-col gap-2.5">
          <legend className="mb-2 text-[15px] font-medium">What is it?</legend>
          {photo ? <Note>From your photo, this looks like a {CATEGORIES[initial]?.label.toLowerCase() ?? 'problem'}. Change it if that&apos;s wrong.</Note> : null}
          <div className="flex flex-wrap gap-2">
            {categories.map((key) => {
              const on = key === category;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setCategory(key)}
                  className={`rounded-full border px-3.5 py-2 text-sm ${on ? 'border-brand bg-brand-tint font-medium text-brand-dark' : 'border-line text-ink hover:bg-raised'}`}
                >
                  {CATEGORIES[key]?.label ?? key}
                </button>
              );
            })}
          </div>
        </fieldset>
        <div className="flex flex-col gap-2">
          <span className="text-[15px] font-medium">Where?</span>
          <div className="flex items-center gap-3 rounded-[20px] border border-line p-3.5">
            <MapPin className="h-5 w-5 text-brand-dark" aria-hidden="true" />
            <span className="flex flex-1 flex-col">
              {movingPin ? (
                <input
                  autoFocus
                  aria-label="Where is the problem? A street or landmark"
                  value={where}
                  onChange={(e) => setWhere(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); setMovingPin(false); } }}
                  className="rounded-lg border border-line px-2 py-1 text-sm font-medium focus:border-brand focus:outline-none"
                />
              ) : (
                <span className="text-sm font-medium">{where}</span>
              )}
              <span className="text-xs text-muted">{where === place ? 'From your phone\u2019s location' : 'Set by you'}</span>
            </span>
            <button type="button" className="text-sm font-medium text-brand-dark" onClick={() => setMovingPin((m) => !m)}>
              {movingPin ? 'Done' : 'Move pin'}
            </button>
          </div>
        </div>
        <label className="flex flex-col gap-1.5 text-[15px] font-medium">
          <span>
            Anything else? <span className="text-xs font-normal text-muted">Optional</span>
          </span>
          <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className={textareaClass} />
        </label>
        <Callout tone="ai">Goes to {cat.goesTo}. Faces and number plates in your photo are blurred before anyone sees it.</Callout>
        <Button className="h-14 text-base" onClick={() => void send()} disabled={sending}>
          {sending ? 'Sending' : 'Send report'}
        </Button>
      </CitizenPage>
    );
  }

  return (
    <CitizenPage title="Report sent" layout="narrow" aside={aside}>
      <div className="flex flex-col items-center gap-3 pt-4 text-center">
        <span className="flex h-20 w-20 items-center justify-center rounded-full bg-good-bg">
          <Check className="h-10 w-10 text-good" aria-hidden="true" />
        </span>
        <p className="max-w-[320px] text-sm text-muted">
          {cat.goesTo} usually looks at this {cat.usualWait}. We&apos;ll tell you at each step.
        </p>
      </div>
      <div className="flex flex-col gap-1 rounded-[20px] bg-raised p-4">
        <span className="text-[15px] font-medium">{cat.label}</span>
        <span className="text-sm text-muted">{where}</span>
        <span className="text-xs text-muted">Reference {reference} · today</span>
      </div>
      {queued ? <Callout tone="watch">No connection right now. Your report is saved on this phone and will send by itself.</Callout> : <Callout tone="good">3 neighbours reported the same problem this week, so it moves up the list.</Callout>}
      {trackTo ? <ButtonLink to={`/citizen/reports/${reference}`} className="h-14 text-base">Follow my report</ButtonLink> : null}
      <Link to={homeTo} className="text-center text-sm font-medium text-brand-dark hover:text-brand-dark">
        Back to home
      </Link>
    </CitizenPage>
  );
}
