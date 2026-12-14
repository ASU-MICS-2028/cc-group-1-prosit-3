import React, { useState } from 'react';
import { Button, Card, Chip, Grid, H2, Note, Page, Segmented, Table, getJson, resolveApiBaseUrl, SAMPLE_BINS, SAMPLE_TRAFFIC, SAMPLE_ENERGY } from '@smartcity/design';

type Ep = 'traffic' | 'bins' | 'energy';
const EPS: Record<Ep, { path: string; sample: unknown }> = {
  traffic: { path: '/api/v1/traffic/state', sample: SAMPLE_TRAFFIC.slice(0, 2) },
  bins: { path: '/api/v1/waste/bins?zoneId=MAKOLA', sample: SAMPLE_BINS.filter((b) => b.zoneId === 'MAKOLA') },
  energy: { path: '/api/v1/energy/state', sample: SAMPLE_ENERGY.slice(0, 2) },
};

export function Api(): React.ReactElement {
  const [ep, setEp] = useState<Ep>('traffic');
  const [out, setOut] = useState<string>('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState<string | null>(null);
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null);
  const newKey = (): void => setKey(`demo_${Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('')}`);
  const url = `${resolveApiBaseUrl() || window.location.origin}${EPS[ep].path}`;

  const copyCurl = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(`curl "${url}"`);
      setCopied('yes');
    } catch {
      setCopied('no');
    }
  };

  const run = async (): Promise<void> => {
    setBusy(true);
    try {
      const data = await getJson<unknown>(EPS[ep].path);
      setOut(JSON.stringify(Array.isArray(data) ? data.slice(0, 2) : data, null, 2));
      setNote('Live answer from the city API, first 2 rows.');
    } catch {
      setOut(JSON.stringify(EPS[ep].sample, null, 2));
      setNote('The city API could not be reached, so this is sample data.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page title="API" sub="Every dataset is also a web address that returns JSON. Free; a key lets you make more requests." back={{ to: '/opendata', label: 'All datasets' }} actions={<Button onClick={newKey}>{key ? 'New key' : 'Get a free key'}</Button>}>
      {key ? (
        <p role="status" className="rounded-[18px] bg-brand-tint p-3.5 text-sm text-brand-dark">
          Your key: <code className="font-mono font-semibold">{key}</code>. Send it as the <code className="font-mono">X-Api-Key</code> header. This is a demo key for the prototype; keys are not checked yet.
        </p>
      ) : null}
      <Card className="flex flex-col gap-3">
        <H2>Try it</H2>
        <Segmented label="Endpoint" value={ep} onChange={(v) => { setEp(v); setOut(''); setNote(''); setCopied(null); }} options={[{ value: 'traffic', label: 'Traffic' }, { value: 'bins', label: 'Bins' }, { value: 'energy', label: 'Power' }]} />
        <code className="break-all rounded-[12px] bg-raised px-3 py-2 font-mono text-xs">GET {url}</code>
        <div className="flex gap-2">
          <Button onClick={() => void run()} disabled={busy}>{busy ? 'Running…' : 'Run'}</Button>
          <Button variant="secondary" onClick={() => void copyCurl()}>{copied === 'yes' ? 'Copied' : 'Copy as curl'}</Button>
        </div>
        {copied === 'no' ? <Note>This browser would not copy. Select the address above and copy it by hand.</Note> : null}
        {out ? (
          <>
            <pre className="max-h-80 overflow-auto rounded-[16px] bg-hero p-4 font-mono text-xs leading-5 text-hero-text">{out}</pre>
            <Note>{note}</Note>
          </>
        ) : null}
      </Card>
      <Grid>
        <Card>
          <H2>Limits</H2>
          <Table head={['Access', 'Allowance']} minWidth={320} caption="API request limits">
            <tr><td>No key</td><td>60 requests an hour</td></tr>
            <tr><td>Free key</td><td>5,000 requests an hour</td></tr>
            <tr><td>Research</td><td>Bulk files each night, on request</td></tr>
          </Table>
          <Note className="mt-3">Getting a key needs only an email address. We do not sell or share it.</Note>
        </Card>
        <Card>
          <H2>Licence</H2>
          <p className="text-sm text-muted">Everything is CC BY 4.0. Use it for anything, including apps you sell, as long as you credit “SmartCity Accra, AMA”.</p>
          <div className="mt-3"><Chip tone="good">No sign-in needed</Chip></div>
        </Card>
      </Grid>
      <Card>
        <H2>Endpoints</H2>
        <Table head={['Address', 'Returns', 'Updated', 'State']} widths={[30, 42, 14, 14]} caption="Open data API endpoints">
          {[
            ['/api/v1/traffic/state', 'Vehicles and speed per corridor', 'Every 15 min', true],
            ['/api/v1/waste/bins', 'Fill level per bin, by area', 'Every 15 min', true],
            ['/api/v1/energy/state', 'Load and voltage per feeder', 'Every 15 min', true],
            ['/api/v1/analytics/mapreduce', 'Nightly hourly profiles for traffic, power and waste', 'Every night', true],
            ['/api/v1/analytics/summary', 'City figures in one call', 'Every 15 min', true],
            ['/v1/air', 'PM2.5, NO₂ and CO₂ at 4 stations', 'Every 15 min', false],
            ['/v1/reports', "Residents' reports counted by type and area", 'Every day', false],
            ['/v1/sdg11', 'City figures for the SDG 11 targets', 'Every month', false],
          ].map(([p, r, u, live]) => (
            <tr key={p as string}>
              <td className="font-mono text-xs">{p}</td>
              <td>{r}</td>
              <td>{u}</td>
              <td>{live ? <Chip tone="good">Live</Chip> : <Chip tone="neutral">Planned</Chip>}</td>
            </tr>
          ))}
        </Table>
      </Card>
    </Page>
  );
}
