import { z } from 'zod';

// ============================================================================
// Core Enums & Primitives
// ============================================================================

export const TransportModeSchema = z.enum(['flight', 'train', 'bus', 'mixed', 'ferry']);
export type TransportMode = z.infer<typeof TransportModeSchema>;

export const TripStatusSchema = z.enum(['planned', 'active', 'disrupted', 'recovered', 'completed']);
export type TripStatus = z.infer<typeof TripStatusSchema>;

export const ItineraryItemStatusSchema = z.enum([
  'scheduled',
  'delayed',
  'cancelled',
  'missed_connection',
  'recovered',
]);
export type ItineraryItemStatus = z.infer<typeof ItineraryItemStatusSchema>;

export const DisruptionTypeSchema = z.enum([
  'flight_cancelled',
  'flight_delayed',
  'missed_connection',
  'rail_strike',
  'weather_hold',
]);
export type DisruptionType = z.infer<typeof DisruptionTypeSchema>;

export const SeveritySchema = z.enum(['low', 'medium', 'high', 'critical']);
export type Severity = z.infer<typeof SeveritySchema>;

export const ExpenseCategorySchema = z.enum([
  'transport',
  'lodging',
  'food',
  'activities',
  'recovery_fee',
  'other',
]);
export type ExpenseCategory = z.infer<typeof ExpenseCategorySchema>;

// ============================================================================
// 1. TransportOption
// ============================================================================

export const TransportLegSchema = z.object({
  mode: z.enum(['flight', 'train', 'bus', 'ferry']),
  provider: z.string().min(1),
  carrierCode: z.string().min(1),
  origin: z.string().min(1),
  destination: z.string().min(1),
  departureTime: z.string().min(8),
  arrivalTime: z.string().min(8),
  durationMinutes: z.number().int().positive(),
});
export type TransportLeg = z.infer<typeof TransportLegSchema>;

export const TransportOptionSchema = z.object({
  id: z.string().min(1),
  mode: TransportModeSchema,
  title: z.string().min(1),
  origin: z.string().min(1),
  destination: z.string().min(1),
  departureTime: z.string().min(8),
  arrivalTime: z.string().min(8),
  totalDurationMinutes: z.number().int().positive(),
  totalCostUsd: z.number().nonnegative(),
  transfers: z.number().int().nonnegative(),
  co2Kg: z.number().nonnegative(),
  reliabilityScore: z.number().min(0).max(100),
  isDemo: z.boolean(),
  providerLabel: z.string().min(1),
  dataStatus: z.enum(['LIVE', 'TEST', 'CATALOG', 'UNAVAILABLE']).optional(),
  fareType: z.enum(['confirmed', 'indicative', 'unavailable']).optional(),
  fareInr: z.number().nonnegative().optional(),
  fetchedAt: z.string().optional(),
  bookingUrl: z.string().optional(),
  seatsLeft: z.number().int().nonnegative().optional(),
  legs: z.array(TransportLegSchema).min(1),
  highlights: z.array(z.string()),
});
export type TransportOption = z.infer<typeof TransportOptionSchema>;

// ============================================================================
// 2. ItineraryItem
// ============================================================================

export const ItineraryItemSchema = z.object({
  id: z.string().min(1),
  tripId: z.string().min(1),
  orderIndex: z.number().int().nonnegative(),
  mode: TransportModeSchema,
  provider: z.string().min(1),
  carrierCode: z.string().min(1),
  origin: z.string().min(1),
  destination: z.string().min(1),
  departureTime: z.string().min(8),
  arrivalTime: z.string().min(8),
  durationMinutes: z.number().int().positive(),
  costUsd: z.number().nonnegative(),
  status: ItineraryItemStatusSchema,
  bookingRef: z.string().optional(),
  isDemo: z.boolean(),
  notes: z.string().optional(),
});
export type ItineraryItem = z.infer<typeof ItineraryItemSchema>;

// ============================================================================
// 3. Trip
// ============================================================================

export const TripSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(2),
  description: z.string().default(''),
  origin: z.string().min(2),
  destination: z.string().min(2),
  startDate: z.string().min(8),
  endDate: z.string().min(8),
  budgetUsd: z.number().nonnegative(),
  currency: z.string().default('USD'),
  status: TripStatusSchema,
  isDemo: z.boolean(),
  originIata: z.string().optional(),
  destinationIata: z.string().optional(),
  originRailCode: z.string().optional(),
  destinationRailCode: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
  items: z.array(ItineraryItemSchema),
});
export type Trip = z.infer<typeof TripSchema>;

// ============================================================================
// 4. Disruption
// ============================================================================

export const DisruptionSchema = z.object({
  id: z.string().min(1),
  tripId: z.string().min(1),
  itineraryItemId: z.string().min(1),
  type: DisruptionTypeSchema,
  severity: SeveritySchema,
  delayMinutes: z.number().int().nonnegative(),
  reason: z.string().min(3),
  reportedAt: z.string(),
  resolved: z.boolean(),
});
export type Disruption = z.infer<typeof DisruptionSchema>;

// ============================================================================
// 5. RecoveryPlan
// ============================================================================

export const ImpactedItemSchema = z.object({
  itineraryItemId: z.string().min(1),
  route: z.string(),
  mode: TransportModeSchema,
  originalDeparture: z.string(),
  impact: z.enum(['cancelled', 'missed_connection', 'delayed_cascade', 'unaffected']),
  explanation: z.string(),
});
export type ImpactedItem = z.infer<typeof ImpactedItemSchema>;

export const ImpactAnalysisSchema = z.object({
  tripId: z.string().min(1),
  disruption: DisruptionSchema,
  severity: SeveritySchema,
  affectedItems: z.array(ImpactedItemSchema),
  missedConnectionsCount: z.number().int().nonnegative(),
  estimatedDelayMinutes: z.number().int().nonnegative(),
  downstreamNotes: z.array(z.string()),
  summary: z.string(),
});
export type ImpactAnalysis = z.infer<typeof ImpactAnalysisSchema>;

export const RecoveryOptionSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  strategy: z.enum(['fastest', 'cheapest', 'balanced', 'eco_rail']),
  recommended: z.boolean(),
  isDemo: z.boolean(),
  providerLabel: z.string(),
  dataStatus: z.enum(['LIVE', 'TEST', 'CATALOG', 'UNAVAILABLE']).optional(),
  fareType: z.enum(['confirmed', 'indicative', 'unavailable']).optional(),
  fareInr: z.number().nonnegative().optional(),
  fetchedAt: z.string().optional(),
  bookingUrl: z.string().optional(),
  replacementItems: z.array(ItineraryItemSchema.omit({ id: true, tripId: true, orderIndex: true })),
  totalNewCostUsd: z.number().nonnegative(),
  costDeltaUsd: z.number(),
  totalNewDurationMinutes: z.number().int().positive(),
  timeDeltaMinutes: z.number().int(),
  reliabilityScore: z.number().min(0).max(100),
  co2SavedKg: z.number().nonnegative(),
  rationale: z.string(),
  tradeoffs: z.array(z.string()),
  votes: z.number().int().nonnegative(),
});
export type RecoveryOption = z.infer<typeof RecoveryOptionSchema>;

export const RecoveryPlanSchema = z.object({
  id: z.string().min(1),
  tripId: z.string().min(1),
  disruptionId: z.string().min(1),
  createdAt: z.string(),
  status: z.enum(['pending_approval', 'approved', 'rejected']),
  approvedBy: z.string().optional(),
  approvedAt: z.string().optional(),
  selectedOptionId: z.string().optional(),
  impactAnalysis: ImpactAnalysisSchema,
  options: z.array(RecoveryOptionSchema),
});
export type RecoveryPlan = z.infer<typeof RecoveryPlanSchema>;

// ============================================================================
// 6. Expense
// ============================================================================

export const ExpenseSchema = z.object({
  id: z.string().min(1),
  tripId: z.string().min(1),
  category: ExpenseCategorySchema,
  description: z.string().min(2),
  amountUsd: z.number().positive(),
  paidBy: z.string().min(1),
  createdAt: z.string(),
});
export type Expense = z.infer<typeof ExpenseSchema>;

// ============================================================================
// Shared Input Validation Schemas (used by Web forms, HTTP API, and MCP Tools)
// ============================================================================

export const CreateTripInputSchema = z.object({
  // Optional explicit id so the HTTP API can mirror a user trip into the live MCP engine.
  id: z.string().min(1).optional(),
  title: z.string().min(2),
  description: z.string().optional(),
  origin: z.string().min(2),
  destination: z.string().min(2),
  startDate: z.string().min(8),
  endDate: z.string().min(8),
  budgetUsd: z.number().nonnegative(),
  currency: z.string().default('USD'),
  // Real user trips must be flagged isDemo=false; demo/seed trips set true.
  isDemo: z.boolean().optional(),
  originIata: z.string().optional(),
  destinationIata: z.string().optional(),
  originRailCode: z.string().optional(),
  destinationRailCode: z.string().optional(),
});
export type CreateTripInput = z.infer<typeof CreateTripInputSchema>;

export const SearchTransportInputSchema = z.object({
  origin: z.string().min(2),
  destination: z.string().min(2),
  date: z.string().min(8),
  modes: z.array(TransportModeSchema).optional(),
  maxBudgetUsd: z.number().positive().optional(),
});
export type SearchTransportInput = z.infer<typeof SearchTransportInputSchema>;

export const ReportDisruptionInputSchema = z.object({
  tripId: z.string().min(1),
  itineraryItemId: z.string().min(1),
  type: DisruptionTypeSchema,
  delayMinutes: z.number().int().nonnegative().optional(),
  reason: z.string().min(3),
});
export type ReportDisruptionInput = z.infer<typeof ReportDisruptionInputSchema>;

export const ApplyRecoveryInputSchema = z.object({
  planId: z.string().min(1),
  optionId: z.string().min(1),
  explicitUserApproval: z.literal(true, {
    errorMap: () => ({
      message: 'Explicit user approval is required before modifying an itinerary.',
    }),
  }),
  approvedBy: z.string().min(1),
});
export type ApplyRecoveryInput = z.infer<typeof ApplyRecoveryInputSchema>;

export const AddExpenseInputSchema = z.object({
  tripId: z.string().min(1),
  category: ExpenseCategorySchema,
  description: z.string().min(2),
  amountUsd: z.number().positive(),
  paidBy: z.string().min(1),
});
export type AddExpenseInput = z.infer<typeof AddExpenseInputSchema>;
