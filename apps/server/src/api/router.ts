import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import type { AppServices } from '../mcp/container.js';
import type { McpRuntime } from '../mcp/app.js';
import type { AssistantService } from '../services/AssistantService.js';
import type { McpAgentService } from '../services/McpAgentService.js';
import { GeminiAssistantService, GeminiConfigError } from '../services/GeminiAssistantService.js';
import { RouteCoverageService } from '../services/RouteCoverageService.js';
import {
  DisruptionTypeSchema,
  ExpenseCategorySchema,
  TransportModeSchema,
  type Trip,
} from '../types/domain.js';

export function createApiRouter(
  services: AppServices,
  mcp: McpRuntime,
  assistant: AssistantService | McpAgentService,
  geminiAssistant?: GeminiAssistantService
): Router {
  const router = Router();

  // The live transport providers (flights/fares/trains/buses) and the SmartRoute
  // recovery engine live in the standalone apps/mcp-server process. User-created
  // trips must be mirrored there so SmartRoute can analyse and recover a real trip
  // (never the seeded demo trips). Mirroring is best-effort and never demo data.
  const canCallLiveEngine = 'callMcpTool' in assistant;
  const liveEngine = canCallLiveEngine ? (assistant as McpAgentService) : null;

  // Runtime route-coverage tracker for the developer dashboard. It records the
  // real provider outcomes of every SmartRoute comparison served below.
  const coverage = new RouteCoverageService();

  async function mirrorTripToLiveEngine(trip: Trip): Promise<void> {
    if (!liveEngine) return;
    try {
      await liveEngine.callMcpTool('create_trip', {
        id: trip.id,
        title: trip.title,
        description: trip.description,
        origin: trip.origin,
        destination: trip.destination,
        startDate: trip.startDate,
        endDate: trip.endDate,
        budgetUsd: trip.budgetUsd,
        currency: trip.currency,
        isDemo: trip.isDemo,
        originIata: trip.originIata,
        destinationIata: trip.destinationIata,
        originRailCode: trip.originRailCode,
        destinationRailCode: trip.destinationRailCode,
      });
    } catch (err) {
      // Trip may already exist in the live engine (idempotent mirror); log and continue.
      console.warn(
        JSON.stringify({
          level: 'warn',
          message: 'mirrorTripToLiveEngine failed',
          tripId: trip.id,
          error: err instanceof Error ? err.message : String(err),
        })
      );
    }
  }

  async function mirrorItineraryToLiveEngine(trip: Trip): Promise<void> {
    if (!liveEngine) return;
    try {
      await liveEngine.callMcpTool('update_trip_itinerary', {
        tripId: trip.id,
        items: trip.segments.map((s) => ({
          id: s.id,
          mode: s.mode,
          provider: s.provider,
          carrierCode: s.carrierCode,
          origin: s.origin,
          destination: s.destination,
          departureTime: s.departureTime,
          arrivalTime: s.arrivalTime,
          durationMinutes: Math.max(1, Math.round(s.durationMinutes)),
          costUsd: s.costUsd,
          status: s.status,
          isDemo: s.isDemo,
          ...(s.bookingRef ? { bookingRef: s.bookingRef } : {}),
          ...(s.notes ? { notes: s.notes } : {}),
        })),
      });
    } catch (err) {
      console.warn(
        JSON.stringify({
          level: 'warn',
          message: 'mirrorItineraryToLiveEngine failed',
          tripId: trip.id,
          error: err instanceof Error ? err.message : String(err),
        })
      );
    }
  }

  // The standalone live engine keeps its trips in memory, so its copy is lost
  // whenever the API process restarts. Before a live SmartRoute analysis we
  // re-mirror the persisted trip (and its itinerary) so recovery works for saved
  // PostgreSQL trips, not only for trips created in the current process.
  async function ensureTripMirroredToLiveEngine(tripId: string): Promise<void> {
    if (!liveEngine) return;
    const trip = services.repo.getTrip(tripId);
    if (!trip) return;
    await mirrorTripToLiveEngine(trip);
    await mirrorItineraryToLiveEngine(trip);
  }

  router.get('/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'trippivot-smartroute',
      storage: services.repo.getStorageStatus(),
      mcpToolsCount: mcp.listToolCatalog().length,
      demoMode: true,
    });
  });

  // --- MCP Inspection & Invocation ---
  router.get('/mcp/tools', (_req: Request, res: Response) => {
    res.json({
      serverName: 'trippivot-smartroute-mcp',
      framework: 'NitroStack (@nitrostack/core)',
      tools: mcp.listToolCatalog(),
      logs: services.repo.listMcpLogs(),
    });
  });

  router.post('/mcp/invoke', async (req: Request, res: Response) => {
    try {
      const schema = z.object({
        toolName: z.string().min(1),
        args: z.record(z.unknown()).default({}),
      });
      const { toolName, args } = schema.parse(req.body);
      const output = await mcp.invokeTool(toolName, args);
      res.json(output);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'MCP invocation failed' });
    }
  });

  // --- Trips & Segments ---
  router.get('/trips', (_req: Request, res: Response) => {
    res.json({ trips: services.tripService.listTrips() });
  });

  router.get('/trips/:tripId', (req: Request, res: Response) => {
    try {
      const trip = services.tripService.getTrip(String(req.params.tripId));
      res.json({
        trip,
        disruptions: services.repo.listDisruptions(trip.id),
        recoveryPlans: services.repo.listRecoveryPlans(trip.id),
      });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Trip not found' });
    }
  });

  router.post('/trips', async (req: Request, res: Response) => {
    try {
      const schema = z.object({
        title: z.string().min(2),
        description: z.string().optional(),
        origin: z.string().min(2),
        destination: z.string().min(2),
        startDate: z.string().min(8),
        endDate: z.string().min(8),
        budgetUsd: z.number().nonnegative(),
        originIata: z.string().optional(),
        destinationIata: z.string().optional(),
        originRailCode: z.string().optional(),
        destinationRailCode: z.string().optional(),
      });
      const input = schema.parse(req.body);
      const result = await mcp.invokeTool('create_trip', input);
      const trip = result.result as Trip;
      // Mirror the real user trip into the live MCP engine before returning.
      await mirrorTripToLiveEngine(trip);
      res.status(201).json({ trip });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid trip input' });
    }
  });

  router.post('/trips/:tripId/segments', async (req: Request, res: Response) => {
    try {
      const schema = z.object({
        mode: TransportModeSchema,
        provider: z.string().min(1),
        carrierCode: z.string().min(1),
        origin: z.string().min(1),
        destination: z.string().min(1),
        departureTime: z.string().min(8),
        arrivalTime: z.string().min(8),
        durationMinutes: z.number().positive(),
        costUsd: z.number().nonnegative(),
        notes: z.string().optional(),
      });
      const body = schema.parse(req.body);
      const result = await mcp.invokeTool('add_segment', {
        ...body,
        tripId: String(req.params.tripId),
      });
      const trip = result.result as Trip;
      await mirrorItineraryToLiveEngine(trip);
      res.status(201).json({ trip });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid segment input' });
    }
  });

  router.delete('/trips/:tripId/segments/:segmentId', async (req: Request, res: Response) => {
    try {
      const trip = await services.tripService.removeSegment(
        String(req.params.tripId),
        String(req.params.segmentId)
      );
      await mirrorItineraryToLiveEngine(trip);
      res.json({ trip });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Segment not found' });
    }
  });

  // --- Passenger Train Reference Catalog (Separate from Live Providers) ---
  router.get('/catalog/trains', async (req: Request, res: Response) => {
    try {
      const origin = req.query.origin ? String(req.query.origin) : undefined;
      const destination = req.query.destination ? String(req.query.destination) : undefined;
      const trainNumber = req.query.trainNumber ? String(req.query.trainNumber) : undefined;
      if ('callMcpTool' in assistant) {
        const data = await assistant.callMcpTool('lookup_train_catalog', {
          origin,
          destination,
          trainNumber,
          limit: 25,
        });
        res.json(data);
        return;
      }
      res.status(501).json({ error: 'MCP catalog client unavailable' });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Catalog lookup failed' });
    }
  });

  // --- Multi-Modal Transport Search & Comparison ---
  router.post('/transport/search', async (req: Request, res: Response) => {
    try {
      const schema = z.object({
        origin: z.string().min(2),
        destination: z.string().min(2),
        date: z.string().min(8),
        modes: z.array(TransportModeSchema).optional(),
        maxBudgetUsd: z.number().positive().optional(),
      });
      const input = schema.parse(req.body);
      const output = await mcp.invokeTool('search_transport', input);
      res.json(output.result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Search failed' });
    }
  });

  router.post('/transport/compare', async (req: Request, res: Response) => {
    try {
      const schema = z.object({
        origin: z.string().min(2),
        destination: z.string().min(2),
        date: z.string().min(8),
        modes: z.array(TransportModeSchema).optional(),
        maxBudgetUsd: z.number().positive().optional(),
      });
      const input = schema.parse(req.body);

      if ('callMcpTool' in assistant) {
        const report = (await assistant.callMcpTool('compare_transport_options', {
          origin: input.origin,
          destination: input.destination,
          date: input.date,
          modes: input.modes,
          maxPriceUsd: input.maxBudgetUsd,
        })) as {
          origin: string;
          destination: string;
          date: string;
          isDemo: boolean;
          demoNotice: string;
          comparedAt: string;
          cheapestOptionId: string;
          fastestOptionId: string;
          fewestTransfersOptionId: string;
          providerStatuses?: Array<{
            mode: string;
            source: string;
            status: string;
            count: number;
            fetchedAt: string;
            unavailableReason?: string;
          }>;
          entries: Array<{ option: Record<string, unknown> }>;
        };

        const options = (report.entries ?? []).map((e) => e.option);
        coverage.recordComparison(report);
        const payload = {
          widgetType: 'route-comparison' as const,
          origin: report.origin,
          destination: report.destination,
          date: report.date,
          isDemo: Boolean(report.isDemo),
          demoNotice: report.demoNotice,
          comparedAt: report.comparedAt,
          fastestOptionId: report.fastestOptionId,
          cheapestOptionId: report.cheapestOptionId,
          lowestEmissionOptionId: '',
          recommendedOptionId: report.fastestOptionId || report.cheapestOptionId || '',
          providerStatuses: report.providerStatuses ?? [],
          options,
        };
        res.json({
          result: payload,
          widget: { type: 'route-comparison', payload },
        });
        return;
      }

      const output = await mcp.invokeTool('compare_routes', input);
      res.json(output);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Comparison failed' });
    }
  });

  // --- Route Coverage (developer dashboard) ---
  // Reports the bundled dataset composition plus the real provider outcomes of
  // every comparison run in this session. Honest counts only — no invented
  // "percentage of India covered" figure.
  router.get('/coverage/routes', (_req: Request, res: Response) => {
    res.json(coverage.generateReport());
  });

  // --- SmartRoute Disruption & Recovery ---
  router.post('/recovery/smartroute', async (req: Request, res: Response) => {
    try {
      const schema = z.object({
        tripId: z.string().min(1),
        itineraryItemId: z.string().min(1),
        type: DisruptionTypeSchema,
        delayMinutes: z.number().nonnegative().optional(),
        reason: z.string().min(3),
      });
      const input = schema.parse(req.body);
      await ensureTripMirroredToLiveEngine(input.tripId);
      if ('runSmartRouteRecovery' in assistant) {
        const result = await assistant.runSmartRouteRecovery(input);
        if (result.plan) {
          const rawImpact = result.impactAnalysis as {
            disruption?: { id?: string; severity?: string };
          };
          const disruptionId = rawImpact?.disruption?.id ?? `dis-${result.plan.planId}`;
          const disruption = {
            id: disruptionId,
            tripId: input.tripId,
            segmentId: input.itineraryItemId,
            type: input.type,
            severity: (rawImpact?.disruption?.severity ?? 'critical') as
              | 'critical'
              | 'high'
              | 'medium'
              | 'low',
            delayMinutes: input.delayMinutes ?? 240,
            reason: input.reason,
            reportedAt: new Date().toISOString(),
            resolved: false,
          };
          // The live SmartRoute engine keeps its own disruption store, so the
          // disruption it reports is unknown to PostgreSQL. Persist that record
          // here first: recovery_plans.disruption_id is a foreign key to
          // disruptions(id), and without this row the plan insert fails the FK
          // (recovery_plans_disruption_id_fkey) and the plan is never persisted.
          await services.repo.saveDisruption(disruption);
          await services.repo.saveRecoveryPlan({
            id: result.plan.planId,
            tripId: result.plan.tripId,
            disruptionId,
            createdAt: new Date().toISOString(),
            status: 'pending_approval',
            impactAnalysis: {
              ...(result.impactAnalysis as Record<string, unknown>),
              disruption,
            } as never,
            options: result.plan.options as never,
          });
        }
        res.json(result);
        return;
      }
      res.status(501).json({ error: 'SmartRoute MCP agent not configured' });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'SmartRoute MCP failed' });
    }
  });

  router.post('/recovery/disrupt', async (req: Request, res: Response) => {
    try {
      const schema = z.object({
        tripId: z.string().min(1),
        segmentId: z.string().min(1),
        type: DisruptionTypeSchema,
        delayMinutes: z.number().nonnegative().optional(),
        reason: z.string().min(3),
      });
      const input = schema.parse(req.body);
      const analysisOut = await mcp.invokeTool('analyze_disruption', input);
      const planOut = await mcp.invokeTool('generate_recovery_plan', {
        tripId: input.tripId,
      });
      res.json({
        impactAnalysis: analysisOut.result,
        recoveryWidget: planOut.widget,
        plan: planOut.result,
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Disruption analysis failed' });
    }
  });

  router.post('/recovery/plan', async (req: Request, res: Response) => {
    try {
      const schema = z.object({
        tripId: z.string().min(1),
        disruptionId: z.string().optional(),
      });
      const input = schema.parse(req.body);
      const planOut = await mcp.invokeTool('generate_recovery_plan', input);
      res.json(planOut);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Plan generation failed' });
    }
  });

  router.post('/recovery/apply', async (req: Request, res: Response) => {
    try {
      const schema = z.object({
        planId: z.string().min(1),
        optionId: z.string().min(1),
        explicitUserApproval: z.boolean(),
        approvedBy: z.string().min(1),
      });
      const input = schema.parse(req.body);
      const out = await mcp.invokeTool('apply_recovery_plan', input);
      // Keep the live engine's copy of the itinerary in sync with the approved
      // (saved) trip so later SmartRoute recoveries operate on the new segments.
      const appliedTrip = (out.result as { trip?: Trip } | undefined)?.trip;
      if (appliedTrip) {
        await mirrorItineraryToLiveEngine(appliedTrip);
      }
      res.json(out.result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Recovery approval failed' });
    }
  });

  router.post('/recovery/vote', async (req: Request, res: Response) => {
    try {
      const schema = z.object({
        planId: z.string().min(1),
        optionId: z.string().min(1),
      });
      const input = schema.parse(req.body);
      const out = await mcp.invokeTool('vote_recovery_option', input);
      res.json({ plan: out.result });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Vote failed' });
    }
  });

  // --- Budget & Expenses ---
  router.get('/budget/:tripId', (req: Request, res: Response) => {
    try {
      const category = req.query.category ? ExpenseCategorySchema.parse(req.query.category) : undefined;
      const startDate = req.query.startDate ? String(req.query.startDate) : undefined;
      const endDate = req.query.endDate ? String(req.query.endDate) : undefined;
      const summary = services.budgetService.getBudgetSummary(String(req.params.tripId), {
        category,
        startDate,
        endDate,
      });
      res.json(summary);
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Budget not found' });
    }
  });

  router.patch('/budget/:tripId', async (req: Request, res: Response) => {
    try {
      const schema = z.object({ budgetUsd: z.number().nonnegative() });
      const { budgetUsd } = schema.parse(req.body);
      const trip = await services.budgetService.setTripBudget(String(req.params.tripId), budgetUsd);
      res.json({ trip, summary: services.budgetService.getBudgetSummary(trip.id) });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Budget update failed' });
    }
  });

  router.post('/budget/:tripId/expenses', async (req: Request, res: Response) => {
    try {
      const schema = z.object({
        category: ExpenseCategorySchema,
        description: z.string().min(2),
        amountUsd: z.number().positive(),
        paidBy: z.string().min(1),
        createdAt: z.string().optional(),
      });
      const body = schema.parse(req.body);
      const expense = await services.budgetService.addExpense({
        ...body,
        tripId: String(req.params.tripId),
      });
      res.status(201).json({ expense });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Expense failed' });
    }
  });

  router.patch('/budget/:tripId/expenses/:expenseId', async (req: Request, res: Response) => {
    try {
      const schema = z.object({
        category: ExpenseCategorySchema.optional(),
        description: z.string().min(2).optional(),
        amountUsd: z.number().positive().optional(),
        paidBy: z.string().min(1).optional(),
      });
      const body = schema.parse(req.body);
      const expense = await services.budgetService.updateExpense({
        ...body,
        tripId: String(req.params.tripId),
        expenseId: String(req.params.expenseId),
      });
      res.json({ expense });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Expense update failed' });
    }
  });

  // --- Group Collaboration ---
  router.get('/collaboration/:tripId', (req: Request, res: Response) => {
    try {
      const tripId = String(req.params.tripId);
      res.json({
        collaborators: services.collaborationService.listCollaborators(tripId),
        comments: services.collaborationService.listComments(tripId),
        voteOptions: services.collaborationService.listVoteOptions(tripId),
        finalApproval: services.collaborationService.getFinalApproval(tripId),
        demoCollaborationMode: true,
        demoNotice: 'DEMO MODE: Group members, votes, and approvals are stored locally for this hackathon session.',
      });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Trip not found' });
    }
  });

  router.post('/collaboration/:tripId/members', async (req: Request, res: Response) => {
    try {
      const schema = z.object({
        name: z.string().min(1),
        email: z.string().email(),
        role: z.enum(['organizer', 'traveler', 'viewer']).optional(),
        preferences: z.string().optional(),
      });
      const body = schema.parse(req.body);
      const member = await services.collaborationService.addCollaborator({
        ...body,
        tripId: String(req.params.tripId),
      });
      res.status(201).json({ collaborator: member });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Could not add member' });
    }
  });

  router.post('/collaboration/:tripId/votes', (req: Request, res: Response) => {
    try {
      const schema = z.object({
        optionId: z.string().min(1),
        voterName: z.string().min(1),
      });
      const body = schema.parse(req.body);
      const voteOptions = services.collaborationService.castGroupVote({
        ...body,
        tripId: String(req.params.tripId),
      });
      res.json({ voteOptions });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Vote failed' });
    }
  });

  router.post('/collaboration/:tripId/approve', (req: Request, res: Response) => {
    try {
      const schema = z.object({
        optionId: z.string().min(1),
        approverName: z.string().min(1),
      });
      const body = schema.parse(req.body);
      const finalApproval = services.collaborationService.approveFinalGroupPlan({
        ...body,
        tripId: String(req.params.tripId),
      });
      res.json({ finalApproval });
    } catch (err) {
      res.status(403).json({ error: err instanceof Error ? err.message : 'Approval failed' });
    }
  });

  router.post('/collaboration/:tripId/comments', async (req: Request, res: Response) => {
    try {
      const schema = z.object({
        authorName: z.string().min(1),
        message: z.string().min(1),
        recoveryOptionId: z.string().optional(),
      });
      const body = schema.parse(req.body);
      const out = await mcp.invokeTool('add_comment', {
        ...body,
        tripId: String(req.params.tripId),
      });
      res.status(201).json({ comment: out.result });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Could not add comment' });
    }
  });

  // --- AI Travel Assistant (Real Google Gemini API + NitroStack MCP) ---
  router.post('/assistant/chat', async (req: Request, res: Response) => {
    try {
      const schema = z.object({
        prompt: z.string().min(1),
        activeTripId: z.string().optional(),
        history: z
          .array(
            z.object({
              role: z.enum(['user', 'assistant']),
              text: z.string(),
            })
          )
          .optional(),
      });
      const { prompt, activeTripId, history } = schema.parse(req.body);

      if (geminiAssistant) {
        const reply = await geminiAssistant.handleChat({ prompt, activeTripId, history });
        res.json(reply);
        return;
      }

      const reply =
        'handlePrompt' in assistant
          ? await assistant.handlePrompt(prompt, activeTripId)
          : await assistant.handleMessage(prompt, activeTripId);
      res.json(reply);
    } catch (err) {
      if (err instanceof GeminiConfigError) {
        res.status(503).json({ error: err.message, code: 'GEMINI_NOT_CONFIGURED' });
        return;
      }
      res.status(400).json({ error: err instanceof Error ? err.message : 'Assistant error' });
    }
  });

  return router;
}
