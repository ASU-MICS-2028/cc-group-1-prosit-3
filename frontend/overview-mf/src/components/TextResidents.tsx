import React, { useState } from 'react';
import { ApiError, Button, Callout, Card, Dropdown, Field, H2, Note, inputClass, postJson, SAMPLE_SMS_STATUS, useApi, type SmsAlert, type SmsStatus } from '@smartcity/design';

const KIND_LABEL: Record<string, string> = {
  flood: 'Flood warning',
  water: 'Water cut',
  power: 'Power cut',
  bin: 'Rubbish pickup',
  air: 'Bad air',
};

const NEEDS_TIME = new Set(['water', 'power', 'bin']);

/** Staff send one alert to every resident signed up in an area; each gets it in their own language. */
export function TextResidents({ zone }: { zone?: string | null } = {}): React.ReactElement {
  const status = useApi<SmsStatus>('/api/v1/sms/status', SAMPLE_SMS_STATUS);
  const recent = useApi<SmsAlert[]>('/api/v1/sms/alerts?limit=5', []);
  const [kind, setKind] = useState('flood');
  const [area, setArea] = useState(zone ?? 'EAST_LEGON');
  const [time, setTime] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<SmsAlert | null>(null);
  const [error, setError] = useState<string | null>(null);

  const send = async (): Promise<void> => {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      setResult(await postJson<SmsAlert>('/api/v1/sms/alerts', { kind, area, time }));
      recent.reload();
      status.reload();
    } catch (problem) {
      setError(problem instanceof ApiError ? problem.message : 'Could not reach the API.');
    } finally {
      setBusy(false);
    }
  };

  const needsTime = NEEDS_TIME.has(kind);
  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between gap-3">
        <H2>Text residents</H2>
        <span className="text-xs text-muted">{status.data.subscribers} signed up</span>
      </div>
      <Field label="Alert">
        <Dropdown label="Alert" value={kind} onChange={setKind} options={status.data.kinds.map((k) => ({ value: k, label: KIND_LABEL[k] ?? k }))} />
      </Field>
      <Field label="Area">
        <Dropdown label="Area" value={area} onChange={setArea} options={[{ value: 'ALL', label: 'Every area' }, ...status.data.areas.map((a) => ({ value: a.id, label: a.name }))]} />
      </Field>
      {needsTime ? (
        <Field label="When" hint="As residents should read it, for example 18:00 to 20:00 or tomorrow 7:00">
          <input className={inputClass} value={time} maxLength={40} onChange={(e) => setTime(e.target.value)} placeholder="18:00 to 20:00" />
        </Field>
      ) : null}
      {error ? <Callout tone="act">{error}</Callout> : null}
      {result ? (
        <Callout tone={result.failed ? 'watch' : 'good'}>
          {result.live ? `Sent to ${result.delivered} of ${result.recipients}.` : `${result.recipients} would get it. The text phone isn't connected yet, so nothing went out.`}
          <span className="mt-1 block text-muted">{result.previewEnglish}</span>
        </Callout>
      ) : null}
      <Button disabled={busy || (needsTime && time.trim() === '')} onClick={() => void send()}>
        Send text
      </Button>
      {recent.data.length > 0 ? (
        <ul className="flex flex-col gap-2 border-t border-line pt-3 text-[13px]">
          {recent.data.map((a) => (
            <li key={a.alertId} className="flex justify-between gap-3">
              <span>{KIND_LABEL[a.kind] ?? a.kind} · {a.areaName}</span>
              <span className="text-muted">{a.live ? `${a.delivered}/${a.recipients} sent` : 'not sent'}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <Note>Each resident gets it in the language they chose. Sent through the city's SMS gateway.</Note>
    </Card>
  );
}
