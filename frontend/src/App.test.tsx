import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { smartCityApi } from './api/smartCityApi';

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

const mockedApi = vi.mocked(smartCityApi);

function seedMocks(): void {
  mockedApi.getBins.mockResolvedValue([
    {
      binId: 'BIN_MAKOLA_001',
      zoneId: 'MAKOLA',
      lat: 5.5476,
      lng: -0.2072,
      subscriberTier: 'commercial_247',
      fillPct: 91.5,
      fillVelocityPerHr: 6.2,
      hoursToFull: 0,
      batteryPct: 92,
      lastUpdatedUtc: '2026-12-09T12:00:00Z',
    },
    {
      binId: 'BIN_EAST_LEGON_001',
      zoneId: 'EAST_LEGON',
      lat: 5.6358,
      lng: -0.1614,
      subscriberTier: 'household_247',
      fillPct: 42.0,
      fillVelocityPerHr: 2.3,
      hoursToFull: 18.7,
      batteryPct: 96,
      lastUpdatedUtc: '2026-12-09T12:00:00Z',
    },
  ]);
  mockedApi.getDispatchPlan.mockResolvedValue({
    generatedAtUtc: '2026-12-09T12:00:00Z',
    totalBinsMonitored: 8,
    priorityStopsCount: 1,
    estimatedDistanceSavedPct: 31.5,
    stops: [
      {
        priorityRank: 1,
        binId: 'BIN_MAKOLA_001',
        zoneId: 'MAKOLA',
        lat: 5.5476,
        lng: -0.2072,
        fillPct: 91.5,
        corridorSpeedKmh: 21.0,
        priorityScore: 77.3,
      },
    ],
  });
  mockedApi.collectBin.mockResolvedValue({
    binId: 'BIN_MAKOLA_001',
    driverId: 'DRV_ACCRA_01',
    previousFillPct: 91.5,
    newFillPct: 5.0,
    collectedAtUtc: '2026-12-09T12:05:00Z',
  });
  mockedApi.getSubscriptions.mockResolvedValue([]);
  mockedApi.createSubscription.mockResolvedValue({
    subscriptionId: 'SUB-12345678',
    subscriberName: 'Ama Mensah',
    phoneNumber: '0244123456',
    zoneId: 'EAST_LEGON',
    tier: 'household_247',
    monthlyFeeGhs: 85,
    assignedBinId: 'BIN_EAST_LEGON_001',
    status: 'ACTIVE_24_7_MOCK_MOMO',
    createdAtUtc: '2026-12-09T12:05:00Z',
  });
  mockedApi.getTrafficStates.mockResolvedValue([
    {
      zoneId: 'CIRCLE',
      corridorName: 'Kwame Nkrumah Circle',
      estimatedVehicleCount: 112,
      estimatedSpeedKmh: 14.5,
      congestionLevel: 'SEVERE',
      recommendedGreenSplitSec: 66,
    },
  ]);
  mockedApi.getEnergyStates.mockResolvedValue([
    {
      feederId: 'FDR_MAKOLA',
      zoneId: 'MAKOLA',
      measuredKw: 13.2,
      estimatedKw: 23.8,
      estimatedVoltageV: 209.8,
      normalizedResidual: 4.92,
      lossOrFaultDetected: true,
    },
  ]);
  mockedApi.getSummary.mockResolvedValue({
    generatedAtUtc: '2026-12-09T12:00:00Z',
    activeSmartBins: 8,
    criticalBinsCount: 4,
    activeSubscriptions: 1,
    flaggedEnergyFeeders: 2,
    mostCongestedZone: 'CIRCLE',
    avgCorridorSpeedKmh: 32.1,
    estimatedGridLossPct: 17.8,
  });
}

describe('SmartCity Accra PWA', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    seedMocks();
  });

  it('renders Driver Dispatch queue and collects a bin', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByText('31.5%')).toBeInTheDocument();
    const collectBtn = await screen.findByRole('button', { name: /Mark Collected/i });
    await user.click(collectBtn);

    await waitFor(() => {
      expect(mockedApi.collectBin).toHaveBeenCalledWith('BIN_MAKOLA_001', 'DRV_ACCRA_01');
    });
  });

  it('activates a 24/7 Smart Bin subscription on the Subscriber tab', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /24\/7 Subscriber/i }));
    await user.type(screen.getByLabelText(/Full Name/i), 'Ama Mensah');
    await user.type(screen.getByLabelText(/MoMo Phone Number/i), '0244123456');
    await user.click(screen.getByRole('button', { name: /Activate 24\/7 Subscription/i }));

    expect(await screen.findByText(/24\/7 Smart Bin subscription activated/i)).toBeInTheDocument();
    expect(mockedApi.createSubscription).toHaveBeenCalledTimes(1);
  });

  it('displays Traffic Kalman and Energy WLS tables on the AMA Dashboard tab', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /AMA Dashboard/i }));
    expect(await screen.findByText('Kwame Nkrumah Circle')).toBeInTheDocument();
    expect(screen.getByText('FDR_MAKOLA')).toBeInTheDocument();
    expect(screen.getByText('LOSS / FAULT')).toBeInTheDocument();
  });

  it('displays Live IoT Telemetry & Alarms Monitor and acknowledges an alarm', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /Live IoT Monitor/i }));
    expect(await screen.findByText(/Feeder Voltage \(V\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Feeder Load Share/i)).toBeInTheDocument();

    const ackBtn = screen.getByRole('button', { name: /Acknowledge FDR_MAKOLA/i });
    await user.click(ackBtn);
    expect(screen.getByText(/Ack'd/i)).toBeInTheDocument();
  });

  it('shows offline banner when backend API is unreachable', async () => {
    mockedApi.getBins.mockRejectedValueOnce(new Error('network error'));
    render(<App />);

    expect(await screen.findByText(/Backend API unreachable/i)).toBeInTheDocument();
  });
});
