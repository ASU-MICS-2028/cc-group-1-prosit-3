import React from 'react';
import { Link } from 'react-router-dom';
import { CitizenPage, Row, Segmented, setResidentTheme, useArea, useReports, useResidentTheme, zoneName, type ResidentTheme } from '@smartcity/design';

const THEMES: ReadonlyArray<{ value: ResidentTheme; label: string }> = [
  { value: 'system', label: 'Phone' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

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
  const smsArea = smsAreaName();
  const area = useArea();
  const reports = useReports().list.length;
  return (
    <CitizenPage title="Me" back={{ to: '/citizen', label: 'Back to home' }}>
      <section className="flex items-center gap-3.5">
        <span aria-hidden="true" className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-tint text-lg font-semibold text-brand-dark">AB</span>
        <span className="flex flex-1 flex-col">
          <span className="text-lg font-semibold">Ama Boateng</span>
          <span className="text-[13px] text-muted">{zoneName(area)} · +233 24 ••• 5512</span>
        </span>
        <Link to="/citizen/sign-in" className="text-sm font-medium text-brand-dark">Edit</Link>
      </section>
      <div className="flex flex-col gap-4">
        <Row title="My reports" sub={`${reports} sent`} to="/citizen/reports" />
        <Row title="My votes and comments" sub="4" to="/community" />
        <Row title="Bills and payments" sub="1 due" to="/borlapass/pay" />
      </div>
      <div className="divide-y divide-line rounded-[20px] border border-line px-4">
        <div className="flex items-center justify-between py-3 text-[15px] font-medium">Language <span className="text-sm font-normal text-muted">English</span></div>
        <div className="flex items-center justify-between gap-3 py-3 text-[15px] font-medium">Dark mode <Segmented label="Dark mode" options={THEMES} value={theme} onChange={setResidentTheme} /></div>
        <Link to="/citizen/sms" className="flex items-center justify-between py-3 text-[15px] font-medium">
          Text alerts <span className="text-sm font-normal text-muted">{smsArea ? `On · ${smsArea}` : 'Off'} <span aria-hidden="true">›</span></span>
        </Link>
        <Toggle label="Larger text" />
      </div>
      <div className="divide-y divide-line rounded-[20px] border border-line px-4">
        <Link to="/community/how-ai-works" className="flex items-center justify-between py-3 text-[15px] font-medium">How the AI uses my data <span aria-hidden="true">›</span></Link>
        <Toggle label="Share my reports as open data" on />
        <Link to="/opendata/privacy" className="flex items-center justify-between py-3 text-[15px] font-medium">Download my data <span aria-hidden="true">›</span></Link>
      </div>
      <Link to="/citizen/welcome" className="text-center text-sm font-medium text-act">Sign out</Link>
      <Link to="/citizen/no-smartphone" className="text-center text-sm text-muted">Help someone without a smartphone</Link>
    </CitizenPage>
  );
}
