import 'reflect-metadata';
import { ToolDecorator as Tool, Widget, z } from '@nitrostack/core';
import type { ExecutionContext } from '@nitrostack/core';
import type { RecoveryService } from '../services/RecoveryService.js';
import { DisruptionTypeSchema } from '../types/domain.js';

export class RecoveryTools {
  constructor(private readonly recoveryService: RecoveryService) {}

  @Tool({
    name: 'analyze_disruption',
    title: 'Analyze Trip Disruption Impact',
    description:
      'Report or simulate a travel disruption on a trip segment and analyze downstream missed connections and delays.',
    inputSchema: z.object({
      tripId: z.string().min(1),
      segmentId: z.string().min(1),
      type: DisruptionTypeSchema,
      delayMinutes: z.number().nonnegative().optional(),
      reason: z.string().min(3),
    }),
  })
  async analyzeDisruption(
    input: {
      tripId: string;
      segmentId: string;
      type: 'flight_cancelled' | 'flight_delayed' | 'missed_connection' | 'rail_strike' | 'weather_hold';
      delayMinutes?: number;
      reason: string;
    },
    _ctx?: ExecutionContext
  ) {
    return this.recoveryService.reportAndAnalyzeDisruption(input);
  }

  @Tool({
    name: 'generate_recovery_plan',
    title: 'Generate SmartRoute Recovery Plan',
    description:
      'Generate ranked multi-modal recovery options (rail, flight, bus, mixed) for a disrupted trip. Renders the Recovery Plan MCP Widget.',
    inputSchema: z.object({
      tripId: z.string().min(1),
      disruptionId: z.string().optional(),
    }),
  })
  async generateRecoveryPlan(
    input: { tripId: string; disruptionId?: string },
    _ctx?: ExecutionContext
  ) {
    return this.recoveryService.generateRecoveryPlan(input.tripId, input.disruptionId);
  }

  @Tool({
    name: 'apply_recovery_plan',
    title: 'Apply Approved Recovery Plan',
    description:
      'Apply a selected recovery option to the trip itinerary. NEVER executes without explicitUserApproval=true.',
    inputSchema: z.object({
      planId: z.string().min(1),
      optionId: z.string().min(1),
      explicitUserApproval: z.boolean(),
      approvedBy: z.string().min(1),
    }),
  })
  async applyRecoveryPlan(
    input: {
      planId: string;
      optionId: string;
      explicitUserApproval: boolean;
      approvedBy: string;
    },
    _ctx?: ExecutionContext
  ) {
    return this.recoveryService.applyRecoveryPlan(input);
  }
}
