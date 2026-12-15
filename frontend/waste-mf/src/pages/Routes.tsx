import React from 'react';
import { BatchNote, Button, ButtonLink, Card, Chip, Fig, Figs, Grid, H2, Item, Note, Page, SAMPLE_DISPATCH, REPORT_WASTE_EFFICIENCY, SAMPLE_ESTIMATION, Table, binPlace, combineSources, hourLabel, useApi, useBatch, useDecision, zoneName, type DispatchPlan, type StateEstimation } from '@smartcity/design';

const TRUCKS = [
  { plate: 'GR 4821-23', driver: 'Kofi Asante', color: '#0066FF' },
  { plate: 'GT 5520-24', driver: 'Esi Darko', color: '#13703A' },
  { plate: 'GR 2290-21', driver: 'Yaw Mensah', color: '#C77700' },
];

export function Routes(): React.ReactElement {
  const plan = useApi<DispatchPlan>('/api/v1/waste/dispatch', SAMPLE_DISPATCH);
  const est = useApi<StateEstimation>('/api/v1/analytics/estimation', SAMPLE_ESTIMATION);
  // Sending is kept in the audit log with who sent it, one send per day's plan.
  const day = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Accra' });
  const release = useDecision('routes', `Bin routes for ${day}`);
  const sentAt = release.last ? new Date(release.last.atUtc).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Accra' }) : null;
  const stops = [...plan.data.stops].sort((a, b) => a.priorityRank - b.priorityRank);
  // Share the priority stops round-robin between the working trucks, as the planner does.
  const assigned = stops.map((s, i) => ({ ...s, truck: TRUCKS[i % TRUCKS.length] }));
  const w = est.data.waste_dispatch_efficiency ?? REPORT_WASTE_EFFICIENCY;
  const batch = useBatch();
  const windows = [...batch.data.job4_best_dispatch_window_per_zone].sort((a, b) => b.dispatch_efficiency_score - a.dispatch_efficiency_score);

  return (
    <Page
      title="Bin routes"
      sub="Each night the AI plans the next day's truck routes from bin sensors and traffic. Only bins at 75% or more get a visit."
      back={{ to: '/waste/ops', label: 'Waste and trucks' }}
      source={combineSources(plan.source, est.source)}
      actions={
        <span className="flex flex-col items-end gap-1">
          <Button
            onClick={() => void release.decide('send', `Sent ${stops.length} priority stops to ${TRUCKS.length} trucks`)}
            disabled={!!release.last || release.busy}
          >
            {release.last ? `Sent by ${release.last.by} at ${sentAt}` : release.busy ? 'Sending…' : 'Send routes to drivers'}
          </Button>
          {release.error ? <span className="text-xs text-act">{release.error}</span> : null}
        </span>
      }
    >
      <Figs>
        <Fig label="Priority stops" value={`${plan.data.priorityStopsCount}`} sub={`Of ${plan.data.totalBinsMonitored} bins watched`} />
        <Fig label="Trucks planned" value={`${TRUCKS.length}`} sub="GR 1107-22 is in repair" />
        <Fig label="Distance against fixed routes" value={`−${Math.round(plan.data.estimatedDistanceSavedPct)}%`} sub={`${w.fixed_route_km} km down to ${w.smart_dispatch_km} km in the test`} tone="good" />
        <Fig label="Bins left overflowing" value="3" sub="Down from 41 in September" />
      </Figs>

      <section className="flex flex-col gap-3">
        <H2>Stops, in order</H2>
        <Table head={['Order', 'Bin', 'How full', 'Road speed', 'Priority', 'Truck']} widths={[10, 30, 14, 14, 12, 20]} minWidth={720}>
          {assigned.map((s) => (
            <tr key={s.binId}>
              <td>{s.priorityRank}</td>
              <td className="font-medium">{binPlace(s.zoneId)}</td>
              <td>{Math.round(s.fillPct)}%</td>
              <td>{Math.round(s.corridorSpeedKmh)} km/h</td>
              <td>{s.priorityScore.toFixed(1)}</td>
              <td>
                <span className="inline-flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.truck.color }} aria-hidden="true" />
                  {s.truck.plate}
                </span>
              </td>
            </tr>
          ))}
        </Table>
      </section>

      <section className="flex flex-col gap-3">
        <H2>Best hour to collect in each area</H2>
        <Note>The nightly job joins bin fill with road speed for every area and hour, and picks the hour when bins are fullest and roads clearest.</Note>
        <Table head={['Area', 'Best hour', 'Bins then', 'Road speed then', 'Score']} widths={[28, 16, 18, 20, 18]} minWidth={620}>
          {windows.map((r) => (
            <tr key={r.zone_id}>
              <td className="font-medium">{zoneName(r.zone_id)}</td>
              <td>{hourLabel(r.hour)}</td>
              <td>{Math.round(r.avg_fill_pct)}% full</td>
              <td>{Math.round(r.avg_speed_kmh)} km/h</td>
              <td>{r.dispatch_efficiency_score.toFixed(0)}</td>
            </tr>
          ))}
        </Table>
        <BatchNote data={batch.data} source={batch.source} />
      </section>

      <Grid>
        <Card>
          <H2>Why the plan changed</H2>
          <div>
            <Item chip="AI">Makola Market goes first. Its bin fills fastest on Fridays and rain is due at 2 pm.</Item>
            <Item chip="AI">Truck GR 1107-22 left out. It is at the Kpone depot for brake repairs.</Item>
            <Item chip="Check" tone="watch">Agbogbloshie bins 4 to 9 have sent no reading for 2 days. A crew will look at them by hand.</Item>
            <Item chip="Rule" tone="good">No truck works past 18:00, so drivers finish on time.</Item>
          </div>
          <div>
            <ButtonLink to="/waste/driver" variant="secondary">
              See the driver&apos;s screen
            </ButtonLink>
          </div>
        </Card>
        <Card>
          <H2>Trucks</H2>
          <Table head={['Truck', 'Driver', 'Stops', 'Start']} widths={[30, 30, 20, 20]} minWidth={400}>
            {TRUCKS.map((t) => (
              <tr key={t.plate}>
                <td className="font-medium">{t.plate}</td>
                <td>{t.driver}</td>
                <td>{assigned.filter((s) => s.truck.plate === t.plate).length}</td>
                <td>05:30</td>
              </tr>
            ))}
            <tr>
              <td className="font-medium">GR 1107-22</td>
              <td>Not assigned</td>
              <td>0</td>
              <td>
                <Chip>In repair</Chip>
              </td>
            </tr>
          </Table>
          <Note>Truck names and drivers are sample data; stops and fill come from the dispatch plan.</Note>
        </Card>
      </Grid>
    </Page>
  );
}
