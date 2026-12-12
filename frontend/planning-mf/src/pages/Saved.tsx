import React from 'react';
import { Link } from 'react-router-dom';
import { ButtonLink, Callout, Card, Chip, Grid, H2, Note, Page, Table, type Tone } from '@smartcity/design';
import { readScenarios } from '../scenarios';

const ROWS: Array<{ name: string; by: string; year: string; result: string; state: string; tone: Tone; to?: string }> = [
  { name: 'BRT line, Circle to Kasoa', by: 'Akosua Mensah', year: '2035', result: 'Commute from Kasoa −24 min', state: 'With residents', tone: 'ai', to: '/planning/compare' },
  { name: 'Population if trends continue', by: 'AI baseline', year: '2040', result: 'Accra +1.4 million people', state: 'Baseline', tone: 'neutral', to: '/planning/growth' },
  { name: 'Drain upgrade, Odaw basin', by: 'Kwame Boateng', year: '2030', result: 'Homes flooded each year −62%', state: 'Approved, 3 Nov', tone: 'good' },
  { name: 'Move Kaneshie lorry park', by: 'Ama Owusu', year: '2032', result: 'Market congestion −30%, 400 traders moved', state: 'Draft', tone: 'watch' },
  { name: 'Solar on all AMA schools', by: 'Akosua Mensah', year: '2030', result: 'Grid demand −11 MW at noon', state: 'Draft', tone: 'watch' },
  { name: 'Allow 6 storeys in Adabraka', by: 'Planning office', year: '2040', result: 'Homes for 38,000 more people', state: 'Turned down', tone: 'act' },
];

export function Saved(): React.ReactElement {
  const mine = readScenarios().map((m) => ({ name: m.name, by: 'You', year: m.year, result: m.result, state: 'Draft', tone: 'watch' as Tone, to: '/planning' }));
  return (
    <Page
      title="Saved scenarios"
      sub="Each scenario is a what-if the AI has modelled to 2040. Share one with the Assembly or put it to residents."
      back={{ to: '/planning', label: 'Back to planning' }}
      actions={<ButtonLink to="/planning/new">New scenario</ButtonLink>}
    >
      <Card>
        <Table head={['Scenario', 'Made by', 'Year', 'Main result', 'State']} widths={[28, 16, 8, 32, 16]} minWidth={760} caption="Saved planning scenarios">
          {[...mine, ...ROWS].map((r) => (
            <tr key={`${r.by}-${r.name}-${r.year}`}>
              <td className="font-medium">{r.to ? <Link to={r.to} className="text-brand hover:underline">{r.name}</Link> : r.name}</td>
              <td>{r.by}</td>
              <td>{r.year}</td>
              <td>{r.result}</td>
              <td><Chip tone={r.tone}>{r.state}</Chip></td>
            </tr>
          ))}
        </Table>
      </Card>
      <Grid>
        <Card>
          <H2>How sure is the AI?</H2>
          <p className="text-sm text-muted">Every result shows a range. A scenario more than 10 years out has a wide range and should be read as a direction, not a promise. Models are checked against what really happened in 2015 to 2025.</p>
        </Card>
        <Card>
          <H2>Put to residents</H2>
          <p className="text-sm text-muted">The BRT line has 3,412 votes and 286 comments on the community platform.</p>
          <ButtonLink to="/community/leader" variant="secondary" className="mt-4">See what residents said</ButtonLink>
        </Card>
      </Grid>
      <Callout tone="ai">Scenarios are kept for the Assembly record. Turned-down scenarios stay visible so residents can see what was considered.</Callout>
      <Note>Sample data.</Note>
    </Page>
  );
}
