import React, { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { useParams } from 'react-router-dom';
import { Bar, CitizenPage, Note, ReportPhoto, getJson, zoneName, type CitizenReport, type ReportStatus } from '@smartcity/design';

const ORDER: ReportStatus[] = ['new', 'assigned', 'resolved'];

const when = (iso: string): string => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** One report, read from the city API, with the steps it has passed. */
export function Tracking(): React.ReactElement {
  const { id = '' } = useParams();
  const [report, setReport] = useState<CitizenReport | null>(null);
  const [state, setState] = useState<'loading' | 'found' | 'missing'>('loading');

  useEffect(() => {
    let live = true;
    const load = (): void => {
      getJson<CitizenReport>(`/api/v1/reports/${encodeURIComponent(id)}`)
        .then((r) => {
          if (!live) return;
          setReport(r);
          setState('found');
        })
        .catch(() => live && setState((s) => (s === 'found' ? s : 'missing')));
    };
    load();
    const timer = window.setInterval(load, 30_000);
    return () => {
      live = false;
      window.clearInterval(timer);
    };
  }, [id]);

  if (!report) {
    return (
      <CitizenPage title="Report" back={{ to: '/citizen/reports', label: 'Back to my reports' }}>
        <Note>{state === 'loading' ? 'Loading the report…' : 'This report could not be found from this phone. It may have been sent from another device.'}</Note>
      </CitizenPage>
    );
  }

  const at = ORDER.indexOf(report.status);
  const steps = [
    { title: 'You sent it', sub: `${when(report.sentAt)}${report.hasPhoto ? ' · with a photo' : ''}` },
    { title: `Sent to ${report.goesTo}`, sub: 'Shows on their dashboard at once' },
    { title: 'Crew assigned', sub: at >= 1 ? `Updated ${when(report.updatedAt ?? report.sentAt)}` : undefined },
    { title: 'Fixed', sub: at >= 2 ? `Updated ${when(report.updatedAt ?? report.sentAt)}` : undefined },
  ].map((s, i) => ({ ...s, state: i <= at + 1 ? 'done' : i === at + 2 ? 'now' : 'next' }) as const);
  const done = steps.filter((s) => s.state === 'done').length;
  const headline = report.status === 'resolved' ? 'Marked fixed' : report.status === 'assigned' ? 'A crew is assigned' : `Waiting for ${report.goesTo}`;

  return (
    <CitizenPage title={`Report ${report.id}`} back={{ to: '/citizen/reports', label: 'Back to my reports' }}>
      <section className="relative overflow-hidden rounded-card bg-hero p-5 text-white">
        <span aria-hidden="true" className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-[rgba(0,102,255,0.3)]" />
        <p className="relative text-[13px] text-hero-muted">{report.label} · {report.place || zoneName(report.zoneId)}</p>
        <p className="relative mt-2 text-[22px] font-semibold">{headline}</p>
        <div className="relative mt-4">
          <Bar pct={(done / steps.length) * 100} color="#3D85FF" label={`Step ${done} of ${steps.length}`} />
        </div>
        <p className="relative mt-2 text-xs text-hero-muted">Step {done} of {steps.length}</p>
      </section>
      {report.hasPhoto ? (
        <div className="flex items-center gap-3">
          <ReportPhoto report={report} className="h-16 w-16" />
          <span className="text-sm text-muted">The photo you sent. Tap to open it.</span>
        </div>
      ) : null}
      <h2 className="text-[15px] font-medium">What has happened</h2>
      <ol className="flex flex-col">
        {steps.map((s, i) => (
          <li key={s.title} className="flex gap-3.5">
            <span className="flex flex-col items-center">
              <span className={`flex h-6 w-6 items-center justify-center rounded-full ${s.state === 'done' ? 'bg-good' : s.state === 'now' ? 'bg-brand' : 'border-2 border-line bg-raised'}`}>
                {s.state === 'done' ? <Check className="h-3 w-3 text-white" strokeWidth={3} aria-hidden="true" /> : s.state === 'now' ? <span className="h-2 w-2 rounded-full bg-white" /> : null}
              </span>
              {i < steps.length - 1 ? <span className={`mt-1 min-h-[22px] w-0.5 flex-1 ${s.state === 'done' ? 'bg-good' : 'bg-line'}`} /> : null}
            </span>
            <span className="pb-3.5">
              <span className={`block text-[15px] font-medium ${s.state === 'next' ? 'text-muted' : ''}`}>{s.title}</span>
              {s.sub ? <span className="text-xs text-muted">{s.sub}</span> : null}
            </span>
          </li>
        ))}
      </ol>
      {report.notes ? <Note>Your note: {report.notes}</Note> : null}
      <Note>This page checks for changes every 30 seconds.</Note>
    </CitizenPage>
  );
}
