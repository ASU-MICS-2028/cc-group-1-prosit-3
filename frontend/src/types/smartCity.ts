export interface SmartBin {
  binId: string;
  zoneId: string;
  lat: number;
  lng: number;
  subscriberTier: string;
  fillPct: number;
  fillVelocityPerHr: number;
  hoursToFull: number;
  batteryPct: number;
  lastUpdatedUtc: string;
}

export interface DispatchStop {
  priorityRank: number;
  binId: string;
  zoneId: string;
  lat: number;
  lng: number;
  fillPct: number;
  corridorSpeedKmh: number;
  priorityScore: number;
}

export interface DispatchPlan {
  generatedAtUtc: string;
  totalBinsMonitored: number;
  priorityStopsCount: number;
  estimatedDistanceSavedPct: number;
  stops: DispatchStop[];
}

export interface CollectBinResponse {
  binId: string;
  driverId: string;
  previousFillPct: number;
  newFillPct: number;
  collectedAtUtc: string;
}

export interface CreateSubscriptionPayload {
  subscriberName: string;
  phoneNumber: string;
  zoneId: string;
  tier: 'basic' | 'household_247' | 'commercial_247';
  paymentMethod: string;
}

export interface SubscriptionRecord {
  subscriptionId: string;
  subscriberName: string;
  phoneNumber: string;
  zoneId: string;
  tier: string;
  monthlyFeeGhs: number;
  assignedBinId: string;
  status: string;
  createdAtUtc: string;
}

export interface TrafficCorridorState {
  zoneId: string;
  corridorName: string;
  estimatedVehicleCount: number;
  estimatedSpeedKmh: number;
  congestionLevel: 'SEVERE' | 'HIGH' | 'MODERATE' | 'FREE_FLOW';
  recommendedGreenSplitSec: number;
}

export interface EnergyFeederState {
  feederId: string;
  zoneId: string;
  measuredKw: number;
  estimatedKw: number;
  estimatedVoltageV: number;
  normalizedResidual: number;
  lossOrFaultDetected: boolean;
}

export interface SmartCitySummary {
  generatedAtUtc: string;
  activeSmartBins: number;
  criticalBinsCount: number;
  activeSubscriptions: number;
  flaggedEnergyFeeders: number;
  mostCongestedZone: string;
  avgCorridorSpeedKmh: number;
  estimatedGridLossPct: number;
}
