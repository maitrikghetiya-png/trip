export type TransportMode = 'flight' | 'train' | 'bus' | 'mixed' | 'ferry';
export type SegmentStatus = 'scheduled' | 'delayed' | 'cancelled' | 'missed_connection' | 'recovered';
export type TripStatus = 'planned' | 'active' | 'disrupted' | 'recovered' | 'completed';
export type DisruptionType = 'flight_cancelled' | 'flight_delayed' | 'missed_connection' | 'rail_strike' | 'weather_hold';
export type ExpenseCategory = 'transport' | 'lodging' | 'food' | 'activities' | 'recovery_fee' | 'other';

export interface Segment {
  id: string;
  tripId: string;
  orderIndex: number;
  mode: TransportMode;
  provider: string;
  carrierCode: string;
  origin: string;
  destination: string;
  departureTime: string;
  arrivalTime: string;
  durationMinutes: number;
  costUsd: number;
  status: SegmentStatus;
  bookingRef?: string;
  isDemo: boolean;
  notes?: string;
}

export interface Trip {
  id: string;
  title: string;
  description: string;
  origin: string;
  destination: string;
  startDate: string;
  endDate: string;
  budgetUsd: number;
  currency: string;
  status: TripStatus;
  isDemo: boolean;
  originIata?: string;
  destinationIata?: string;
  originRailCode?: string;
  destinationRailCode?: string;
  createdAt: string;
  updatedAt: string;
  segments: Segment[];
}

export interface TransportLeg {
  mode: Exclude<TransportMode, 'mixed'>;
  provider: string;
  carrierCode: string;
  origin: string;
  destination: string;
  departureTime: string;
  arrivalTime: string;
  durationMinutes: number;
}

export interface TransportOption {
  id: string;
  mode: TransportMode;
  title: string;
  origin: string;
  destination: string;
  departureTime: string;
  arrivalTime: string;
  totalDurationMinutes: number;
  totalCostUsd: number;
  transfers: number;
  co2Kg: number;
  reliabilityScore: number;
  isDemo: boolean;
  providerLabel: string;
  dataStatus?: 'LIVE' | 'TEST' | 'CATALOG' | 'UNAVAILABLE';
  fareType?: 'confirmed' | 'indicative' | 'unavailable';
  fareInr?: number;
  fetchedAt?: string;
  bookingUrl?: string;
  seatsLeft?: number;
  legs: TransportLeg[];
  highlights: string[];
}

export interface ProviderStatusSummary {
  mode: string;
  source: string;
  status: string;
  count: number;
  fetchedAt: string;
  unavailableReason?: string;
}

export interface CoverageProviderStat {
  provider: string;
  live: number;
  zeroResults: number;
  unavailable: number;
  notConfigured: number;
  locationNotSupported: number;
}

export interface CoverageRouteRecord {
  origin: string;
  destination: string;
  date: string;
  testedAt: string;
  optionCount: number;
  outcome: 'LIVE_RESULTS' | 'NO_RESULTS' | 'BLOCKED';
  providers: ProviderStatusSummary[];
}

export interface RouteCoverageReport {
  generatedAt: string;
  dataset: {
    totalCities: number;
    withVerifiedAirport: number;
    withVerifiedRailway: number;
    withNeitherCode: number;
    statesCovered: string[];
    unionTerritoriesCovered: string[];
  };
  busPlease: {
    forwardableCities: number;
    note: string;
  };
  providerStats: CoverageProviderStat[];
  routesTested: number;
  routes: CoverageRouteRecord[];
  routesWithLiveResults: number;
  routesWithNoResults: number;
  routesBlocked: number;
  notes: string[];
}

export interface RouteComparisonPayload {
  widgetType: 'route-comparison';
  origin: string;
  destination: string;
  date: string;
  isDemo: boolean;
  demoNotice: string;
  comparedAt?: string;
  fastestOptionId: string;
  cheapestOptionId: string;
  lowestEmissionOptionId: string;
  recommendedOptionId: string;
  providerStatuses?: ProviderStatusSummary[];
  options: TransportOption[];
}

export interface Disruption {
  id: string;
  tripId: string;
  segmentId: string;
  type: DisruptionType;
  severity: 'low' | 'medium' | 'high' | 'critical';
  delayMinutes: number;
  reason: string;
  reportedAt: string;
  resolved: boolean;
}

export interface ImpactedSegment {
  segmentId: string;
  route: string;
  mode: TransportMode;
  originalDeparture: string;
  impact: 'cancelled' | 'missed_connection' | 'delayed_cascade' | 'unaffected';
  explanation: string;
}

export interface ImpactAnalysis {
  tripId: string;
  disruption: Disruption;
  severity: 'low' | 'medium' | 'high' | 'critical';
  affectedSegments: ImpactedSegment[];
  missedConnectionsCount: number;
  estimatedDelayMinutes: number;
  downstreamNotes: string[];
  summary: string;
}

export interface RecoveryOption {
  id: string;
  label: string;
  strategy: 'fastest' | 'cheapest' | 'balanced' | 'eco_rail';
  recommended: boolean;
  isDemo: boolean;
  providerLabel: string;
  dataStatus?: 'LIVE' | 'TEST' | 'CATALOG' | 'UNAVAILABLE';
  fareType?: 'confirmed' | 'indicative' | 'unavailable';
  fareInr?: number;
  fetchedAt?: string;
  bookingUrl?: string;
  replacementSegments: Omit<Segment, 'id' | 'tripId' | 'orderIndex'>[];
  totalNewCostUsd: number;
  costDeltaUsd: number;
  totalNewDurationMinutes: number;
  timeDeltaMinutes: number;
  reliabilityScore: number;
  co2SavedKg: number;
  rationale: string;
  tradeoffs: string[];
  votes: number;
}

export interface RecoveryPlanWidgetPayload {
  widgetType: 'recovery-plan';
  planId: string;
  tripId: string;
  tripTitle: string;
  status: 'pending_approval' | 'approved' | 'rejected';
  requiresExplicitApproval: boolean;
  isDemo: boolean;
  demoNotice: string;
  impactAnalysis: ImpactAnalysis;
  options: RecoveryOption[];
}

export interface Expense {
  id: string;
  tripId: string;
  category: ExpenseCategory;
  description: string;
  amountUsd: number;
  paidBy: string;
  createdAt: string;
}

export interface BudgetSummary {
  tripId: string;
  budgetUsd: number;
  plannedTransportUsd: number;
  originalTransportUsd: number;
  revisedTransportUsd: number;
  disruptionExtraCostUsd: number;
  spentUsd: number;
  remainingUsd: number;
  utilizationPercent: number;
  overBudget: boolean;
  byCategory: Record<ExpenseCategory, number>;
  expenses: Expense[];
}

export interface Collaborator {
  id: string;
  tripId: string;
  name: string;
  email: string;
  role: 'organizer' | 'traveler' | 'viewer';
  avatarColor: string;
  preferences?: string;
  joinedAt: string;
}

export interface GroupVoteOption {
  id: string;
  tripId: string;
  kind: 'transport' | 'activity';
  title: string;
  detail: string;
  voters: string[];
  votes: number;
}

export interface TripComment {
  id: string;
  tripId: string;
  authorName: string;
  message: string;
  recoveryOptionId?: string;
  createdAt: string;
}

export interface McpToolExecutionLog {
  id: string;
  toolName: string;
  args: Record<string, unknown>;
  status: 'success' | 'error';
  durationMs: number;
  timestamp: string;
  widgetType?: 'route-comparison' | 'recovery-plan';
}

export interface AssistantReply {
  message: string;
  discoveredToolsCount?: number;
  connectionArchitecture?: string;
  toolCalls: Array<{
    toolName: string;
    status?: 'success' | 'error';
    durationMs: number;
    summary: string;
  }>;
  widget?: {
    type: 'route-comparison' | 'recovery-plan';
    payload: RouteComparisonPayload | RecoveryPlanWidgetPayload;
  };
  usedModel: string;
}
