import React, { useState } from 'react';
import { ApiError, Button, Callout, CitizenPage, Dropdown, Field, Note, getArea, inputClass, postJson, SAMPLE_SMS_STATUS, useApi, useLang, type SmsStatus, type SmsSubscription } from '@smartcity/design';

const SAVED = 'smartcity.smsAlerts';

interface Saved {
  phone: string;
  area: string;
  language: string;
}

const readSaved = (): Saved | null => {
  try {
    const raw = window.localStorage.getItem(SAVED);
    return raw ? (JSON.parse(raw) as Saved) : null;
  } catch {
    return null;
  }
};

/** Alert texts for flood, water, power, bins and air, sent from the city's own phone in the resident's language. */
export function SmsAlerts(): React.ReactElement {
  const status = useApi<SmsStatus>('/api/v1/sms/status', SAMPLE_SMS_STATUS);
  const { t, lang: appLang } = useLang();
  const saved = readSaved();
  const [phone, setPhone] = useState(saved?.phone ?? '');
  const [area, setArea] = useState(saved?.area ?? getArea());
  const [language, setLanguage] = useState(saved?.language ?? appLang);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(saved ? t('Texts are on for {area}.', { area: status.data.areas.find((a) => a.id === saved.area)?.name ?? saved.area }) : null);
  const [error, setError] = useState<string | null>(null);

  const languages = status.data.languages.filter((l) => l.ready);
  const chosen = languages.find((l) => l.code === language);

  const save = async (): Promise<void> => {
    setBusy(true);
    setError(null);
    try {
      const result = await postJson<SmsSubscription>('/api/v1/sms/subscribe', { phone, area, language });
      window.localStorage.setItem(SAVED, JSON.stringify({ phone, area, language }));
      setDone(
        result.welcomeSent && result.live
          ? `${t('Texts are on for {area}.', { area: result.areaName })} ${t('A welcome text is on its way to {phone}.', { phone: result.phone })}`
          : t('Texts are on for {area}.', { area: result.areaName }),
      );
    } catch (problem) {
      setError(problem instanceof ApiError ? problem.message : t('Could not reach the city. Try again in a moment.'));
    } finally {
      setBusy(false);
    }
  };

  const stop = async (): Promise<void> => {
    setBusy(true);
    setError(null);
    try {
      await postJson('/api/v1/sms/unsubscribe', { phone });
    } catch (problem) {
      if (!(problem instanceof ApiError && problem.status === 404)) {
        setError(problem instanceof ApiError ? problem.message : t('Could not reach the city. Try again in a moment.'));
        setBusy(false);
        return;
      }
    }
    window.localStorage.removeItem(SAVED);
    setDone(null);
    setBusy(false);
  };

  return (
    <CitizenPage title={t('Text alerts')} back={{ to: '/citizen/me', label: t('Back to Me') }}>
      <p className="text-[15px] text-muted">{t('Get a text when flooding, a water or power cut, rubbish pickup or bad air is coming to your area. Works on any phone, no data needed.')}</p>
      <Field label={t('Phone number')}>
        <input className={inputClass} type="tel" inputMode="tel" autoComplete="tel" placeholder="024 123 4567" value={phone} onChange={(e) => setPhone(e.target.value)} />
      </Field>
      <Field label={t('Area')}>
        <Dropdown label={t('Area')} value={area} onChange={setArea} options={status.data.areas.map((a) => ({ value: a.id, label: a.name }))} />
      </Field>
      <Field label={t('Language of the texts')}>
        <Dropdown
          label={t('Language of the texts')}
          value={language}
          onChange={setLanguage}
          options={languages.map((l) => ({ value: l.code, label: l.englishName.startsWith(l.name) ? l.englishName : `${l.name} · ${l.englishName}`, hint: l.draft ? t('Wording still being checked by a native speaker') : undefined }))}
        />
      </Field>
      {chosen?.draft ? <Note>{t('This language is a first draft. Tell us if a word is wrong.')}</Note> : null}
      {error ? <Callout tone="act">{error}</Callout> : null}
      {done ? <Callout tone="good">{done}</Callout> : null}
      <Button disabled={busy || phone.trim().length < 9} onClick={() => void save()}>{done ? t('Save changes') : t('Turn on texts')}</Button>
      {done ? (
        <Button variant="secondary" disabled={busy} onClick={() => void stop()}>{t('Stop texts')}</Button>
      ) : null}
      {!status.data.live && status.source === 'live' ? (
        <Note>{t("The city's text phone isn't connected yet, so no texts go out for now. Your sign-up is kept.")}</Note>
      ) : null}
    </CitizenPage>
  );
}
