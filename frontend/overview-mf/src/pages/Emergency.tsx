import React, { useState } from 'react';
import { Button, Card, Chip, H2, Hero, HeroText, Note, Page, Table, type Tone } from '@smartcity/design';

interface SystemStep {
  name: string;
  did: string;
  state: string;
  tone: Tone;
}

const SYSTEMS: SystemStep[] = [
  { name: 'Flood warnings', did: 'SMS in English, Twi and Ga to everyone within 500 m of the drain. Voice calls to 310 older residents.', state: 'Done', tone: 'good' },
  { name: 'Traffic lights', did: 'Circle and Kaneshie set to clear traffic away from the low roads. Diversion signs on.', state: 'Done', tone: 'good' },
  { name: 'Bin trucks', did: '3 trucks sent to clear rubbish from drain grates on Ring Road before the next burst.', state: 'On the way', tone: 'ai' },
  { name: 'Power', did: 'ECG asked to switch off 2 street cabinets that may go under water. Clinics stay on.', state: 'Waiting for ECG', tone: 'watch' },
  { name: 'Water', did: 'Pumping lowered at Kaneshie to stop dirty water entering pipes.', state: 'Done', tone: 'good' },
  { name: 'Shelters', did: 'Accra Academy and Kaneshie Polyclinic hall opened. 140 people so far.', state: 'Needs sign-off', tone: 'act' },
];

const LOG: Array<[string, string, string, string, React.ReactNode]> = [
  ['15:10', 'Drain passed 80%; AI opened this plan', 'Flood warnings', 'AMA', 'Automatic'],
  ['15:11', 'SMS and voice warnings sent', 'Flood warnings', 'AMA', 'Automatic, rule allows'],
  ['15:14', 'Traffic diverted away from Odawna', 'Traffic lights', 'AMA', 'Kwame Boateng'],
  ['15:20', 'Pumping lowered at Kaneshie', 'Water', 'Ghana Water', 'Ghana Water duty officer'],
  ['15:31', 'Trucks sent to clear drain grates', 'Bin trucks', 'AMA Waste', 'Kwame Boateng'],
  ['15:40', 'Cabinets switch-off requested', 'Power', 'ECG', <Chip key="w" tone="watch">Waiting</Chip>],
];

export function Emergency(): React.ReactElement {
  const [shelterApproved, setShelterApproved] = useState(false);
  const systems = SYSTEMS.map((s) => (s.name === 'Shelters' && shelterApproved ? { ...s, state: 'Approved', tone: 'good' as Tone } : s));
  const done = systems.filter((s) => s.tone === 'good').length;

  return (
    <Page
      title="Emergency response"
      sub="One plan across every city system. The AI drafts it in seconds; the duty coordinator approves each step."
      actions={
        <>
          <a href="tel:112" className="inline-flex h-11 items-center rounded-btn bg-raised px-[18px] text-sm font-medium text-ink hover:bg-line">
            Call 112
          </a>
          <Button onClick={() => setShelterApproved(true)} disabled={shelterApproved}>
            {shelterApproved ? 'Shelters approved' : 'Approve next step'}
          </Button>
        </>
      }
    >
      <Hero eyebrow="Severe · started 15:10 · duty coordinator Kwame Boateng" title="Flooding around Odawna drain and Kwame Nkrumah Circle">
        <HeroText>Drain at 92% and rising. 58 mm of rain in the last hour, more until 18:00. About 6,200 people live in the area the model expects to flood.</HeroText>
        <div className="mt-2 flex flex-wrap gap-6 text-[13px] text-hero-text">
          <span>
            <span className="block text-[22px] font-semibold text-white">
              {done} of {systems.length}
            </span>
            steps done
          </span>
          <span>
            <span className="block text-[22px] font-semibold text-white">5,940</span>people warned by SMS
          </span>
          <span>
            <span className="block text-[22px] font-semibold text-white">4</span>agencies working
          </span>
          <span>
            <span className="block text-[22px] font-semibold text-white">42 min</span>since start
          </span>
        </div>
      </Hero>

      <section className="flex flex-col gap-3">
        <H2>What each system is doing</H2>
        <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(240px, 100%), 1fr))' }}>
          {systems.map((s) => (
            <Card key={s.name} className="gap-2">
              <div className="flex items-start justify-between gap-2">
                <span className="text-[15px] font-medium">{s.name}</span>
                <Chip tone={s.tone}>{s.state}</Chip>
              </div>
              <span className="text-sm text-muted">{s.did}</span>
            </Card>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <H2>Step log</H2>
        <Table head={['Time', 'Step', 'System', 'Agency', 'Approved by']} widths={[10, 38, 16, 18, 18]} minWidth={720}>
          {LOG.map((r) => (
            <tr key={r[0] + r[1]}>
              <td>{r[0]}</td>
              <td>{r[1]}</td>
              <td>{r[2]}</td>
              <td>{r[3]}</td>
              <td>{r[4]}</td>
            </tr>
          ))}
          <tr>
            <td>15:52</td>
            <td>Open 2 more shelters</td>
            <td>Shelters</td>
            <td>NADMO</td>
            <td>{shelterApproved ? 'Akosua Mensah' : <Chip tone="act">Needs sign-off</Chip>}</td>
          </tr>
        </Table>
      </section>
      <Note>Sample event. The AI cannot evacuate anyone or cut power to clinics; those need a person, see Limits and rules.</Note>
    </Page>
  );
}
