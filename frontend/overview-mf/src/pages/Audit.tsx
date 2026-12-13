import React from 'react';
import { Card, Chip, H2, Item, Note, Page, SAMPLE_AUDIT, Table, useApi, zoneName, type AuditEntry } from '@smartcity/design';

const RULES: Array<[string, string, string, string]> = [
  ['Traffic lights', '±10 s green, bus priority', 'Bigger changes, closing a lane', 'Turn every light red or green; stop pedestrian crossings'],
  ['Bin routes', 'Reorder stops, skip bins under 70%', 'Leave any area out for 2 days', 'Make drivers work past 18:00'],
  ['Power', 'Move load between feeders', 'Ask buildings to cut use', 'Cut power to hospitals, clinics or water pumps'],
  ['Water', 'Night pressure down to 1.5 bar', 'Shut a zone', 'Pressure below 1 bar in the day'],
  ['Flood warnings', 'Send SMS to a drain area', 'Ask NADMO to evacuate', 'Stay silent when drains are above 80%'],
];

const readableAction = (action: string): string => action.toLowerCase().replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
const when = (iso: string): string => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export function Audit(): React.ReactElement {
  const audit = useApi<AuditEntry[]>('/api/v1/audit?limit=20', SAMPLE_AUDIT);

  return (
    <Page title="Limits, rules and audit" sub="What each AI system may change alone, what needs an officer, what it may never touch, and the record of every action." source={audit.source}>
      <section className="flex flex-col gap-3">
        <H2>What the AI may do</H2>
        <Table head={['System', 'Alone, up to', 'Needs an officer', 'Never']} widths={[16, 26, 26, 32]} minWidth={760}>
          {RULES.map((r) => (
            <tr key={r[0]}>
              <td className="font-medium">{r[0]}</td>
              <td>{r[1]}</td>
              <td>{r[2]}</td>
              <td>{r[3]}</td>
            </tr>
          ))}
        </Table>
      </section>

      <div className="grid items-start gap-5" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(380px, 100%), 1fr))' }}>
        <Card>
          <H2>Always true</H2>
          <div>
            <Item chip="1" tone="good">A person can undo any AI change within one minute, from this dashboard or the control room.</Item>
            <Item chip="2" tone="good">If a sensor stops, the system goes back to its fixed safe setting.</Item>
            <Item chip="3" tone="good">No area may get worse service than the city average two months running.</Item>
            <Item chip="4" tone="good">Every change, with its reason, is published as open data each night.</Item>
          </div>
        </Card>
        <Card>
          <H2>Rule changes</H2>
          <div>
            <Item chip="Open" tone="watch">Allow ±15 s on traffic lights at Circle. Residents are voting until 20 Dec.</Item>
            <Item chip="Passed" tone="good">Protect Korle Bu and Ridge hospitals from all power rotations. Agreed 3 Nov.</Item>
            <Item chip="Turned down" tone="act">Skip bin collection in low-fill areas for a week. Residents voted no, 71%.</Item>
          </div>
        </Card>
      </div>

      <section className="flex flex-col gap-3">
        <H2>Audit log</H2>
        <Table head={['When', 'Who', 'Action', 'Where', 'Detail']} widths={[14, 16, 20, 16, 34]} minWidth={760}>
          {audit.data.map((a) => (
            <tr key={a.id}>
              <td>{when(a.timestampUtc)}</td>
              <td>
                {a.actorId}
                {a.actorRole === 'system' ? (
                  <>
                    {' '}
                    <Chip tone="ai">AI</Chip>
                  </>
                ) : null}
              </td>
              <td>{readableAction(a.action)}</td>
              <td>{zoneName(a.targetId.replace(/^BIN_|_\d+$/g, ''))}</td>
              <td>{a.details}</td>
            </tr>
          ))}
        </Table>
        <Note>Only AMA officials and auditors can read this log. Each entry is kept for 7 years.</Note>
      </section>
    </Page>
  );
}
