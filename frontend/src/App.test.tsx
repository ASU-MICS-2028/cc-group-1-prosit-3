import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { smartCityApi } from './api/smartCityApi';
import type { MapViewProps } from './components/MapView';
import * as fx from './test/fixtures';

vi.mock('./api/smartCityApi', () => ({
  smartCityApi: {
    getBins: vi.fn(),
    getDispatchPlan: vi.fn(),
    collectBin: vi.fn(),
    getSubscriptions: vi.fn(),
    createSubscription: vi.fn(),
    getTrafficStates: vi.fn(),
    getEnergyStates: vi.fn(),
    getSummary: vi.fn(),
  },
}));

// Leaflet needs a real layout engine; the list view is what jsdom can check.
vi.mock('./components/MapView', () => ({
  MAP_CREDIT: '',
  MapView: (p: MapViewProps) => (
    <section aria-label={p.title}>
      {p.toolbar}
      <ul>
        {(p.stops ?? []).map((s) => (
          <li key={s.n}>
            Stop {s.n}, {s.label}
          </li>
        ))}
        {(p.markers ?? []).map((m) => (
          <li key={m.id}>{m.label}</li>
        ))}
      </ul>
    </section>
  ),
}));

const api = vi.mocked(smartCityApi);

function go(hash: string) {
  window.location.hash = hash;
}

beforeEach(() => {
  localStorage.clear();
  api.getBins.mockImplementation(async (zoneId?: string) =>
    fx.bins().filter((b) => !zoneId || b.zoneId === zoneId),
  );
  api.getDispatchPlan.mockResolvedValue(fx.dispatch());
  api.getSubscriptions.mockResolvedValue(fx.subscriptions());
  api.getTrafficStates.mockResolvedValue(fx.traffic());
  api.getEnergyStates.mockResolvedValue(fx.energy());
  api.collectBin.mockResolvedValue({
    binId: 'BIN_MAKOLA_001',
    driverId: 'DRV_GR4821',
    previousFillPct: 91.5,
    newFillPct: 0,
    collectedAtUtc: new Date().toISOString(),
  });
  api.createSubscription.mockImplementation(async (p) => ({
    subscriptionId: 'SUB_1',
    subscriberName: p.subscriberName,
    phoneNumber: p.phoneNumber,
    zoneId: p.zoneId,
    tier: p.tier,
    monthlyFeeGhs: 45,
    assignedBinId: 'BIN_EAST_LEGON_001',
    status: 'active',
    createdAtUtc: new Date().toISOString(),
  }));
});

afterEach(() => {
  vi.useRealTimers();
  go('');
});

describe('landing', () => {
  it('links to the four apps', () => {
    go('#/');
    render(<App />);
    expect(screen.getByRole('heading', { name: 'SmartCity Accra' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Driver app/ })).toHaveAttribute('href', '#/driver');
  });
});

describe('resident', () => {
  it('offers plans and shows area alerts when there is no bin plan', async () => {
    go('#/resident');
    render(<App />);
    expect(await screen.findByText(/You don't have a bin plan yet/)).toBeInTheDocument();
    expect(await screen.findByText('Heavy rain from 15:00')).toBeInTheDocument();
  });

  it('shows the resident’s bin with a status word', async () => {
    api.getSubscriptions.mockResolvedValue([
      {
        subscriptionId: 'SUB_1',
        subscriberName: 'Resident',
        phoneNumber: '0241234567',
        zoneId: 'EAST_LEGON',
        tier: 'household_247',
        monthlyFeeGhs: 85,
        assignedBinId: 'BIN_EAST_LEGON_001',
        status: 'active',
        createdAtUtc: new Date().toISOString(),
      },
    ]);
    localStorage.setItem(
      'sc:resident',
      JSON.stringify({ zoneId: 'EAST_LEGON', phone: '0241234567', subscriptionId: 'SUB_1' }),
    );
    go('#/resident');
    render(<App />);
    expect((await screen.findAllByText('Room left')).length).toBeGreaterThan(0);
  });

  it('shows the offline banner when the connection is down', async () => {
    go('#/resident?state=offline');
    render(<App />);
    expect((await screen.findAllByText(/You're offline/)).length).toBeGreaterThan(0);
  });

  it('pays for a plan with mobile money and saves the subscription', async () => {
    go('#/resident/plans');
    render(<App />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Choose community' }));
    const dialog = screen.getByRole('dialog', { name: 'Pay with mobile money' });
    const number = within(dialog).getByLabelText('Mobile money number');
    await user.clear(number);
    await user.type(number, '123');
    await user.click(within(dialog).getByRole('button', { name: /Pay GH₵ 45/ }));
    expect(within(dialog).getByText(/Enter a 10-digit number/)).toBeInTheDocument();
    await user.clear(number);
    await user.type(number, '0241234567');
    await user.click(within(dialog).getByRole('button', { name: /Pay GH₵ 45/ }));
    expect(within(dialog).getByText('Approve on your phone')).toBeInTheDocument();
    expect(
      await within(dialog).findByText('Payment approved', {}, { timeout: 6000 }),
    ).toBeInTheDocument();
    expect(api.createSubscription).toHaveBeenCalledWith(
      expect.objectContaining({ tier: 'basic', zoneId: 'EAST_LEGON', phoneNumber: '0241234567' }),
    );
  }, 10_000);

  it('shows air quality with advice for each group', async () => {
    go('#/resident/air');
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'What to do' })).toBeInTheDocument();
    expect(screen.getByText(/American House station/)).toBeInTheDocument();
  });
});

describe('driver', () => {
  it('lists today’s stops, next stop first', async () => {
    go('#/driver');
    render(<App />);
    const next = await screen.findByRole('region', { name: 'Next stop' });
    expect(within(next).getByText('Makola Market, bin 1')).toBeInTheDocument();
    expect(screen.getByText(/0 of 4 stops done/)).toBeInTheDocument();
  });

  it('waits 10 seconds before sending a collection, so it can be undone', async () => {
    go('#/driver/stop/BIN_MAKOLA_001');
    render(<App />);
    const collected = await screen.findByRole('button', { name: 'Collected' });
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await user.click(collected);
    expect(await screen.findByText(/Makola Market, bin 1 collected at/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Undo/ }));
    await act(async () => {
      vi.advanceTimersByTime(11_000);
    });
    expect(api.collectBin).not.toHaveBeenCalled();

    await user.click(await screen.findByRole('button', { name: 'Collected' }));
    await act(async () => {
      vi.advanceTimersByTime(11_000);
    });
    expect(api.collectBin).toHaveBeenCalledWith('BIN_MAKOLA_001', 'DRV_GR4821');
  });

  it('asks why a bin could not be collected', async () => {
    go('#/driver/stop/BIN_CIRCLE_001');
    render(<App />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: "Couldn't collect" }));
    const sheet = screen.getByRole('dialog');
    const send = within(sheet).getByRole('button', { name: 'Send and go to the next stop' });
    expect(send).toBeDisabled();
    await user.click(within(sheet).getByRole('radio', { name: 'Gate locked' }));
    await user.click(send);
    await waitFor(() => expect(window.location.hash).toBe('#/driver/stop/BIN_MAKOLA_001'));
  });
});

describe('console', () => {
  it('shows the overview figures from live readings', async () => {
    go('#/console');
    render(<App />);
    expect(await screen.findByText('4 of 8')).toBeInTheDocument();
    expect(screen.getByText('Feeders with suspected losses')).toBeInTheDocument();
  });

  it('pauses alert actions offline, using the copy saved on this device', async () => {
    go('#/console/alerts/ALR-NRG-FDR_MAKOLA');
    const { unmount } = render(<App />);
    await screen.findByRole('complementary', { name: 'Alert detail' });
    unmount();
    go('#/console/alerts/ALR-NRG-FDR_MAKOLA?state=offline');
    render(<App />);
    expect(await screen.findByText(/Figures are frozen/)).toBeInTheDocument();
    const drawer = await screen.findByRole('complementary', { name: 'Alert detail' });
    expect(within(drawer).getByRole('button', { name: 'Resolve' })).toBeDisabled();
  });

  it('opens an alert with its explanation', async () => {
    go('#/console/alerts/ALR-NRG-FDR_MAKOLA');
    render(<App />);
    const drawer = await screen.findByRole('complementary', { name: 'Alert detail' });
    expect(
      within(drawer).getByRole('heading', { name: 'Suspected unmetered load' }),
    ).toBeInTheDocument();
    expect(within(drawer).getByText('23.8 kW')).toBeInTheDocument();
  });

  it('logs an accepted green-time suggestion', async () => {
    go('#/console/traffic');
    render(<App />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Accept 66 s' }));
    expect(await screen.findByText(/now has 66 s of green/)).toBeInTheDocument();
    go('#/console/decisions');
    expect((await screen.findAllByText('Kwame Nkrumah Circle green 45 s → 66 s')).length).toBe(2);
  });

  it('says when no decisions match', async () => {
    go('#/console/decisions');
    render(<App />);
    const user = userEvent.setup();
    await screen.findByText('Send blocked drain report to AMA Waste');
    await user.type(screen.getByRole('textbox', { name: 'Search' }), 'zzz');
    expect(screen.getByText('No decisions match these filters')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.queryByText('No decisions match these filters')).not.toBeInTheDocument();
  });
});

describe('portal', () => {
  it('shows SDG 11 figures with how each is worked out', async () => {
    go('#/portal/sdg11');
    render(<App />);
    expect(await screen.findByText('86%')).toBeInTheDocument();
    expect(screen.getByText('Pilot data, simulated until the sensors go live')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'How each figure is worked out' }),
    ).toBeInTheDocument();
  });

  it('says when figures need a full month first', async () => {
    go('#/portal/sdg11?state=empty');
    render(<App />);
    expect((await screen.findAllByText('Not enough data yet')).length).toBe(6);
  });

  it('previews a dataset and explains how personal data was removed', async () => {
    go('#/portal/data/traffic-hourly');
    render(<App />);
    expect(
      await screen.findByRole('heading', { name: 'Traffic counts by hour' }),
    ).toBeInTheDocument();
    expect(await screen.findByText(/Preview, first 8 rows/)).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'How personal data was removed' }),
    ).toBeInTheDocument();
  });
});
