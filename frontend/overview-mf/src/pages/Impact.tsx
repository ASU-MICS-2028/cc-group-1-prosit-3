import React from 'react';
import { ButtonLink, Card, Chip, ColumnChart, Fig, Figs, Grid, H2, Item, Note, Page, Table, type Tone } from '@smartcity/design';

const EQUITY: Array<{ name: string; informal: boolean; bins: string; flood: string; part: string; gap: [Tone, string] }> = [
  { name: 'Old Fadama', informal: true, bins: '4.1 days', flood: '71%', part: '22%', gap: ['act', 'Worse, act now'] },
  { name: 'Chorkor', informal: true, bins: '3.6 days', flood: '84%', part: '29%', gap: ['watch', 'Behind'] },
  { name: 'Nima', informal: false, bins: '3.4 days', flood: '88%', part: '34%', gap: ['watch', 'Behind'] },
  { name: 'Jamestown', informal: false, bins: '2.9 days', flood: '93%', part: '41%', gap: ['good', 'Level'] },
  { name: 'East Legon', informal: false, bins: '2.6 days', flood: '97%', part: '46%', gap: ['good', 'Level'] },
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'];
const CARBON = [300, 330, 370, 410, 460, 510, 590, 640, 700, 760, 820];

export function Impact(): React.ReactElement {
  return (
    <Page
      title="Social impact"
      sub="Is the smart city helping everyone? The five measures the brief asks for, updated every day."
      actions={
        <>
          <ButtonLink to="/opendata/sdg11" variant="secondary">
            Public SDG 11 page
          </ButtonLink>
          <ButtonLink to="/overview/revenue">Revenue</ButtonLink>
        </>
      }
    >
      <Figs>
        <Fig label="SDG 11 targets on track" value="4 of 7" sub="Water, transport, green space behind" />
        <Fig label="Digital inclusion" value="38%" sub="Residents who used the app, SMS or USSD this month" />
        <Fig label="Carbon saved this year" value="6,800 t CO₂" sub="From shorter truck routes, traffic and solar" tone="good" />
        <Fig label="Jobs created" value="412" sub="Sensor fitters, drivers, data clerks, 61% under 30" />
      </Figs>

      <Grid>
        <figure className="flex flex-col gap-3 rounded-card border border-line p-5">
          <figcaption className="text-base font-medium">Carbon saved each month, 2026</figcaption>
          <ColumnChart ariaLabel="Carbon saved rises from 300 tonnes in January to 820 tonnes in November" values={CARBON} labels={MONTHS} yMax={1000} unit=" t" />
          <Note>Waste sent to landfill is down 14% since sorting at Kaneshie began.</Note>
        </figure>
        <Card>
          <H2>Economic development</H2>
          <div>
            <Item chip="Jobs" tone="good">412 local jobs; 96 are trainees from the youth programme at Impact Hub Accra.</Item>
            <Item chip="Time" tone="good">Commuters on pilot corridors save 4 min a trip, about GH₵ 3.1 million of time a year.</Item>
            <Item chip="Traders">Kaneshie Market stalls lose 30% fewer days to flooding.</Item>
            <Item chip="Skills" tone="watch">38 AMA staff trained to run the AI systems; goal 60 by June 2027.</Item>
          </div>
        </Card>
      </Grid>

      <section className="flex flex-col gap-3">
        <H2>Social equity: does every neighbourhood get the same service?</H2>
        <Table head={['Neighbourhood', 'Bins collected every', 'Flood warning reached', 'Residents taking part', 'Gap to city average']} widths={[30, 17, 17, 17, 19]} minWidth={760}>
          {EQUITY.map((r) => (
            <tr key={r.name}>
              <td className="font-medium">
                {r.name} {r.informal ? <Chip>Informal</Chip> : null}
              </td>
              <td>{r.bins}</td>
              <td>{r.flood}</td>
              <td>{r.part}</td>
              <td>
                <Chip tone={r.gap[0]}>{r.gap[1]}</Chip>
              </td>
            </tr>
          ))}
        </Table>
        <Note>
          Sample figures. Rule 3 in Limits and rules: no area may stay worse than average two months running. Old Fadama has had extra SMS and USSD sign-up drives since November.
        </Note>
      </section>
    </Page>
  );
}
