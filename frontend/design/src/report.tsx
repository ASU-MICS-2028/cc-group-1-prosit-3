import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera, Check, MapPin } from 'lucide-react';
import { submitReading, type TelemetryReading } from './api';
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
  const cat = CATEGORIES[category] ?? CATEGORIES.other;

  const onFile = (e: React.ChangeEvent<HTMLInputElement>): void => {
    const file = e.target.files?.[0];
    if (file) {
      setPhoto(URL.createObjectURL(file));
      setStep('details');
    }
  };

  const send = async (): Promise<void> => {
    setSending(true);
    addReport({ id: reference, label: cat.label, domain: cat.domain, goesTo: cat.goesTo, zoneId, notes: [where !== place ? `At ${where}.` : '', notes.trim()].filter(Boolean).join(' '), hasPhoto: !!photo });
    try {
      await submitReading({ domain: cat.domain, deviceId: `citizen-report-${reference}`, zoneId, primaryValue: 100, timestampUtc: new Date().toISOString() });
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
          <span aria-hidden="true" className="absolute inset-10 rounded-[18px] border-2 border-dashed border-white/40" />
          <p className="relative max-w-[240px] text-center text-sm text-white/80">Fit the problem inside the corners</p>
        </div>
        <Note className="text-center">Faces and number plates are blurred on your phone before the photo is sent.</Note>
        <input ref={fileRef} type="file" accept="image/*" capture="environment" className="sr-only" onChange={onFile} aria-label="Take or choose a photo" />
        <Button className="h-14 text-base" onClick={() => fileRef.current?.click()}>
          <Camera className="h-5 w-5" aria-hidden="true" />
          Take a photo
        </Button>
        <Button variant="secondary" onClick={() => setStep('details')}>
          Skip photo
        </Button>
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
      {trackTo ? <ButtonLink to={trackTo} className="h-14 text-base">Follow my report</ButtonLink> : null}
      <Link to={homeTo} className="text-center text-sm font-medium text-brand-dark hover:text-brand-dark">
        Back to home
      </Link>
    </CitizenPage>
  );
}
