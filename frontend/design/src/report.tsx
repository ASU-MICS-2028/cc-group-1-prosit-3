import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera, Check, EyeOff, ImageUp, MapPin } from 'lucide-react';
import { zoneName, type TelemetryReading } from './api';
import { BlurEditor, shrinkToJpeg } from './photo';
import { PILOT_ZONES, nearestZone } from './place';
import { sendReport, type CitizenReport } from './reports';
import { Button, ButtonLink, Callout, CitizenPage, Dropdown, Note, Steps, textareaClass, type BackTo } from './ui';

export interface ReportCategory {
  label: string;
  /** Which team's queue it lands in on the staff dashboards. */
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

type LocationState = { state: 'idle' | 'finding' | 'found' | 'off'; lat?: number; lng?: number; km?: number };

/**
 * Report a problem in two steps, as in the design: a photo (the resident can blur faces and plates
 * first), then what and where. The place comes from the phone's location when it is allowed.
 * Works without a photo and without signal: the report is kept on the device and sent later.
 */
export function ReportFlow({
  title = 'Report a problem',
  categories,
  initial,
  zoneId: startZone = 'EAST_LEGON',
  place = '',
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
  const [zoneId, setZoneId] = useState(startZone);
  const [loc, setLoc] = useState<LocationState>({ state: 'idle' });
  const [blurring, setBlurring] = useState(false);
  const [blurred, setBlurred] = useState(false);
  const [notes, setNotes] = useState('');
  const [queued, setQueued] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<CitizenReport | null>(null);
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

  // Ask the phone where it is once the resident reaches the details step.
  useEffect(() => {
    if (step !== 'details' || loc.state !== 'idle') return;
    if (typeof navigator === 'undefined' || !navigator.geolocation || !window.isSecureContext) {
      setLoc({ state: 'off' });
      return;
    }
    setLoc({ state: 'finding' });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const near = nearestZone(pos.coords.latitude, pos.coords.longitude);
        setLoc({ state: 'found', lat: pos.coords.latitude, lng: pos.coords.longitude, km: near.km });
        setZoneId(near.zoneId);
        setWhere((w) => w || `Near ${zoneName(near.zoneId)}`);
      },
      () => setLoc({ state: 'off' }),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    );
  }, [step, loc.state]);

  const send = async (): Promise<void> => {
    setSending(true);
    setError(null);
    try {
      const shrunk = photo ? await shrinkToJpeg(photo) : null;
      const result = await sendReport({
        category,
        label: cat.label,
        domain: cat.domain,
        goesTo: cat.goesTo,
        zoneId,
        place: where.trim() || zoneName(zoneId),
        latitude: loc.state === 'found' ? loc.lat : null,
        longitude: loc.state === 'found' ? loc.lng : null,
        notes: notes.trim(),
        photo: shrunk,
      });
      setSent(result.report);
      setQueued(result.queued);
      setStep('sent');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The report could not be sent.');
    }
    setSending(false);
  };

  // Laptops: what happens after sending sits beside the form (phones keep the single column).
  const aside = (
    <>
      <Steps
        title="What happens next"
        steps={[
          { title: 'You send it', sub: 'A photo and the place. Tap any face or number plate to blur it before sending.' },
          { title: 'It goes to the right team', sub: `The kind of problem you pick sends it to ${cat.goesTo}.` },
          { title: 'A crew is booked', sub: `${cat.goesTo} usually looks at it ${cat.usualWait}.` },
          { title: 'You see it fixed', sub: 'Each change shows in My reports.' },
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
        <Note className="text-center">Next you can tap any face or number plate to blur it. Only the blurred photo is sent.</Note>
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
        {photo && blurring ? (
          <BlurEditor
            src={photo}
            onDone={(edited) => {
              setPhoto(edited);
              setBlurred(true);
              setBlurring(false);
            }}
            onCancel={() => setBlurring(false)}
          />
        ) : photo ? (
          <div className="flex flex-col gap-2 rounded-[20px] bg-raised p-3">
            <div className="flex items-center gap-3">
              <img src={photo} alt="Your photo" className="h-14 w-14 rounded-xl object-cover" />
              <span className="flex flex-1 flex-col">
                <span className="text-sm font-medium">Photo added</span>
                <span className="text-xs text-muted">{blurred ? 'Blurred where you tapped' : 'Nothing blurred yet'}</span>
              </span>
              <button type="button" className="text-sm font-medium text-brand-dark" onClick={() => { setBlurred(false); setStep('photo'); }}>
                Retake
              </button>
            </div>
            <Button variant="secondary" className="h-11" onClick={() => setBlurring(true)}>
              <EyeOff className="h-4 w-4" aria-hidden="true" />
              Blur faces or number plates
            </Button>
          </div>
        ) : null}
        <fieldset className="flex flex-col gap-2.5">
          <legend className="mb-2 text-[15px] font-medium">What is it?</legend>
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
          <div className="flex flex-col gap-2.5 rounded-[20px] border border-line p-3.5">
            <div className="flex items-start gap-3">
              <MapPin className="mt-1 h-5 w-5 shrink-0 text-brand-dark" aria-hidden="true" />
              <span className="flex flex-1 flex-col gap-1">
                <input
                  aria-label="Street or landmark"
                  placeholder="Street or landmark, for example the bin by the fish market"
                  value={where}
                  onChange={(e) => setWhere(e.target.value)}
                  className="rounded-lg border border-line px-2 py-1.5 text-sm font-medium focus:border-brand focus:outline-none"
                />
                <span className="text-xs text-muted" role="status">
                  {loc.state === 'finding'
                    ? 'Finding your location…'
                    : loc.state === 'found' && loc.lat != null && loc.lng != null
                      ? `From your phone\u2019s location · ${loc.lat.toFixed(4)}, ${loc.lng.toFixed(4)}`
                      : 'Location is off, so pick the area and type the street.'}
                </span>
              </span>
            </div>
            <Dropdown
              label="Area"
              value={zoneId}
              options={PILOT_ZONES.map((z) => ({ value: z, label: zoneName(z) }))}
              onChange={setZoneId}
            />
            {loc.state === 'found' && (loc.km ?? 0) > 6 ? (
              <Note>You seem to be outside the pilot areas, so the nearest one is picked. Change it if needed.</Note>
            ) : null}
          </div>
        </div>
        <label className="flex flex-col gap-1.5 text-[15px] font-medium">
          <span>
            Anything else? <span className="text-xs font-normal text-muted">Optional</span>
          </span>
          <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className={textareaClass} />
        </label>
        <Callout tone="ai">
          Goes to {cat.goesTo}.{photo ? (blurred ? ' Only the blurred photo is sent.' : ' The photo is sent as it is unless you blur it.') : ''}
        </Callout>
        {error ? <Callout tone="watch">{error}</Callout> : null}
        <Button className="h-14 text-base" onClick={() => void send()} disabled={sending || blurring}>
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
        <span className="text-sm text-muted">{sent?.place || where || zoneName(zoneId)}</span>
        <span className="text-xs text-muted">{queued ? 'Waiting to send' : `Reference ${sent?.id ?? ''}`} · today</span>
      </div>
      {queued ? (
        <Callout tone="watch">No connection right now. Your report is saved on this phone and sends the next time you open My reports with a connection.</Callout>
      ) : (
        <Callout tone="good">{cat.goesTo} can see your report{sent?.hasPhoto ? ' and photo' : ''} now.</Callout>
      )}
      {trackTo ? <ButtonLink to={sent && !queued ? `${trackTo}/${encodeURIComponent(sent.id)}` : trackTo} className="h-14 text-base">Follow my report</ButtonLink> : null}
      <Link to={homeTo} className="text-center text-sm font-medium text-brand-dark hover:text-brand-dark">
        Back to home
      </Link>
    </CitizenPage>
  );
}
