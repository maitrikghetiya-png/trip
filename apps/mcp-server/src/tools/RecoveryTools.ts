import 'reflect-metadata';
import { Inject, Injectable, ToolDecorator as Tool, Widget, z } from '@nitrostack/core';
import type { ExecutionContext } from '@nitrostack/core';
import {
  DisruptionSchema,
  ImpactAnalysisSchema,
  ItineraryItemSchema,
  RecoveryOptionSchema,
  RecoveryPlanSchema,
  ReportDisruptionInputSchema,
} from '@trippivot/shared';
import { RecoveryEngine } from '../recovery/RecoveryEngine.js';

@Injectable({ deps: [RecoveryEngine] })
export class RecoveryTools {
  constructor(@Inject(RecoveryEngine) private readonly recoveryEngine: RecoveryEngine) {}

  @Tool({
    name: 'check_trip_disruption',
    title: 'Check / Report Trip Disruption',
    description:
      'Record or check a travel disruption (cancellation, delay, missed connection, rail strike, weather hold) on a trip itinerary item.',
    inputSchema: ReportDisruptionInputSchema,
  })
  async checkTripDisruption(
    input: z.infer<typeof ReportDisruptionInputSchema>,
    ctx?: ExecutionContext
  ) {
    ctx?.logger?.info('Tool check_trip_disruption invoked', input);
    try {
      const disruption = this.recoveryEngine.checkTripDisruption(input);
      return DisruptionSchema.parse(disruption);
    } catch (err) {
      ctx?.logger?.error('check_trip_disruption failed', {
        error: err instanceof Error ? err.message : String(err),
      });
      throw err;
    }
  }

  @Tool({
    name: 'calculate_trip_impact',
    title: 'Calculate Trip Impact',
    description:
      'Analyze how a disruption cascades across downstream itinerary items, identifying missed connections and total delay.',
    inputSchema: z.object({
      tripId: z.string().min(1),
      disruptionId: z.string().optional(),
    }),
  })
  @Widget('trip-impact')
  async calculateTripImpact(
    input: { tripId: string; disruptionId?: string },
    ctx?: ExecutionContext
  ) {
    ctx?.logger?.info('Tool calculate_trip_impact invoked', input);
    try {
      const analysis = this.recoveryEngine.calculateTripImpact(input.tripId, input.disruptionId);
      return ImpactAnalysisSchema.parse(analysis);
    } catch (err) {
      ctx?.logger?.error('calculate_trip_impact failed', {
        error: err instanceof Error ? err.message : String(err),
      });
      throw err;
    }
  }

  @Tool({
    name: 'find_alternative_route',
    title: 'Find Alternative Multi-Modal Routes',
    description:
      'Search alternative flights, trains, and buses to replace a disrupted itinerary item (DEMO DATA, no booking).',
    inputSchema: z.object({
      tripId: z.string().min(1),
      itineraryItemId: z.string().min(1),
      maxPriceUsd: z.number().positive().optional(),
    }),
  })
  async findAlternativeRoute(
    input: { tripId: string; itineraryItemId: string; maxPriceUsd?: number },
    ctx?: ExecutionContext
  ) {
    ctx?.logger?.info('Tool find_alternative_route invoked', input);
    try {
      const result = await this.recoveryEngine.findAlternativeRoute(input);
      return result;
    } catch (err) {
      ctx?.logger?.error('find_alternative_route failed', {
        error: err instanceof Error ? err.message : String(err),
      });
      throw err;
    }
  }

  @Tool({
    name: 'rebuild_itinerary',
    title: 'Rebuild Proposed Revised Itinerary',
    description:
      'Build a proposed revised itinerary and recovery plan for a disrupted trip. Requires user approval before saving/applying.',
    inputSchema: z.object({
      tripId: z.string().min(1),
      disruptionId: z.string().optional(),
      selectedOptionId: z.string().optional(),
    }),
  })
  @Widget('recovery-plan')
  async rebuildItinerary(
    input: { tripId: string; disruptionId?: string; selectedOptionId?: string },
    ctx?: ExecutionContext
  ) {
    ctx?.logger?.info('Tool rebuild_itinerary invoked', input);
    try {
      const rebuilt = await this.recoveryEngine.rebuildItinerary(input);
      return rebuilt;
    } catch (err) {
      ctx?.logger?.error('rebuild_itinerary failed', {
        error: err instanceof Error ? err.message : String(err),
      });
      throw err;
    }
  }

  @Tool({
    name: 'save_recovery_plan',
    title: 'Save Recovery Plan',
    description:
      'Persist a proposed RecoveryPlan for user review or group voting. Never executes real bookings or payments.',
    inputSchema: z.object({
      plan: RecoveryPlanSchema,
    }),
  })
  async saveRecoveryPlan(
    input: { plan: z.infer<typeof RecoveryPlanSchema> },
    ctx?: ExecutionContext
  ) {
    ctx?.logger?.info('Tool save_recovery_plan invoked', { planId: input.plan.id });
    try {
      const saved = this.recoveryEngine.saveRecoveryPlan(input.plan);
      return RecoveryPlanSchema.parse(saved);
    } catch (err) {
      ctx?.logger?.error('save_recovery_plan failed', {
        error: err instanceof Error ? err.message : String(err),
      });
      throw err;
    }
  }
}
