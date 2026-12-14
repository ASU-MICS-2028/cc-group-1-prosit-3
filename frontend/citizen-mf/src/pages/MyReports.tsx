import React from 'react';
import { Plus, Send } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CitizenPage, Note, REPORT_STATUS, Row, useReports, zoneName } from '@smartcity/design';

const STATUS_CLASS = { new: 'text-watch', assigned: 'text-brand-dark', resolved: 'text-good' } as const;

export function MyReports(): React.ReactElement {
  const { list: mine, source } = useReports();
  const open = mine.filter((r) => r.status !== 'resolved').length;
  return (
    <CitizenPage
      title="My reports"
      back={{ to: '/citizen/me', label: 'Back' }}
      action={
        <Link to="/citizen/report" aria-label="New report" className="flex h-11 w-11 items-center justify-center rounded-full bg-brand text-white hover:bg-brand-dark">
          <Plus className="h-5 w-5" />
        </Link>
      }
    >
      <section className="grid grid-cols-3 gap-2.5 text-center">
        {[
          [String(mine.length), 'Sent'],
          [String(open), 'Open'],
          [String(mine.length - open), 'Fixed'],
        ].map(([n, l]) => (
          <span key={l} className="flex flex-col rounded-[18px] bg-raised px-1.5 py-3">
            <span className="text-xl font-semibold">{n}</span>
            <span className="text-xs text-muted">{l}</span>
          </span>
        ))}
      </section>
      {mine.length ? (
        <>
          <h2 className="mt-1 text-[15px] font-medium">Sent from this phone</h2>
          {mine.map((r) => (
            <Row
              key={r.id}
              icon={Send}
              title={r.label}
              sub={`${r.place || zoneName(r.zoneId)} · to ${r.goesTo} · ${new Date(r.sentAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`}
              right={r.pending ? 'Not sent yet' : REPORT_STATUS[r.status].label}
              rightClass={r.pending ? 'text-muted' : STATUS_CLASS[r.status]}
              to={r.pending ? undefined : `/citizen/reports/${encodeURIComponent(r.id)}`}
            />
          ))}
        </>
      ) : source === 'loading' ? (
        <Note>Loading your reports…</Note>
      ) : (
        <Note>You have not sent a report from this phone yet. Tap the plus to send one.</Note>
      )}
      {source === 'offline' ? <Note>The city service is not answering, so only reports still waiting on this phone show.</Note> : null}
    </CitizenPage>
  );
}
