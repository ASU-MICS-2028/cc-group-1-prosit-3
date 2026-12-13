import React, { useRef, useState } from 'react';
import { Button, Chip, CitizenPage, Segmented, textareaClass } from '@smartcity/design';

type Sort = 'agreed' | 'new' | 'ama';
const COMMENTS = [
  { id: 1, who: 'Abena', initials: 'AK', area: 'Kaneshie', ago: '2 h', mins: 120, text: 'I wait 6 minutes at Circle with my trotro every morning. Yes, but please keep the time for people crossing on foot.', agree: 412, ama: false },
  { id: 2, who: 'AMA Traffic office', initials: 'AMA', area: 'Reply', ago: '1 h', mins: 60, text: "Pedestrian crossing time is a 'never' rule. The AI cannot shorten it, even with ±15 s.", agree: 388, ama: true },
  { id: 3, who: 'Kojo', initials: 'KO', area: 'Nima', ago: '40 min', mins: 40, text: 'Nima Road always loses when Ring Road gets more green. Can you show us the waits for our side too?', agree: 121, ama: false },
  { id: 4, who: 'Esi', initials: 'ES', area: 'Osu', ago: '12 min', mins: 12, text: 'Try it for one month and publish the results, then vote again.', agree: 64, ama: false },
];

export function Discussion(): React.ReactElement {
  const [sort, setSort] = useState<Sort>('agreed');
  const [agreed, setAgreed] = useState<Record<number, boolean>>({});
  const [mine, setMine] = useState<typeof COMMENTS>([]);
  const [draft, setDraft] = useState('');
  const box = useRef<HTMLTextAreaElement>(null);
  const post = (): void => {
    if (!draft.trim()) return;
    setMine((m) => [{ id: Date.now(), who: 'You', initials: 'ME', area: 'East Legon', ago: 'now', mins: 0, text: draft.trim(), agree: 0, ama: false }, ...m]);
    setDraft('');
    setSort('new');
  };
  const list = [...mine, ...COMMENTS].filter((c) => sort !== 'ama' || c.ama).sort((a, b) => (sort === 'new' ? a.mins - b.mins : b.agree - a.agree));
  return (
    <CitizenPage title="Discussion" back={{ to: '/community', label: 'Back to have your say' }}>
      <section className="rounded-[20px] bg-raised p-4">
        <p className="text-xs text-muted">AI rule · traffic lights</p>
        <p className="mt-1 text-[17px] font-semibold">Allow ±15 s on traffic lights at Circle</p>
        <p className="text-xs text-muted">286 comments · 3,412 votes</p>
      </section>
      <Segmented label="Sort" full value={sort} onChange={setSort} options={[{ value: 'agreed', label: 'Most agreed' }, { value: 'new', label: 'Newest' }, { value: 'ama', label: 'From AMA' }]} />
      <ul className="flex flex-col gap-3">
        {list.map((c) => (
          <li key={c.id} className={`flex gap-3 rounded-[20px] p-4 ${c.ama ? 'border border-brand bg-brand-tint' : 'border border-line'}`}>
            <span aria-hidden="true" className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${c.ama ? 'bg-brand text-white' : 'bg-raised'}`}>{c.initials}</span>
            <span className="flex flex-1 flex-col gap-1.5">
              <span className="flex flex-wrap items-center gap-2 text-[13px]"><b className="font-medium">{c.who}</b><span className="text-muted">{c.area} · {c.ago}</span>{c.ama ? <Chip tone="ai">Official</Chip> : null}</span>
              <span className="text-[14px]">{c.text}</span>
              <span className="flex gap-4 text-[13px] font-medium">
                <button type="button" aria-pressed={!!agreed[c.id]} onClick={() => setAgreed({ ...agreed, [c.id]: !agreed[c.id] })} className={`min-h-6 ${agreed[c.id] ? 'text-brand-dark' : 'text-muted hover:text-ink'}`}>
                  Agree · {c.agree + (agreed[c.id] ? 1 : 0)}
                </button>
                <button type="button" className="min-h-6 text-muted hover:text-ink" onClick={() => { setDraft(`@${c.who} `); box.current?.focus(); }}>Reply</button>
              </span>
            </span>
          </li>
        ))}
      </ul>
      <label className="flex flex-col gap-2 text-sm font-medium">
        Add a comment
        <textarea ref={box} rows={3} className={textareaClass} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Be kind. Comments are public with your first name and area." />
      </label>
      <Button variant="secondary" className="h-12" disabled={!draft.trim()} onClick={post}>Post comment</Button>
    </CitizenPage>
  );
}
