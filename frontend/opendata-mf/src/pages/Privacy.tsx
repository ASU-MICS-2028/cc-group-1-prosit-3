import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, ButtonLink, Callout, Card, H2, Page, Table } from '@smartcity/design';

const ROWS = [
  ['Camera footage', 'Vehicle counts and speeds', 'Images, faces, number plates. Counting happens on the camera.'],
  ["Residents' reports", 'Counts by type and area, daily', 'Names, phone numbers, photos, exact locations'],
  ['Bills and payments', 'Totals per district, monthly', "Any household's bill or mobile money number"],
  ['Power and water use', 'Per feeder or zone', 'Use by single buildings or meters'],
  ['Votes and comments', 'Totals per proposal and area', 'Who voted which way'],
  ['Hospitals, police, water pumps', 'Not published', 'Locations of critical equipment, for safety'],
];

export function Privacy(): React.ReactElement {
  const [asked, setAsked] = useState(false);
  return (
    <Page title="What we don't publish" sub="Open data stops where a person could be identified. These are the rules, and how we check them." back={{ to: '/opendata', label: 'All datasets' }}>
      <Callout tone="ai">No dataset on this site can point to one person, home or vehicle. Under Ghana&apos;s Data Protection Act, 2012 (Act 843), personal data is kept by the AMA only for the service it was given for. What reaches this site is counted, grouped or blurred first.</Callout>
      <Card>
        <H2>Held back, and why</H2>
        <Table head={['Data', 'Published as', 'Never published']} widths={[24, 30, 46]} caption="What is published and what is held back">
          {ROWS.map(([d, p, n]) => (
            <tr key={d}><td className="font-medium">{d}</td><td>{p}</td><td>{n}</td></tr>
          ))}
        </Table>
      </Card>
      <Card>
        <H2>How we check</H2>
        <ol className="flex flex-col gap-3">
          {['Any group smaller than 10 people is merged with the next area.', 'A privacy officer signs off each new dataset before it goes live.', 'An outside review checks the site every year. The 2026 review is linked here.'].map((s, i) => (
            <li key={s} className="flex items-start gap-3 text-sm">
              <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-semibold text-white">{i + 1}</span>
              <span className="pt-1">{s}</span>
            </li>
          ))}
        </ol>
      </Card>
      <Card>
        <H2>Think something is wrong?</H2>
        <p className="text-sm text-muted">If you think a dataset shows something about you, tell us. We take it down within 24 hours while we check.</p>
        <div className="mt-4 flex flex-wrap gap-2.5">
          <ButtonLink to="/citizen/report">Report a problem</ButtonLink>
          <Button variant="secondary" disabled={asked} onClick={() => setAsked(true)}>{asked ? 'Request sent' : 'Ask for your own data'}</Button>
        </div>
        {asked ? <p role="status" className="mt-3 text-sm text-good">Request received. We send a link to download everything we hold about you to your phone; it stays private and is never published.</p> : null}
        <p className="mt-3 text-xs text-muted">Residents can also download their own data from <Link to="/citizen/me" className="text-brand-dark">Me</Link> in AccraLife.</p>
      </Card>
    </Page>
  );
}
