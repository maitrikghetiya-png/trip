import { randomUUID } from 'node:crypto';
import type { TripPivotRepository } from '../db/repository.js';
import type { TransportService } from './TransportService.js';
import type {
  Disruption,
  DisruptionType,
  ImpactAnalysis,
  ImpactedSegment,
  RecoveryOption,
  RecoveryPlan,
  RecoveryPlanWidgetPayload,
  Segment,
} from '../types/domain.js';

export interface ReportDisruptionInput {
  tripId: string;
  segmentId: string;
  type: DisruptionType;
  delayMinutes?: number;
  reason: string;
}

export interface ApplyRecoveryInput {
  planId: string;
  optionId: string;
  explicitUserApproval: boolean;
  approvedBy: string;
}

export class RecoveryService {
  constructor(
    private readonly repo: TripPivotRepository,
    private readonly transportService: TransportService
  ) {}

  async reportAndAnalyzeDisruption(input: ReportDisruptionInput): Promise<ImpactAnalysis> {
    const trip = this.repo.getTrip(input.tripId);
    if (!trip) {
      throw new Error(`Trip not found: ${input.tripId}`);
    }

    const segIdx = trip.segments.findIndex((s) => s.id === input.segmentId);
    if (segIdx === -1) {
      throw new Error(`Segment not found in trip: ${input.segmentId}`);
    }

    const targetSeg = trip.segments[segIdx];
    const delayMinutes =
      input.type === 'flight_cancelled' || input.type === 'rail_strike'
        ? input.delayMinutes ?? 240
        : input.delayMinutes ?? 120;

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
      segmentId: targetSeg.id,
      type: input.type,
      severity,
      delayMinutes,
      reason: input.reason,
      reportedAt: new Date().toISOString(),
      resolved: false,
    };

    // Update segment & trip status
    targetSeg.status =
      input.type === 'flight_cancelled'
        ? 'cancelled'
        : input.type === 'missed_connection'
          ? 'missed_connection'
          : 'delayed';
    trip.status = 'disrupted';

    const affectedSegments: ImpactedSegment[] = [];
    let missedConnectionsCount = 0;

    for (let i = 0; i < trip.segments.length; i++) {
      const seg = trip.segments[i];
      if (i < segIdx) {
        affectedSegments.push({
          segmentId: seg.id,
          route: `${seg.origin} → ${seg.destination}`,
          mode: seg.mode,
          originalDeparture: seg.departureTime,
          impact: 'unaffected',
          explanation: 'Completed or prior to disrupted segment.',
        });
      } else if (i === segIdx) {
        affectedSegments.push({
          segmentId: seg.id,
          route: `${seg.origin} → ${seg.destination}`,
          mode: seg.mode,
          originalDeparture: seg.departureTime,
          impact: input.type === 'flight_cancelled' ? 'cancelled' : 'delayed_cascade',
          explanation: `Primary disruption (${input.type.replace('_', ' ')}): ${input.reason}`,
        });
      } else {
        // Check downstream connection buffer
        const prevArrivalMs = new Date(targetSeg.arrivalTime).getTime() + delayMinutes * 60_000;
        const nextDepMs = new Date(seg.departureTime).getTime();
        const isMissed =
          input.type === 'flight_cancelled' ||
          input.type === 'rail_strike' ||
          prevArrivalMs > nextDepMs - 30 * 60_000;

        if (isMissed) {
          missedConnectionsCount++;
          seg.status = 'missed_connection';
          affectedSegments.push({
            segmentId: seg.id,
            route: `${seg.origin} → ${seg.destination}`,
            mode: seg.mode,
            originalDeparture: seg.departureTime,
            impact: 'missed_connection',
            explanation: `Downstream connection at risk due to ${delayMinutes}m disruption on ${targetSeg.carrierCode}.`,
          });
        } else {
          affectedSegments.push({
            segmentId: seg.id,
            route: `${seg.origin} → ${seg.destination}`,
            mode: seg.mode,
            originalDeparture: seg.departureTime,
            impact: 'unaffected',
            explanation: 'Sufficient buffer remains before departure.',
          });
        }
      }
    }

    await this.repo.saveTrip(trip);
    await this.repo.saveDisruption(disruption);

    const downstreamNotes = [
      missedConnectionsCount > 0
        ? `${missedConnectionsCount} downstream segment(s) may miss connection without rerouting.`
        : 'No downstream connections missed, but arrival buffer is reduced.',
      'Check-in / hotel arrival window should be notified if total delay exceeds 3 hours.',
      'No bookings or cancellations will be executed without your explicit approval.',
    ];

    return {
      tripId: trip.id,
      disruption,
      severity,
      affectedSegments,
      missedConnectionsCount,
      estimatedDelayMinutes: delayMinutes,
      downstreamNotes,
      summary: `${targetSeg.carrierCode} (${targetSeg.origin} → ${targetSeg.destination}) disrupted (${input.type.replace('_', ' ')}). ${missedConnectionsCount} downstream connection(s) impacted.`,
    };
  }

  async generateRecoveryPlan(
    tripId: string,
    disruptionId?: string
  ): Promise<RecoveryPlanWidgetPayload> {
    const trip = this.repo.getTrip(tripId);
    if (!trip) {
      throw new Error(`Trip not found: ${tripId}`);
    }

    const disruptions = this.repo.listDisruptions(tripId).filter((d) => !d.resolved);
    const disruption = disruptionId
      ? disruptions.find((d) => d.id === disruptionId)
      : disruptions[0];

    if (!disruption) {
      throw new Error('No active disruption found for this trip. Report or simulate a disruption first.');
    }

    const disruptedSeg = trip.segments.find((s) => s.id === disruption.segmentId);
    if (!disruptedSeg) {
      throw new Error(`Disrupted segment not found: ${disruption.segmentId}`);
    }

    const dateStr = disruptedSeg.departureTime.slice(0, 10) || trip.startDate;
    const { options: candidateRoutes } = await this.transportService.searchTransport({
      origin: disruptedSeg.origin,
      destination: disruptedSeg.destination,
      date: dateStr,
    });

    const recoveryOptions: RecoveryOption[] = candidateRoutes.map((route, idx) => {
      const replacementSegments: Omit<Segment, 'id' | 'tripId' | 'orderIndex'>[] = route.legs.map(
        (leg, legIdx) => ({
          mode: leg.mode,
          provider: leg.provider,
          carrierCode: leg.carrierCode,
          origin: leg.origin,
          destination: leg.destination,
          departureTime: leg.departureTime,
          arrivalTime: leg.arrivalTime,
          durationMinutes: leg.durationMinutes,
          costUsd:
            legIdx === 0
              ? Math.round((route.totalCostUsd / route.legs.length) * 100) / 100
              : Math.round((route.totalCostUsd / route.legs.length) * 100) / 100,
          status: 'recovered',
          bookingRef: `PROPOSED-${route.id.slice(-4).toUpperCase()}`,
          isDemo: true,
          notes: `SmartRoute recovery replacement for ${disruptedSeg.carrierCode}`,
        })
      );

      const costDeltaUsd = Math.round((route.totalCostUsd - disruptedSeg.costUsd) * 100) / 100;
      const timeDeltaMinutes = route.totalDurationMinutes - disruptedSeg.durationMinutes;

      let strategy: RecoveryOption['strategy'] = 'balanced';
      if (route.mode === 'flight') strategy = 'fastest';
      else if (route.mode === 'bus') strategy = 'cheapest';
      else if (route.mode === 'train') strategy = 'eco_rail';

      const co2SavedKg = Math.max(0, Math.round((95 - route.co2Kg) * 10) / 10);

      return {
        id: `rec-opt-${idx + 1}-${route.id}`,
        label: route.title,
        strategy,
        recommended: route.mode === 'train' || (idx === 0 && candidateRoutes.length === 1),
        isDemo: true,
        providerLabel: route.providerLabel,
        replacementSegments,
        totalNewCostUsd: route.totalCostUsd,
        costDeltaUsd,
        totalNewDurationMinutes: route.totalDurationMinutes,
        timeDeltaMinutes,
        reliabilityScore: route.reliabilityScore,
        co2SavedKg,
        rationale:
          route.mode === 'train'
            ? 'High-speed rail avoids airport disruption, preserves downstream connections, and cuts emissions.'
            : route.mode === 'mixed'
              ? 'Multi-modal rail + coach bypasses single-carrier bottleneck with strong schedule resilience.'
              : route.mode === 'bus'
                ? 'Lowest-cost recovery option with direct terminal-to-terminal service.'
                : 'Alternative air carrier to minimize total transit time.',
        tradeoffs: [
          costDeltaUsd > 0 ? `+$${costDeltaUsd} vs original fare` : `Saves $${Math.abs(costDeltaUsd)} vs original fare`,
          timeDeltaMinutes > 0
            ? `+${timeDeltaMinutes}m transit time`
            : `${Math.abs(timeDeltaMinutes)}m faster than original`,
          `${route.transfers} transfer(s)`,
        ],
        votes: 0,
      };
    });

    // Ensure exactly one option is marked recommended
    if (recoveryOptions.length > 0 && !recoveryOptions.some((o) => o.recommended)) {
      recoveryOptions[0].recommended = true;
    }

    const impactAnalysis: ImpactAnalysis = {
      tripId: trip.id,
      disruption,
      severity: disruption.severity,
      affectedSegments: trip.segments.map((s) => ({
        segmentId: s.id,
        route: `${s.origin} → ${s.destination}`,
        mode: s.mode,
        originalDeparture: s.departureTime,
        impact:
          s.id === disruptedSeg.id
            ? disruption.type === 'flight_cancelled'
              ? 'cancelled'
              : 'delayed_cascade'
            : s.status === 'missed_connection'
              ? 'missed_connection'
              : 'unaffected',
        explanation:
          s.id === disruptedSeg.id
            ? disruption.reason
            : s.status === 'missed_connection'
              ? 'Impacted downstream connection'
              : 'On schedule',
      })),
      missedConnectionsCount: trip.segments.filter((s) => s.status === 'missed_connection').length,
      estimatedDelayMinutes: disruption.delayMinutes,
      downstreamNotes: [
        'Explicit user approval is required before modifying the trip itinerary.',
        'All replacement schedules are DEMO DATA for hackathon evaluation.',
      ],
      summary: `SmartRoute generated ${recoveryOptions.length} multi-modal recovery options for ${disruptedSeg.origin} → ${disruptedSeg.destination}.`,
    };

    const plan: RecoveryPlan = {
      id: `plan-${randomUUID().slice(0, 8)}`,
      tripId: trip.id,
      disruptionId: disruption.id,
      createdAt: new Date().toISOString(),
      status: 'pending_approval',
      impactAnalysis,
      options: recoveryOptions,
    };

    await this.repo.saveRecoveryPlan(plan);

    return {
      widgetType: 'recovery-plan',
      planId: plan.id,
      tripId: trip.id,
      tripTitle: trip.title,
      status: plan.status,
      requiresExplicitApproval: true,
      isDemo: true,
      demoNotice: 'DEMO DATA: Proposed recovery routes require explicit user approval before applying.',
      impactAnalysis: plan.impactAnalysis,
      options: plan.options,
    };
  }

  async voteForOption(planId: string, optionId: string): Promise<RecoveryPlan> {
    const plan = this.repo.getRecoveryPlan(planId);
    if (!plan) {
      throw new Error(`Recovery plan not found: ${planId}`);
    }
    const option = plan.options.find((o) => o.id === optionId);
    if (!option) {
      throw new Error(`Recovery option not found: ${optionId}`);
    }
    option.votes += 1;
    return this.repo.saveRecoveryPlan(plan);
  }

  async applyRecoveryPlan(input: ApplyRecoveryInput): Promise<{
    plan: RecoveryPlan;
    trip: ReturnType<TripPivotRepository['getTrip']>;
    message: string;
  }> {
    if (!input.explicitUserApproval) {
      throw new Error(
        'APPROVAL_REQUIRED: Explicit user approval (explicitUserApproval=true) is required before modifying an itinerary or confirming a recovery plan.'
      );
    }

    const plan = this.repo.getRecoveryPlan(input.planId);
    if (!plan) {
      throw new Error(`Recovery plan not found: ${input.planId}`);
    }

    const chosenOption = plan.options.find((o) => o.id === input.optionId);
    if (!chosenOption) {
      throw new Error(`Recovery option not found: ${input.optionId}`);
    }

    const trip = this.repo.getTrip(plan.tripId);
    if (!trip) {
      throw new Error(`Trip not found: ${plan.tripId}`);
    }

    const disruptedIdx = trip.segments.findIndex(
      (s) => s.id === plan.impactAnalysis.disruption.segmentId
    );
    if (disruptedIdx === -1) {
      throw new Error('Disrupted segment no longer exists in trip');
    }

    const newSegments: Segment[] = chosenOption.replacementSegments.map((rs, idx) => ({
      ...rs,
      id: `seg-rec-${randomUUID().slice(0, 6)}-${idx}`,
      tripId: trip.id,
      orderIndex: disruptedIdx + idx,
      status: 'recovered',
    }));

    // Replace the disrupted segment with the approved recovery segment(s) and restore downstream segments
    const updatedSegments: Segment[] = [
      ...trip.segments.slice(0, disruptedIdx),
      ...newSegments,
      ...trip.segments.slice(disruptedIdx + 1).map((s) => ({
        ...s,
        status: s.status === 'missed_connection' ? ('scheduled' as const) : s.status,
      })),
    ];

    trip.segments = updatedSegments;
    trip.status = 'recovered';

    const disruption = this.repo
      .listDisruptions(trip.id)
      .find((d) => d.id === plan.disruptionId);
    if (disruption) {
      disruption.resolved = true;
      await this.repo.saveDisruption(disruption);
    }

    plan.status = 'approved';
    plan.selectedOptionId = chosenOption.id;
    plan.approvedBy = input.approvedBy;
    plan.approvedAt = new Date().toISOString();

    await this.repo.saveRecoveryPlan(plan);
    const savedTrip = await this.repo.saveTrip(trip);

    return {
      plan,
      trip: savedTrip,
      message: `Approved & applied "${chosenOption.label}" to "${savedTrip.title}".`,
    };
  }
}
