import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Callout, Card, Fig, Figs, Field, H2, Note, Page, inputClass } from '@smartcity/design';

interface Meeting {
  name: string;
  yes: number;
  no: number;
}

export function LeaderView(): React.ReactElement {
  const [endorsed, setEndorsed] = useState(false);
  const [discussing, setDiscussing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [form, setForm] = useState({ name: '', yes: '', no: '' });
  const canAdd = form.name.trim() !== '' && form.yes !== '' && form.no !== '';
  return (
    <Page title="Jamestown board" sub="Nii Armah · Chair, Jamestown residents' association · linked to the chief's palace" back={{ to: '/community', label: 'Back to have your say' }}>
      <Figs>
        <Fig label="Residents taking part" value="41%" />
        <Fig label="Waiting for your endorsement" value="2" tone="watch" />
        <Fig label="Area fund" value="GH₵ 18k" sub="Left to spend this year" />
      </Figs>
      <Card>
        <H2>Needs your endorsement</H2>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2 rounded-[20px] border border-line p-4">
            <span className="text-[15px] font-medium">Night flood SMS only when severe</span>
            <span className="text-[13px] text-muted">Residents voted 64% yes, 212 votes. Your endorsement sends it to the AMA.</span>
            {endorsed ? (
              <Callout tone="good">Endorsed and sent to the AMA. Residents will see your endorsement.</Callout>
            ) : discussing ? (
              <Callout tone="ai">
                Discussion opened with residents before you decide. <Link to="/community/discussion" className="font-medium underline">Go to the discussion</Link>
              </Callout>
            ) : (
              <div className="flex gap-2.5">
                <Button onClick={() => setEndorsed(true)}>Endorse</Button>
                <Button variant="secondary" onClick={() => setDiscussing(true)}>Discuss first</Button>
              </div>
            )}
          </div>
          <div className="flex flex-col gap-2 rounded-[20px] border border-line p-4">
            <span className="text-[15px] font-medium">Spend GH₵ 6,000 on drain grates, Bukom</span>
            <span className="text-[13px] text-muted">From the area fund. 88 votes so far, closes 18 Dec.</span>
          </div>
        </div>
      </Card>
      <Card>
        <H2>Add results from a community meeting</H2>
        <p className="text-sm text-muted">Votes taken at a durbar or meeting count the same as votes in the app.</p>
        {meetings.length ? (
          <ul className="mt-3 flex flex-col gap-2" aria-label="Meeting results added">
            {meetings.map((m, i) => (
              <li key={i} className="rounded-[18px] bg-raised p-3.5 text-sm">
                <b className="font-medium">{m.name}</b>: {m.yes} yes, {m.no} no ({Math.round((m.yes / Math.max(1, m.yes + m.no)) * 100)}% yes). Added to the vote.
              </li>
            ))}
          </ul>
        ) : null}
        {adding ? (
          <form
            className="mt-4 flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!canAdd) return;
              setMeetings((list) => [...list, { name: form.name.trim(), yes: Number(form.yes), no: Number(form.no) }]);
              setForm({ name: '', yes: '', no: '' });
              setAdding(false);
            }}
          >
            <Field label="Meeting">
              <input className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Durbar at Bukom, 14 Dec" />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Votes yes">
                <input className={inputClass} type="number" min={0} value={form.yes} onChange={(e) => setForm({ ...form, yes: e.target.value })} />
              </Field>
              <Field label="Votes no">
                <input className={inputClass} type="number" min={0} value={form.no} onChange={(e) => setForm({ ...form, no: e.target.value })} />
              </Field>
            </div>
            <div className="flex gap-2.5">
              <Button type="submit" disabled={!canAdd}>Add to the vote</Button>
              <Button variant="secondary" onClick={() => setAdding(false)}>Cancel</Button>
            </div>
          </form>
        ) : (
          <Button variant="secondary" className="mt-4" onClick={() => setAdding(true)}>Add meeting results</Button>
        )}
      </Card>
      <Note>Sample data.</Note>
    </Page>
  );
}
