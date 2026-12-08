import 'reflect-metadata';
import { describe, it, expect, beforeEach } from 'vitest';
import { TripPivotRepository } from '../db/repository.js';
import {
  MockBusAdapter,
  MockFlightAdapter,
  MockTrainAdapter,
} from '../adapters/MockTransportAdapters.js';
import { FlightFareProviderAdapter } from '../adapters/ProviderAdapters.js';
import { TransportService } from '../services/TransportService.js';
import { RecoveryEngine } from '../recovery/RecoveryEngine.js';
import { BudgetService } from '../budget/BudgetService.js';

describe('SmartRoute Recovery Engine', () => {
  let repo: TripPivotRepository;
  let transport: TransportService;
  let engine: RecoveryEngine;
  let budget: BudgetService;

  beforeEach(() => {
    repo = new TripPivotRepository();
    transport = new TransportService(
      new MockFlightAdapter(),
      new FlightFareProviderAdapter({ enabled: false, timeoutMs: 1000, rateLimitPerMinute: 10 }),
      new MockTrainAdapter(),
      new MockBusAdapter()
    );
    engine = new RecoveryEngine(repo, transport);
    budget = new BudgetService(repo);
  });

  it('1. calculates delay impact on Bengaluru -> Goa flight', () => {
    const disruption = engine.checkTripDisruption({
      tripId: 'trip-blr-goa',
      itineraryItemId: 'item-blr-goi-flt',
      type: 'flight_delayed',
      delayMinutes: 120,
      reason: 'ATC congestion at BLR (DEMO)',
    });

    expect(disruption.severity).toBe('high');
    const impact = engine.calculateTripImpact('trip-blr-goa', disruption.id);
    expect(impact.estimatedDelayMinutes).toBe(120);
    expect(impact.affectedItems[0].impact).toBe('delayed_cascade');
  });

  it('2. handles cancelled transport and marks severity critical', () => {
    const disruption = engine.checkTripDisruption({
      tripId: 'trip-blr-goa',
      itineraryItemId: 'item-blr-goi-flt',
      type: 'flight_cancelled',
      reason: 'IndiGo 6E-512 cancelled due to weather (DEMO)',
    });

    expect(disruption.severity).toBe('critical');
    const impact = engine.calculateTripImpact('trip-blr-goa', disruption.id);
    expect(impact.affectedItems[0].impact).toBe('cancelled');
    expect(impact.downstreamNotes.some((n) => n.includes('DEMO DATA'))).toBe(true);
  });

  it('3. detects missed downstream connections', () => {
    const disruption = engine.checkTripDisruption({
      tripId: 'trip-blr-goa',
      itineraryItemId: 'item-blr-goi-flt',
      type: 'flight_delayed',
      delayMinutes: 90,
      reason: 'Late inbound aircraft (DEMO)',
    });

    const impact = engine.calculateTripImpact('trip-blr-goa', disruption.id);
    expect(impact.missedConnectionsCount).toBe(1);
    expect(impact.affectedItems[1].impact).toBe('missed_connection');
  });

  it('4. selects alternative route respecting traveler preferences and budget constraints', async () => {
    const alts = await engine.findAlternativeRoute({
      tripId: 'trip-blr-goa',
      itineraryItemId: 'item-blr-goi-flt',
      preferences: { preferredModes: ['train'], ecoPriority: true, maxTransfers: 0 },
      budget: { maxAdditionalCostUsd: 50 },
    });

    expect(alts.isDemo).toBe(true);
    expect(alts.options.length).toBeGreaterThan(0);
    const recommended = alts.options.find((o) => o.recommended)!;
    expect(recommended.replacementItems[0].mode).toBe('train');
    expect(recommended.totalNewCostUsd).toBeLessThanOrEqual(160);
  });

  it('5. computes budget impact of recovery cost and refund', () => {
    const impact = budget.calculateBudgetImpact({
      tripId: 'trip-blr-goa',
      additionalCostUsd: 95,
      refundUsd: 110,
    });
    expect(impact.netDeltaUsd).toBe(-15);
    expect(impact.wouldExceedBudget).toBe(false);
  });

  it('6. rebuilds itinerary with Trip Impact Graph and Before/After comparison', async () => {
    const disruption = engine.checkTripDisruption({
      tripId: 'trip-blr-goa',
      itineraryItemId: 'item-blr-goi-flt',
      type: 'flight_cancelled',
      reason: 'Weather cancellation (DEMO)',
    });

    const rebuilt = await engine.rebuildItinerary({
      tripId: 'trip-blr-goa',
      disruptionId: disruption.id,
    });

    expect(rebuilt.requiresUserApproval).toBe(true);
    expect(rebuilt.isDemo).toBe(true);
    expect(rebuilt.beforeAfter.beforeItems.length).toBe(2);
    expect(rebuilt.beforeAfter.afterItems.length).toBeGreaterThanOrEqual(2);
    expect(rebuilt.impactGraph.nodes.some((n) => n.kind === 'disrupted_event')).toBe(true);
    expect(rebuilt.impactGraph.nodes.some((n) => n.kind === 'affected_activity')).toBe(true);
    expect(rebuilt.impactGraph.nodes.some((n) => n.kind === 'affected_reservation')).toBe(true);
    expect(rebuilt.impactGraph.nodes.some((n) => n.kind === 'proposed_replacement')).toBe(true);
  });

  it('7. enforces explicit approval and supports plan rejection', async () => {
    const disruption = engine.checkTripDisruption({
      tripId: 'trip-blr-goa',
      itineraryItemId: 'item-blr-goi-flt',
      type: 'flight_cancelled',
      reason: 'Weather cancellation (DEMO)',
    });
    const rebuilt = await engine.rebuildItinerary({
      tripId: 'trip-blr-goa',
      disruptionId: disruption.id,
    });
    engine.saveRecoveryPlan(rebuilt.proposedPlan);

    // Reject without explicit approval
    expect(() =>
      engine.approveRecoveryPlan({
        planId: rebuilt.proposedPlan.id,
        optionId: rebuilt.proposedPlan.options[0].id,
        explicitUserApproval: false,
        approvedBy: 'Maya Chen',
      })
    ).toThrow(/APPROVAL_REQUIRED/);

    // Explicit rejection preserves original trip as disrupted/unmodified
    const rejected = engine.rejectRecoveryPlan(rebuilt.proposedPlan.id, 'Maya Chen');
    expect(rejected.status).toBe('rejected');

    // Explicit approval updates trip to recovered with demo disclaimer
    const approved = engine.approveRecoveryPlan({
      planId: rebuilt.proposedPlan.id,
      optionId: rebuilt.proposedPlan.options[0].id,
      explicitUserApproval: true,
      approvedBy: 'Maya Chen',
    });
    expect(approved.plan.status).toBe('approved');
    expect(approved.trip.status).toBe('recovered');
    expect(approved.demoDisclaimer).toContain('DEMO DATA');
  });
});
