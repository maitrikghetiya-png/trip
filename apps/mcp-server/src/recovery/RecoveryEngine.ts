import 'reflect-metadata';
import { Inject, Injectable } from '@nitrostack/core';
import { randomUUID } from 'node:crypto';
import type {
  Disruption,
  DisruptionType,
  ImpactAnalysis,
  ImpactedItem,
  ItineraryItem,
  RecoveryOption,
  RecoveryPlan,
  TransportMode,
} from '@trippivot/shared';
import { TripPivotRepository } from '../db/repository.js';
import { TransportService } from '../services/TransportService.js';

export interface TravelerPreferences {
  preferredModes?: TransportMode[];
  ecoPriority?: boolean;
  maxTransfers?: number;
}

export interface BudgetConstraints {
  maxAdditionalCostUsd?: number;
  tripBudgetUsd?: number;
}

export interface ImpactGraphNode {
  id: string;
  kind:
    | 'disrupted_event'
    | 'affected_transport'
    | 'affected_activity'
    | 'affected_reservation'
    | 'proposed_replacement';
  label: string;
  detail: string;
  status: 'critical' | 'warning' | 'proposed' | 'ok';
}

export interface ImpactGraphEdge {
  from: string;
  to: string;
  relation: 'triggers' | 'depends_on' | 'replaces';
}

export interface TripImpactGraph {
  nodes: ImpactGraphNode[];
  edges: ImpactGraphEdge[];
}

export interface BeforeAfterComparison {
  beforeItems: ItineraryItem[];
  afterItems: ItineraryItem[];
  beforeTotalDurationMinutes: number;
  afterTotalDurationMinutes: number;
  durationDeltaMinutes: number;
  beforeTotalCostUsd: number;
  afterTotalCostUsd: number;
  costDeltaUsd: number;
}

@Injectable({ deps: [TripPivotRepository, TransportService] })
export class RecoveryEngine {
  constructor(
    @Inject(TripPivotRepository) private readonly repo: TripPivotRepository,
    @Inject(TransportService) private readonly transportService: TransportService
  ) {}

  checkTripDisruption(input: {
    tripId: string;
    itineraryItemId: string;
    type: DisruptionType;
    delayMinutes?: number;
    reason: string;
  }): Disruption {
    const trip = this.repo.getTrip(input.tripId);
    if (!trip) {
      throw new Error(`Trip not found: ${input.tripId}`);
    }
    const item = trip.items.find((i) => i.id === input.itineraryItemId);
    if (!item) {
      throw new Error(`Itinerary item not found: ${input.itineraryItemId}`);
    }

    const delayMinutes =
      input.type === 'flight_cancelled' || input.type === 'rail_strike'
        ? input.delayMinutes ?? 240
        : input.delayMinutes ?? 90;

    const severity: Disruption['severity'] =
      input.type === 'flight_cancelled' || input.type === 'rail_strike'
        ? 'critical'
        : delayMinutes >= 120
          ? 'high'
          : delayMinutes >= 45
            ? 'medium'
            : 'low';

    const disruption: Disruption = {
      id: `dis-${randomUUID().slice(0, 8)}`,
      tripId: trip.id,
      itineraryItemId: item.id,
      type: input.type,
      severity,
      delayMinutes,
      reason: input.reason,
      reportedAt: new Date().toISOString(),
      resolved: false,
    };

    item.status =
      input.type === 'flight_cancelled'
        ? 'cancelled'
        : input.type === 'missed_connection'
          ? 'missed_connection'
          : 'delayed';
    trip.status = 'disrupted';

    this.repo.saveTrip(trip);
    return this.repo.saveDisruption(disruption);
  }

  calculateTripImpact(tripId: string, disruptionId?: string): ImpactAnalysis {
    const trip = this.repo.getTrip(tripId);
    if (!trip) {
      throw new Error(`Trip not found: ${tripId}`);
    }
    const disruptions = this.repo.listDisruptions(tripId);
    const disruption = disruptionId
      ? disruptions.find((d) => d.id === disruptionId)
      : disruptions[disruptions.length - 1];

    if (!disruption) {
      throw new Error(`No disruption recorded for trip: ${tripId}`);
    }

    const targetIdx = trip.items.findIndex((i) => i.id === disruption.itineraryItemId);
    if (targetIdx === -1) {
      throw new Error(`Disrupted item not found in itinerary: ${disruption.itineraryItemId}`);
    }

    const targetItem = trip.items[targetIdx];
    const affectedItems: ImpactedItem[] = [];
    let missedConnectionsCount = 0;

    for (let i = 0; i < trip.items.length; i++) {
      const item = trip.items[i];
      if (i < targetIdx) {
        affectedItems.push({
          itineraryItemId: item.id,
          route: `${item.origin} -> ${item.destination}`,
          mode: item.mode,
          originalDeparture: item.departureTime,
          impact: 'unaffected',
          explanation: 'Prior to disrupted leg.',
        });
      } else if (i === targetIdx) {
        affectedItems.push({
          itineraryItemId: item.id,
          route: `${item.origin} -> ${item.destination}`,
          mode: item.mode,
          originalDeparture: item.departureTime,
          impact: disruption.type === 'flight_cancelled' ? 'cancelled' : 'delayed_cascade',
          explanation: `${disruption.type.replace('_', ' ')}: ${disruption.reason}`,
        });
      } else {
        const delayedArrivalMs =
          new Date(targetItem.arrivalTime).getTime() + disruption.delayMinutes * 60_000;
        const nextDepartureMs = new Date(item.departureTime).getTime();
        const misses =
          disruption.type === 'flight_cancelled' ||
          disruption.type === 'rail_strike' ||
          delayedArrivalMs > nextDepartureMs - 30 * 60_000;

        if (misses) {
          missedConnectionsCount++;
          affectedItems.push({
            itineraryItemId: item.id,
            route: `${item.origin} -> ${item.destination}`,
            mode: item.mode,
            originalDeparture: item.departureTime,
            impact: 'missed_connection',
            explanation: `Downstream connection compromised by ${disruption.delayMinutes}m delay on ${targetItem.carrierCode}.`,
          });
        } else {
          affectedItems.push({
            itineraryItemId: item.id,
            route: `${item.origin} -> ${item.destination}`,
            mode: item.mode,
            originalDeparture: item.departureTime,
            impact: 'unaffected',
            explanation: 'Sufficient connection buffer remains.',
          });
        }
      }
    }

    return {
      tripId: trip.id,
      disruption,
      severity: disruption.severity,
      affectedItems,
      missedConnectionsCount,
      estimatedDelayMinutes: disruption.delayMinutes,
      downstreamNotes: [
        missedConnectionsCount > 0
          ? `${missedConnectionsCount} downstream leg(s) require rerouting or schedule adjustment.`
          : 'No downstream connections missed.',
        'DEMO DATA: Simulated disruption only. No real carrier booking was cancelled or modified.',
      ],
      summary: `${targetItem.carrierCode} (${targetItem.origin} -> ${targetItem.destination}) impacted; ${missedConnectionsCount} downstream connection(s) at risk.`,
    };
  }

  async findAlternativeRoute(input: {
    tripId: string;
    itineraryItemId: string;
    maxPriceUsd?: number;
    preferences?: TravelerPreferences;
    budget?: BudgetConstraints;
  }) {
    const trip = this.repo.getTrip(input.tripId);
    if (!trip) {
      throw new Error(`Trip not found: ${input.tripId}`);
    }
    const item = trip.items.find((i) => i.id === input.itineraryItemId);
    if (!item) {
      throw new Error(`Itinerary item not found: ${input.itineraryItemId}`);
    }

    const date = item.departureTime.slice(0, 10) || trip.startDate;
    const maxPrice =
      input.maxPriceUsd ??
      (input.budget?.maxAdditionalCostUsd !== undefined
        ? item.costUsd + input.budget.maxAdditionalCostUsd
        : undefined);

    const comparison = await this.transportService.compareTransportOptions({
      origin: item.origin,
      destination: item.destination,
      date,
      maxPriceUsd: maxPrice,
    });

    const prefs = input.preferences;
    const scored = comparison.entries
      .filter((e) =>
        prefs?.maxTransfers !== undefined ? e.transfers <= prefs.maxTransfers : true
      )
      .map((entry, idx) => {
        const opt = entry.option;
        const costDeltaUsd = Math.round((opt.totalCostUsd - item.costUsd) * 100) / 100;
        const timeDeltaMinutes = opt.totalDurationMinutes - item.durationMinutes;

        let score = opt.reliabilityScore * 1.2 - opt.totalCostUsd * 0.2 - opt.totalDurationMinutes * 0.08;
        if (prefs?.preferredModes?.includes(opt.mode)) score += 35;
        if (prefs?.ecoPriority && opt.mode === 'train') score += 25;
        if (opt.transfers === 0) score += 15;

        return {
          score,
          option: {
            id: `rec-opt-${idx + 1}-${opt.id}`,
            label: opt.title,
            strategy:
              opt.mode === 'train'
                ? ('eco_rail' as const)
                : opt.mode === 'flight'
                  ? ('fastest' as const)
                  : opt.mode === 'bus'
                    ? ('cheapest' as const)
                    : ('balanced' as const),
            recommended: false,
            isDemo: entry.isDemo,
            providerLabel: entry.source,
            dataStatus: opt.dataStatus ?? (entry.isDemo ? 'TEST' : 'LIVE'),
            fareType: opt.fareType ?? 'indicative',
            fareInr: opt.fareInr,
            fetchedAt: opt.fetchedAt ?? entry.dataFreshness,
            bookingUrl: opt.bookingUrl,
            replacementItems: opt.legs.map((leg) => ({
              mode: leg.mode,
              provider: leg.provider,
              carrierCode: leg.carrierCode,
              origin: leg.origin,
              destination: leg.destination,
              departureTime: leg.departureTime,
              arrivalTime: leg.arrivalTime,
              durationMinutes: leg.durationMinutes,
              costUsd: Math.round((opt.totalCostUsd / opt.legs.length) * 100) / 100,
              status: 'recovered' as const,
              bookingRef: `PROPOSED-${opt.id.slice(-4).toUpperCase()}`,
              isDemo: entry.isDemo,
              notes: `Proposed SmartRoute replacement for ${item.carrierCode} via ${entry.source} (approval required; no booking made)`,
            })),
            totalNewCostUsd: opt.totalCostUsd,
            costDeltaUsd,
            totalNewDurationMinutes: opt.totalDurationMinutes,
            timeDeltaMinutes,
            reliabilityScore: opt.reliabilityScore,
            co2SavedKg: Math.max(0, Math.round((95 - opt.co2Kg) * 10) / 10),
            rationale: prefs?.preferredModes?.includes(opt.mode)
              ? `Matches traveler preference (${opt.mode}) with ${opt.reliabilityScore}% reliability and ${opt.transfers} transfer(s).`
              : opt.mode === 'train'
                ? 'Rail alternative avoids airport disruption, cuts CO2, and preserves downstream connections.'
                : opt.mode === 'bus'
                  ? 'Ground coach alternative with direct booking link.'
                  : 'Alternative air routing minimizing transit duration.',
            tradeoffs: [
              opt.fareType === 'unavailable'
                ? 'Fare unavailable from schedule API'
                : costDeltaUsd >= 0
                  ? `+$${costDeltaUsd} vs original`
                  : `-$${Math.abs(costDeltaUsd)} savings`,
              timeDeltaMinutes >= 0
                ? `+${timeDeltaMinutes}m transit time`
                : `${Math.abs(timeDeltaMinutes)}m faster`,
              `${opt.transfers} transfer(s)`,
            ],
            votes: 0,
          } satisfies RecoveryOption,
        };
      })
      .sort((a, b) => b.score - a.score);

    const options = scored.map((s, idx) => ({
      ...s.option,
      recommended: idx === 0,
    }));

    return {
      tripId: trip.id,
      disruptedItemId: item.id,
      isDemo: comparison.isDemo,
      demoNotice: comparison.demoNotice,
      providerStatuses: comparison.providerStatuses,
      options,
    };
  }

  buildTripImpactGraph(
    impact: ImpactAnalysis,
    proposedOption?: RecoveryOption
  ): TripImpactGraph {
    const nodes: ImpactGraphNode[] = [];
    const edges: ImpactGraphEdge[] = [];

    const eventNodeId = `node-event-${impact.disruption.id}`;
    nodes.push({
      id: eventNodeId,
      kind: 'disrupted_event',
      label: impact.disruption.type.replace('_', ' ').toUpperCase(),
      detail: impact.disruption.reason,
      status: 'critical',
    });

    for (const seg of impact.affectedItems) {
      if (seg.impact === 'unaffected') continue;
      const segNodeId = `node-seg-${seg.itineraryItemId}`;
      nodes.push({
        id: segNodeId,
        kind: 'affected_transport',
        label: seg.route,
        detail: seg.explanation,
        status: seg.impact === 'cancelled' ? 'critical' : 'warning',
      });
      edges.push({ from: eventNodeId, to: segNodeId, relation: 'triggers' });
    }

    if (impact.missedConnectionsCount > 0) {
      const actId = `node-act-${impact.tripId}`;
      const resId = `node-res-${impact.tripId}`;
      nodes.push({
        id: actId,
        kind: 'affected_activity',
        label: 'Downstream Arrival & Activity',
        detail: `Delayed by ~${impact.estimatedDelayMinutes}m unless rerouted`,
        status: 'warning',
      });
      nodes.push({
        id: resId,
        kind: 'affected_reservation',
        label: 'Hotel Check-in / Transfer Reservation',
        detail: 'Notify property or apply SmartRoute recovery to protect check-in window',
        status: 'warning',
      });
      edges.push({ from: eventNodeId, to: actId, relation: 'depends_on' });
      edges.push({ from: actId, to: resId, relation: 'depends_on' });
    }

    if (proposedOption) {
      const repId = `node-rep-${proposedOption.id}`;
      nodes.push({
        id: repId,
        kind: 'proposed_replacement',
        label: proposedOption.label,
        detail: `$${proposedOption.totalNewCostUsd} · ${proposedOption.totalNewDurationMinutes}m (Proposed DEMO)`,
        status: 'proposed',
      });
      edges.push({
        from: repId,
        to: `node-seg-${impact.disruption.itineraryItemId}`,
        relation: 'replaces',
      });
    }

    return { nodes, edges };
  }

  async rebuildItinerary(input: {
    tripId: string;
    disruptionId?: string;
    selectedOptionId?: string;
    preferences?: TravelerPreferences;
    budget?: BudgetConstraints;
  }): Promise<{
    proposedPlan: RecoveryPlan;
    revisedItems: ItineraryItem[];
    beforeAfter: BeforeAfterComparison;
    impactGraph: TripImpactGraph;
    recommendationReason: string;
    requiresUserApproval: boolean;
    isDemo: boolean;
  }> {
    const trip = this.repo.getTrip(input.tripId);
    if (!trip) {
      throw new Error(`Trip not found: ${input.tripId}`);
    }
    const impact = this.calculateTripImpact(input.tripId, input.disruptionId);
    const alts = await this.findAlternativeRoute({
      tripId: trip.id,
      itineraryItemId: impact.disruption.itineraryItemId,
      preferences: input.preferences,
      budget: input.budget,
    });

    const chosen =
      (input.selectedOptionId
        ? alts.options.find((o) => o.id === input.selectedOptionId)
        : undefined) ??
      alts.options.find((o) => o.recommended) ??
      alts.options[0];

    if (!chosen) {
      throw new Error('No alternative routes found to rebuild itinerary.');
    }

    const targetIdx = trip.items.findIndex((i) => i.id === impact.disruption.itineraryItemId);
    const replacementItems: ItineraryItem[] = chosen.replacementItems.map((ri, idx) => ({
      ...ri,
      id: `item-proposed-${randomUUID().slice(0, 6)}-${idx}`,
      tripId: trip.id,
      orderIndex: targetIdx + idx,
    }));

    const revisedItems: ItineraryItem[] = [
      ...trip.items.slice(0, targetIdx),
      ...replacementItems,
      ...trip.items.slice(targetIdx + 1).map((item) => ({
        ...item,
        status: item.status === 'missed_connection' ? ('scheduled' as const) : item.status,
      })),
    ].map((item, idx) => ({ ...item, orderIndex: idx }));

    const beforeDur = trip.items.reduce((a, i) => a + i.durationMinutes, 0);
    const afterDur = revisedItems.reduce((a, i) => a + i.durationMinutes, 0);
    const beforeCost = trip.items.reduce((a, i) => a + i.costUsd, 0);
    const afterCost = revisedItems.reduce((a, i) => a + i.costUsd, 0);

    const proposedPlan: RecoveryPlan = {
      id: `plan-${randomUUID().slice(0, 8)}`,
      tripId: trip.id,
      disruptionId: impact.disruption.id,
      createdAt: new Date().toISOString(),
      status: 'pending_approval',
      selectedOptionId: chosen.id,
      impactAnalysis: impact,
      options: alts.options,
    };

    const impactGraph = this.buildTripImpactGraph(impact, chosen);

    return {
      proposedPlan,
      revisedItems,
      beforeAfter: {
        beforeItems: trip.items,
        afterItems: revisedItems,
        beforeTotalDurationMinutes: beforeDur,
        afterTotalDurationMinutes: afterDur,
        durationDeltaMinutes: afterDur - beforeDur,
        beforeTotalCostUsd: Math.round(beforeCost * 100) / 100,
        afterTotalCostUsd: Math.round(afterCost * 100) / 100,
        costDeltaUsd: Math.round((afterCost - beforeCost) * 100) / 100,
      },
      impactGraph,
      recommendationReason: chosen.rationale,
      requiresUserApproval: true,
      isDemo: true,
    };
  }

  saveRecoveryPlan(plan: RecoveryPlan): RecoveryPlan {
    return this.repo.saveRecoveryPlan(plan);
  }

  approveRecoveryPlan(input: {
    planId: string;
    optionId: string;
    explicitUserApproval: boolean;
    approvedBy: string;
  }) {
    if (!input.explicitUserApproval) {
      throw new Error(
        'APPROVAL_REQUIRED: Explicit user approval is required before applying a recovery plan.'
      );
    }
    const plan = this.repo.getRecoveryPlan(input.planId);
    if (!plan) throw new Error(`Recovery plan not found: ${input.planId}`);

    const chosen = plan.options.find((o) => o.id === input.optionId);
    if (!chosen) throw new Error(`Recovery option not found: ${input.optionId}`);

    const trip = this.repo.getTrip(plan.tripId);
    if (!trip) throw new Error(`Trip not found: ${plan.tripId}`);

    const targetIdx = trip.items.findIndex(
      (i) => i.id === plan.impactAnalysis.disruption.itineraryItemId
    );
    if (targetIdx === -1) throw new Error('Disrupted item no longer in itinerary');

    const newItems: ItineraryItem[] = chosen.replacementItems.map((ri, idx) => ({
      ...ri,
      id: `item-rec-${randomUUID().slice(0, 6)}-${idx}`,
      tripId: trip.id,
      orderIndex: targetIdx + idx,
      status: 'recovered',
    }));

    trip.items = [
      ...trip.items.slice(0, targetIdx),
      ...newItems,
      ...trip.items.slice(targetIdx + 1).map((item) => ({
        ...item,
        status: item.status === 'missed_connection' ? ('scheduled' as const) : item.status,
      })),
    ].map((item, idx) => ({ ...item, orderIndex: idx }));
    trip.status = 'recovered';

    plan.status = 'approved';
    plan.selectedOptionId = chosen.id;
    plan.approvedBy = input.approvedBy;
    plan.approvedAt = new Date().toISOString();

    this.repo.saveRecoveryPlan(plan);
    const savedTrip = this.repo.saveTrip(trip);

    return {
      plan,
      trip: savedTrip,
      demoDisclaimer:
        'DEMO DATA: Itinerary updated in TripPivot demo workspace only. No real carrier booking was cancelled or charged.',
    };
  }

  rejectRecoveryPlan(planId: string, rejectedBy: string) {
    const plan = this.repo.getRecoveryPlan(planId);
    if (!plan) throw new Error(`Recovery plan not found: ${planId}`);
    plan.status = 'rejected';
    plan.approvedBy = rejectedBy;
    plan.approvedAt = new Date().toISOString();
    return this.repo.saveRecoveryPlan(plan);
  }
}
