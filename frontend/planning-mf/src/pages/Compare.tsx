import React, { useState } from 'react';
import { ButtonLink, Button, Card, Figs, Fig, H2, Note, Page, Table } from '@smartcity/design';

export function Compare(): React.ReactElement {
  const [sent, setSent] = useState(false);
  return (
    <Page
      title="BRT line against doing nothing"
      sub="Results for 2035. Ranges show how sure the model is."
      back={{ to: '/planning/saved', label: 'Back to saved scenarios' }}
      actions={<><ButtonLink to="/community/leader" variant="secondary">Residents&apos; view</ButtonLink><Button disabled={sent} onClick={() => setSent(true)}>{sent ? 'Sent to Assembly' : 'Send to Assembly'}</Button></>}
    >
      {sent ? <p role="status" className="rounded-[18px] bg-good-bg p-3.5 text-sm text-good">Sent to the Assembly&apos;s planning committee with both results and their ranges. It goes on the agenda for their next sitting.</p> : null}
      <Figs min={280}>
        <Fig label="Doing nothing" value="78 min" sub="Kasoa to Circle at 7 am, 2035" tone="act" />
        <Fig label="BRT line" value="54 min" sub="Range 48 to 61 min" tone="good" />
      </Figs>
      <Card>
        <H2>Side by side</H2>
        <Table head={['Measure', 'Doing nothing', 'BRT line', 'Change']} widths={[40, 20, 20, 20]} caption="BRT line compared with doing nothing, 2035">
          <tr><td>Commute, Kasoa to Circle</td><td>78 min</td><td>54 min</td><td className="text-good">−24 min</td></tr>
          <tr><td>Cars on the N1 at peak</td><td>6,200 per hour</td><td>4,900 per hour</td><td className="text-good">−21%</td></tr>
          <tr><td>Air quality at Kaneshie</td><td>92</td><td>81</td><td className="text-good">Better</td></tr>
          <tr><td>Rent within 1 km of stops</td><td>GH₵ 1,400</td><td>GH₵ 1,750</td><td className="text-watch">+25%</td></tr>
          <tr><td>Homes moved for the line</td><td>0</td><td>310</td><td className="text-act">310 households</td></tr>
          <tr><td>Flooded homes per year, Densu</td><td>1,900</td><td>2,050</td><td className="text-watch">+8%</td></tr>
        </Table>
      </Card>
      <Card className="bg-brand-tint">
        <H2>The AI&apos;s summary</H2>
        <p className="text-sm text-brand-dark">The line saves Kasoa commuters about 24 minutes, but rents near stops rise and 310 households must move. A plan to rehouse them nearby would be needed before the Assembly votes.</p>
      </Card>
      <Note>Sample data.</Note>
    </Page>
  );
}
