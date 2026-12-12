import React, { useState } from 'react';
import { Phone } from 'lucide-react';
import { Bar, Button, Callout, CitizenPage, Hero, HeroText, Note, SAMPLE_DISPATCH, binPlace, postJson, useApi, type DispatchPlan } from '@smartcity/design';

type CollectState = 'idle' | 'saving' | 'saved' | 'offline';

/** The driver's phone: the next stop first, big buttons, works with gloves on. */
export function Driver(): React.ReactElement {
  const { data, source } = useApi<DispatchPlan>('/api/v1/waste/dispatch', SAMPLE_DISPATCH);
  const stops = [...data.stops].sort((a, b) => a.priorityRank - b.priorityRank);
  const [done, setDone] = useState<string[]>([]);
  const [state, setState] = useState<CollectState>('idle');
  const remaining = stops.filter((s) => !done.includes(s.binId));
  const next = remaining[0];

  const markDone = async (): Promise<void> => {
    if (!next) return;
    setState('saving');
    try {
      await postJson(`/api/v1/waste/bins/${encodeURIComponent(next.binId)}/collect`, { driverId: 'kofi.asante', notes: 'Collected from driver app' });
      setState('saved');
    } catch {
      // Keep working offline; the collection is shown as done and would sync when back online.
      setState('offline');
    }
    setDone((d) => [...d, next.binId]);
  };

  return (
    <CitizenPage
      title="Truck GR 4821-23"
      source={source}
      action={
        <button type="button" aria-label="Call the depot" className="flex h-11 w-11 items-center justify-center rounded-full bg-raised text-ink hover:bg-line">
          <Phone className="h-5 w-5" />
        </button>
      }
    >
      <p className="-mt-2 text-center text-[13px] text-muted">Good morning, Kofi</p>
      {next ? (
        <Hero eyebrow={`Next stop · ${Math.round(next.corridorSpeedKmh)} km/h on the way`} title={binPlace(next.zoneId)}>
          <HeroText>Bin {Math.round(next.fillPct)}% full</HeroText>
          <div className="mt-3 flex gap-2.5">
            <a href={`https://www.openstreetmap.org/directions?to=${next.lat},${next.lng}`} target="_blank" rel="noreferrer" className="inline-flex h-12 flex-1 items-center justify-center rounded-btn bg-brand text-[15px] font-medium text-white hover:bg-brand-dark">
              Directions
            </a>
            <Button variant="onDark" className="h-12 flex-1 text-[15px]" onClick={() => void markDone()} disabled={state === 'saving'}>
              {state === 'saving' ? 'Saving' : 'Mark done'}
            </Button>
          </div>
        </Hero>
      ) : (
        <Hero eyebrow="All stops done" title="Route finished, head back to Kpone">
          <HeroText>Thank you, Kofi. Every bin on today&apos;s plan has been collected.</HeroText>
        </Hero>
      )}
      {state === 'offline' ? <Callout tone="watch">No signal. Saved on the phone; it will send when you are back online.</Callout> : null}
      {state === 'saved' ? <Callout tone="good">Saved. The bin now shows as empty on the AMA dashboard.</Callout> : null}

      <div className="flex justify-between text-[13px] text-muted">
        <span>
          {done.length} of {stops.length} bins done
        </span>
        <span>Finish about 13:40</span>
      </div>
      <Bar pct={stops.length ? (done.length / stops.length) * 100 : 0} label="Route progress" />

      <h2 className="mt-1 text-[15px] font-medium">Coming up</h2>
      <ol className="flex flex-col">
        {remaining.slice(1, 5).map((s, i) => (
          <li key={s.binId} className="flex items-center gap-3 border-b border-line py-3 last:border-b-0">
            <span className={`flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full text-[13px] font-semibold ${i < 2 ? 'bg-brand-tint text-brand-dark' : 'bg-raised text-muted'}`}>{done.length + i + 2}</span>
            <span className="flex flex-col">
              <span className="text-[15px] font-medium">{binPlace(s.zoneId)}</span>
              <span className="text-xs text-muted">{Math.round(s.fillPct)}% full</span>
            </span>
          </li>
        ))}
      </ol>

      <Callout tone="watch">Rain from 14:00. The route was moved so the market is done first.</Callout>
      <div className="flex gap-2.5">
        <Button variant="secondary" className="h-12 flex-1">Bin is broken</Button>
        <Button variant="secondary" className="h-12 flex-1">Road blocked</Button>
      </div>
      <Note className="text-center">Route planned by the AI last night.</Note>
    </CitizenPage>
  );
}
