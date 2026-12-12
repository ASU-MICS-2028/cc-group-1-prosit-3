import React, { useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { Bar, Button, CitizenPage, Note, textareaClass } from '@smartcity/design';

const STEPS: Array<{ title: string; sub?: string; state: 'done' | 'now' | 'next' }> = [
  { title: 'You sent it', sub: 'Today, 7:42 am · with 1 photo', state: 'done' },
  { title: 'Sorted and sent to AMA Waste', sub: '7:43 am · the AI read the photo as a drain', state: 'done' },
  { title: 'Crew booked', sub: '9:10 am · moved up because rain is due Friday', state: 'now' },
  { title: 'Crew on site', state: 'next' },
  { title: 'Fixed, you confirm', state: 'next' },
];

export function Tracking(): React.ReactElement {
  const fileRef = useRef<HTMLInputElement>(null);
  const [photos, setPhotos] = useState(1);
  const [writing, setWriting] = useState(false);
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState<string[]>([]);
  const steps = STEPS.map((st, i) => (i === 0 ? { ...st, sub: `Today, 7:42 am · with ${photos} photo${photos === 1 ? '' : 's'}` } : st));
  return (
    <CitizenPage title="Report 2481" back={{ to: '/citizen/reports', label: 'Back to my reports' }}>
      <section className="relative overflow-hidden rounded-card bg-hero p-5 text-white">
        <span aria-hidden="true" className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-[rgba(0,102,255,0.3)]" />
        <p className="relative text-[13px] text-hero-muted">Blocked drain · Boundary Road, East Legon</p>
        <p className="relative mt-2 text-[22px] font-semibold">Crew booked for tomorrow</p>
        <p className="relative mt-1 text-[13px] text-hero-text">AMA Waste, drain team 3 · between 8 and 11 am</p>
        <div className="relative mt-4">
          <Bar pct={60} color="#3D85FF" label="Step 3 of 5" />
        </div>
        <p className="relative mt-2 text-xs text-hero-muted">Step 3 of 5</p>
      </section>
      <h2 className="text-[15px] font-medium">What has happened</h2>
      <ol className="flex flex-col">
        {steps.map((s, i) => (
          <li key={s.title} className="flex gap-3.5">
            <span className="flex flex-col items-center">
              <span className={`flex h-6 w-6 items-center justify-center rounded-full ${s.state === 'done' ? 'bg-good' : s.state === 'now' ? 'bg-brand' : 'border-2 border-line bg-raised'}`}>
                {s.state === 'done' ? <Check className="h-3 w-3 text-white" strokeWidth={3} aria-hidden="true" /> : s.state === 'now' ? <span className="h-2 w-2 rounded-full bg-white" /> : null}
              </span>
              {i < STEPS.length - 1 ? <span className={`mt-1 min-h-[22px] w-0.5 flex-1 ${s.state === 'done' ? 'bg-good' : 'bg-line'}`} /> : null}
            </span>
            <span className="pb-3.5">
              <span className={`block text-[15px] font-medium ${s.state === 'next' ? 'text-muted' : ''}`}>{s.title}</span>
              {s.sub ? <span className="text-xs text-muted">{s.sub}</span> : null}
            </span>
          </li>
        ))}
      </ol>
      {sent.length ? (
        <ul className="flex flex-col gap-2" aria-label="Your messages">
          {sent.map((m, i) => (
            <li key={i} className="rounded-[18px] bg-brand-tint p-3.5 text-[14px] text-brand-dark">
              <span className="block text-xs">You · sent to AMA Waste</span>
              {m}
            </li>
          ))}
        </ul>
      ) : null}
      {writing ? (
        <form
          className="flex flex-col gap-2.5"
          onSubmit={(e) => {
            e.preventDefault();
            if (!message.trim()) return;
            setSent((list) => [...list, message.trim()]);
            setMessage('');
            setWriting(false);
          }}
        >
          <label className="flex flex-col gap-2 text-sm font-medium">
            Message to AMA Waste
            <textarea rows={3} className={textareaClass} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="For example: the water is rising, please come today." />
          </label>
          <div className="flex gap-2.5">
            <Button type="submit" className="h-12 flex-1" disabled={!message.trim()}>Send</Button>
            <Button variant="secondary" className="h-12 flex-1" onClick={() => setWriting(false)}>Cancel</Button>
          </div>
        </form>
      ) : (
        <div className="flex gap-2.5">
          <input ref={fileRef} type="file" accept="image/*" capture="environment" className="sr-only" aria-label="Take or choose a photo" onChange={(e) => { if (e.target.files?.length) setPhotos((n) => n + 1); e.target.value = ''; }} />
          <Button variant="secondary" className="h-12 flex-1" onClick={() => fileRef.current?.click()}>Add a photo</Button>
          <Button variant="secondary" className="h-12 flex-1" onClick={() => setWriting(true)}>Message AMA</Button>
        </div>
      )}
      <Note>We send you an SMS at each step. Sample report.</Note>
    </CitizenPage>
  );
}
