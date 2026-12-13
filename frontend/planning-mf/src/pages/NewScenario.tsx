import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Callout, Card, Field, H2, Item, Page, Segmented, inputClass } from '@smartcity/design';

type Kind = 'transit' | 'land' | 'drains' | 'services';
type Growth = 'mid' | 'high' | 'low';

export function NewScenario(): React.ReactElement {
  const navigate = useNavigate();
  const [name, setName] = useState('BRT line, Circle to Kasoa');
  const [kind, setKind] = useState<Kind>('transit');
  const [year, setYear] = useState('2035');
  const [growth, setGrowth] = useState<Growth>('mid');
  const [running, setRunning] = useState(false);

  return (
    <Page title="New scenario" sub="Choose what to change. The AI models traffic, flooding, housing, power and services together." back={{ to: '/planning', label: 'Back to planning' }}>
      <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
        <Card as="form" className="flex flex-col gap-4">
          <Field label="Name">
            <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-medium">What changes</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {([
                ['transit', 'New road or transit line'],
                ['land', 'Building heights or land use'],
                ['drains', 'Drains and flood works'],
                ['services', 'Schools, clinics or markets'],
              ] as Array<[Kind, string]>).map(([id, label]) => (
                <label key={id} className={`cursor-pointer rounded-[16px] border p-3 text-sm ${kind === id ? 'border-brand bg-brand-tint font-medium text-brand-dark' : 'border-line hover:bg-raised'}`}>
                  <input type="radio" name="kind" className="sr-only" checked={kind === id} onChange={() => setKind(id)} />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          <Field label="Route">
            <input className={inputClass} defaultValue="Kwame Nkrumah Circle to Kasoa, via N1" />
          </Field>
          <Field label="Model to year">
            <select className={inputClass} value={year} onChange={(e) => setYear(e.target.value)}>
              {['2030', '2035', '2040'].map((y) => <option key={y}>{y}</option>)}
            </select>
          </Field>
          <Segmented label="Population growth (Ghana Statistical Service)" value={growth} onChange={setGrowth} options={[{ value: 'mid', label: 'Middle forecast' }, { value: 'high', label: 'High' }, { value: 'low', label: 'Low' }]} />
          {running ? <Callout tone="ai">Model queued. A run takes about 4 minutes; you get an email when it is ready. Prototype: opens the sample result.</Callout> : null}
          <div className="flex flex-wrap gap-3">
            <Button type="button" onClick={() => (running ? navigate('/planning/compare') : setRunning(true))}>{running ? 'See the result' : 'Run model'}</Button>
            <Button type="button" variant="secondary" onClick={() => navigate('/planning/saved')}>Save draft</Button>
          </div>
        </Card>
        <Card className="self-start">
          <H2>What the AI will look at</H2>
          <Item chip="Traffic">Trip times for 1.1 million daily trips, from phone and camera data.</Item>
          <Item chip="Homes">Where people may move if trips get shorter, and rent pressure near stops.</Item>
          <Item chip="Flooding">New hard surfaces and their effect on the Densu and Odaw drains.</Item>
          <Item chip="Air">Change in vehicle exhaust along the N1.</Item>
          <Item chip="Not modelled" tone="watch">Cost of building. Add it from the finance office&apos;s estimate.</Item>
        </Card>
      </div>
    </Page>
  );
}
