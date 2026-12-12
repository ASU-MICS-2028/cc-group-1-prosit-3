import React from 'react';
import { Plus, Droplet, Lightbulb, Send, Trash2, Waves } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CitizenPage, REPORT_STATUS, Row, useReports } from '@smartcity/design';

const STATUS_CLASS = { new: 'text-watch', assigned: 'text-brand-dark', resolved: 'text-good' } as const;

export function MyReports(): React.ReactElement {
  const mine = useReports();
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
          [String(7 + mine.length), 'Sent'],
          [String(5 + mine.filter((r) => r.status === 'resolved').length), 'Fixed'],
          ['2 days', 'Usual wait'],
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
              sub={`#${r.id} · to ${r.goesTo} · ${new Date(r.sentAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`}
              right={REPORT_STATUS[r.status].label}
              rightClass={STATUS_CLASS[r.status]}
            />
          ))}
        </>
      ) : null}
      <h2 className="mt-1 text-[15px] font-medium">This week</h2>
      <Row icon={Waves} title="Blocked drain" sub="Boundary Road · today" right="Crew booked" rightClass="text-brand-dark" to="/citizen/reports/2481" />
      <Row icon={Lightbulb} title="Street light out" sub="Lagos Avenue · Tuesday" right="Waiting" rightClass="text-watch" />
      <h2 className="mt-1 text-[15px] font-medium">Earlier</h2>
      <Row icon={Waves} title="Blocked drain" sub="Mensah Wood Street · 1 Dec" right="Fixed" rightClass="text-good" />
      <Row icon={Trash2} title="Rubbish dumped" sub="American House · 24 Nov" right="Fixed" rightClass="text-good" />
      <Row icon={Droplet} title="Burst pipe" sub="Boundary Road · 18 Nov" right="Fixed" rightClass="text-good" />
      <Row icon={Trash2} title="Bin not emptied" sub="Lagos Avenue · 9 Nov" right="Closed, duplicate" rightClass="text-muted" />
    </CitizenPage>
  );
}
