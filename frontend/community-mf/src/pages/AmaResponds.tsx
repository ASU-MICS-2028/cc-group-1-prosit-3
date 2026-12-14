import React, { useState } from 'react';
import { Button, Callout, Card, Chip, Fig, Figs, H2, Page, Segmented, Table, textareaClass } from '@smartcity/design';

const NEEDS = [
  { id: 'circle', title: 'Allow ±15 s on traffic lights at Circle', type: 'AI rule', support: '3,412 votes', waiting: '6 days', owner: 'Traffic office' },
  { id: 'nima', title: 'Why does Nima get bins collected less often?', type: 'Question', support: '412 agree', waiting: '4 days', owner: 'Waste office' },
  { id: 'lights', title: 'Street lights on Mensah Wood Street', type: 'Idea', support: '188 votes', waiting: '3 days', owner: 'Works office' },
  { id: 'sms', title: 'Turn off flood SMS at night unless severe', type: 'AI rule', support: '96 votes', waiting: '1 day', owner: 'NADMO liaison' },
];

const DRAFT = "Bins in Nima were collected every 3.4 days in November, against 2.9 days on average. Two of Nima's bins send no sensor readings, so the AI thought they were emptier than they are. We are fixing the sensors this week and have added Nima to Saturday routes until then.";

export function AmaResponds(): React.ReactElement {
  const [tab, setTab] = useState<'needs' | 'answered'>('needs');
  const [selected, setSelected] = useState('nima');
  const [published, setPublished] = useState(false);
  const [askedOwner, setAskedOwner] = useState<Record<string, boolean>>({});
  const item = NEEDS.find((n) => n.id === selected) ?? NEEDS[1];
  return (
    <Page title="Residents' input" sub="What residents asked and proposed, and what the AMA must answer. Every reply is public." actions={<Segmented label="Show" value={tab} onChange={setTab} options={[{ value: 'needs', label: 'Needs a reply' }, { value: 'answered', label: 'Answered' }]} />}>
      <Figs>
        <Fig label="Waiting for a reply" value="14" sub="Oldest 6 days" tone="watch" />
        <Fig label="Replied within 7 days" value="91%" sub="Target 95%" tone="watch" />
        <Fig label="Votes this month" value="8,920" sub="From 31 neighbourhoods" />
        <Fig label="AI rules changed by residents" value="3" sub="This year" tone="good" />
      </Figs>
      {tab === 'needs' ? (
        <>
          <Card>
            <H2>Needs a reply</H2>
            <Table head={['From residents', 'Type', 'Support', 'Waiting', 'Owner']} widths={[40, 12, 16, 12, 20]} caption="Resident input waiting for an AMA reply">
              {NEEDS.map((n) => (
                <tr key={n.id} className={n.id === selected ? 'bg-brand-tint' : undefined}>
                  <td><button type="button" onClick={() => { setSelected(n.id); setPublished(false); }} className="text-left font-medium text-brand-dark hover:underline">{n.title}</button></td>
                  <td><Chip tone={n.type === 'AI rule' ? 'ai' : 'neutral'}>{n.type}</Chip></td>
                  <td>{n.support}</td>
                  <td>{n.waiting}</td>
                  <td>{n.owner}</td>
                </tr>
              ))}
            </Table>
          </Card>
          <Card className="flex flex-col gap-3">
            <H2>Reply to: {item.title}</H2>
            <p className="text-[13px] text-muted">{item.id === 'nima' ? "The AI's draft, based on the bin route logs. Edit before sending." : 'Write a reply. The AI drafts replies when the logs can answer the question.'}</p>
            <textarea key={item.id} rows={5} className={textareaClass} defaultValue={item.id === 'nima' ? DRAFT : ''} aria-label="Reply text" />
            {published ? <Callout tone="good">Published. Everyone who agreed gets an SMS with the reply.</Callout> : null}
            {askedOwner[item.id] ? <Callout tone="ai">Sent to the {item.owner}. Their answer comes back here to edit before you publish.</Callout> : null}
            <div className="flex flex-wrap gap-2.5">
              <Button onClick={() => setPublished(true)}>Publish reply</Button>
              <Button variant="secondary" disabled={!!askedOwner[item.id]} onClick={() => setAskedOwner((a) => ({ ...a, [item.id]: true }))}>{askedOwner[item.id] ? `Asked the ${item.owner}` : `Ask the ${item.owner}`}</Button>
            </div>
          </Card>
        </>
      ) : (
        <Card>
          <H2>Answered</H2>
          <Table head={['From residents', 'Reply', 'Answered']} caption="Answered resident input">
            <tr><td className="font-medium">Pedestrians need 20 seconds to cross</td><td>Agreed. AI limit changed at 8 junctions.</td><td>22 Nov</td></tr>
            <tr><td className="font-medium">Bins near schools first</td><td>Agreed. Added as a tie-break rule.</td><td>8 Nov</td></tr>
            <tr><td className="font-medium">6 storeys in Adabraka</td><td>Not adopted after 41% yes.</td><td>30 Oct</td></tr>
          </Table>
        </Card>
      )}
    </Page>
  );
}
