import React from 'react';
import { Link } from 'react-router-dom';
import { ButtonLink, Callout, Card, Chip, Grid, H2, Note, Page, SAMPLE_SCENARIOS, Table, useApi, type PlanningScenario, type Tone } from '@smartcity/design';
import { readScenarios } from '../scenarios';

const toneFor = (state: string): Tone =>
  state.startsWith('Approved') ? 'good' : state === 'Turned down' ? 'act' : state === 'Baseline' ? 'neutral' : state === 'With residents' ? 'ai' : 'watch';

export function Saved(): React.ReactElement {
  const scenarios = useApi<PlanningScenario[]>('/api/v1/planning/scenarios', SAMPLE_SCENARIOS);
  const fromApi = scenarios.data.map((s) => ({ name: s.name, by: s.mine ? 'You' : s.madeBy, year: s.year, result: s.result, state: s.state, tone: toneFor(s.state), to: s.link ?? undefined }));
  // Drafts kept in this browser while the API was out of reach.
  const local = readScenarios()
    .filter((m) => !scenarios.data.some((s) => s.mine && s.name === m.name && s.year === m.year))
    .map((m) => ({ name: m.name, by: 'You, not yet uploaded', year: m.year, result: m.result, state: 'Draft', tone: 'watch' as Tone, to: '/planning' }));
  return (
    <Page
      title="Saved scenarios"
      sub="Each scenario is a what-if the AI has modelled to 2040. Share one with the Assembly or put it to residents."
      back={{ to: '/planning', label: 'Back to planning' }}
      source={scenarios.source}
      actions={<ButtonLink to="/planning/new">New scenario</ButtonLink>}
    >
      <Card>
        <Table head={['Scenario', 'Made by', 'Year', 'Main result', 'State']} widths={[28, 16, 8, 32, 16]} minWidth={760} caption="Saved planning scenarios">
          {[...local, ...fromApi].map((r) => (
            <tr key={`${r.by}-${r.name}-${r.year}`}>
              <td className="font-medium">{r.to ? <Link to={r.to} className="text-brand-dark hover:underline">{r.name}</Link> : r.name}</td>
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
      {scenarios.source === 'sample' ? <Note>Sample data. The city API could not be reached.</Note> : null}
    </Page>
  );
}
