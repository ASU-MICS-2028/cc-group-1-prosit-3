import React from 'react';
import { Link } from 'react-router-dom';
import { APP_LANGUAGES, CitizenPage, Dropdown, Note, Row, Segmented, languageLabel, setResidentTheme, useArea, useLang, useReports, useResidentTheme, zoneName, type LangCode, type ResidentTheme } from '@smartcity/design';

function Toggle({ label, on }: { label: string; on?: boolean }): React.ReactElement {
  return (
    <label className="flex items-center justify-between py-3 text-[15px] font-medium">
      {label}
      <input type="checkbox" defaultChecked={on} className="h-6 w-6 shrink-0 accent-brand" />
    </label>
  );
}

/** The area name of the text alerts this phone signed up for, if any (saved by the Text alerts page). */
const smsAreaName = (): string | null => {
  try {
    const raw = window.localStorage.getItem('smartcity.smsAlerts');
    return raw ? zoneName((JSON.parse(raw) as { area: string }).area) : null;
  } catch {
    return null;
  }
};

export function Me(): React.ReactElement {
  const { theme } = useResidentTheme();
  const { t, lang, language, setLang } = useLang();
  const smsArea = smsAreaName();
  const area = useArea();
  const reports = useReports().list.length;
  const themes: ReadonlyArray<{ value: ResidentTheme; label: string }> = [
    { value: 'system', label: t('Phone') },
    { value: 'light', label: t('Light') },
    { value: 'dark', label: t('Dark') },
  ];
  return (
    <CitizenPage title={t('Me')} back={{ to: '/citizen', label: t('Back to home') }}>
      <section className="flex items-center gap-3.5">
        <span aria-hidden="true" className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-tint text-lg font-semibold text-brand-dark">AB</span>
        <span className="flex flex-1 flex-col">
          <span className="text-lg font-semibold">Ama Boateng</span>
          <span className="text-[13px] text-muted">{zoneName(area)} · +233 24 ••• 5512</span>
        </span>
        <Link to="/citizen/sign-in" className="text-sm font-medium text-brand-dark">{t('Edit')}</Link>
      </section>
      <div className="flex flex-col gap-4">
        <Row title={t('My reports')} sub={t('{n} sent', { n: reports })} to="/citizen/reports" />
        <Row title={t('My votes and comments')} sub="4" to="/community" />
        <Row title={t('Bills and payments')} sub={t('{n} due', { n: 1 })} to="/borlapass/pay" />
      </div>
      <div className="divide-y divide-line rounded-[20px] border border-line px-4">
        <div className="flex items-center justify-between gap-3 py-3 text-[15px] font-medium">
          {t('Language')}
          <Dropdown<LangCode>
            label={t('Language')}
            size="sm"
            align="right"
            className="w-44"
            menuWidth="w-60"
            value={lang}
            onChange={setLang}
            options={APP_LANGUAGES.filter((l) => l.ready).map((l) => ({ value: l.code, label: languageLabel(l), hint: l.draft ? 'Draft translation' : undefined }))}
          />
        </div>
        <div className="flex items-center justify-between gap-3 py-3 text-[15px] font-medium">{t('Dark mode')} <Segmented label={t('Dark mode')} options={themes} value={theme} onChange={setResidentTheme} /></div>
        <Link to="/citizen/sms" className="flex items-center justify-between py-3 text-[15px] font-medium">
          {t('Text alerts')} <span className="text-sm font-normal text-muted">{smsArea ? `${t('On')} · ${smsArea}` : t('Off')} <span aria-hidden="true">›</span></span>
        </Link>
        <Toggle label={t('Larger text')} />
      </div>
      {language.draft ? <Note>{t('This language is a first draft. Tell us if a word is wrong.')}</Note> : null}
      <div className="divide-y divide-line rounded-[20px] border border-line px-4">
        <Link to="/community/how-ai-works" className="flex items-center justify-between py-3 text-[15px] font-medium">{t('How the AI uses my data')} <span aria-hidden="true">›</span></Link>
        <Toggle label={t('Share my reports as open data')} on />
        <Link to="/opendata/privacy" className="flex items-center justify-between py-3 text-[15px] font-medium">{t('Download my data')} <span aria-hidden="true">›</span></Link>
      </div>
      <Link to="/citizen/welcome" className="text-center text-sm font-medium text-act">{t('Sign out')}</Link>
      <Link to="/citizen/no-smartphone" className="text-center text-sm text-muted">{t('Help someone without a smartphone')}</Link>
    </CitizenPage>
  );
}
