import type { McpRuntime } from '../mcp/app.js';
import type { AppServices } from '../mcp/container.js';

export interface AssistantReply {
  message: string;
  toolCalls: Array<{
    toolName: string;
    durationMs: number;
    summary: string;
  }>;
  widget?: {
    type: 'route-comparison' | 'recovery-plan';
    payload: unknown;
  };
  usedModel: string;
}

export class AssistantService {
  constructor(
    private readonly services: AppServices,
    private readonly mcp: McpRuntime
  ) {}

  async handleMessage(prompt: string, activeTripId?: string): Promise<AssistantReply> {
    const q = prompt.trim().toLowerCase();
    const trips = this.services.tripService.listTrips();
    const trip =
      (activeTripId ? trips.find((t) => t.id === activeTripId) : undefined) ?? trips[0];

    const toolCalls: AssistantReply['toolCalls'] = [];
    let widget: AssistantReply['widget'] | undefined;

    // 1. SmartRoute Recovery / Disruption intent
    if (
      q.includes('cancel') ||
      q.includes('delay') ||
      q.includes('disrupt') ||
      q.includes('recover') ||
      q.includes('missed') ||
      q.includes('smartroute') ||
      q.includes('alternative')
    ) {
      if (!trip) {
        return {
          message: 'No trips found yet. Create a trip first so SmartRoute can analyze disruptions.',
          toolCalls,
          usedModel: 'NitroStack MCP Router',
        };
      }

      const activeDisruptions = this.services.repo
        .listDisruptions(trip.id)
        .filter((d) => !d.resolved);

      if (activeDisruptions.length === 0) {
        // Pick first flight or first segment to simulate a realistic disruption analysis
        const targetSeg =
          trip.segments.find((s) => s.mode === 'flight') ?? trip.segments[0];
        if (!targetSeg) {
          return {
            message: `Trip "${trip.title}" has no segments yet. Add a segment to run SmartRoute Recovery.`,
            toolCalls,
            usedModel: 'NitroStack MCP Router',
          };
        }

        const analysisCall = await this.mcp.invokeTool('analyze_disruption', {
          tripId: trip.id,
          segmentId: targetSeg.id,
          type: q.includes('delay') ? 'flight_delayed' : 'flight_cancelled',
          delayMinutes: q.includes('delay') ? 150 : 240,
          reason: q.includes('weather') || q.includes('fog')
            ? 'Severe fog and ATC flow restrictions (Demo Simulation)'
            : 'Carrier operational cancellation (Demo Simulation)',
        });
        toolCalls.push({
          toolName: 'analyze_disruption',
          durationMs: analysisCall.durationMs,
          summary: `Analyzed impact on ${targetSeg.carrierCode} (${targetSeg.origin} → ${targetSeg.destination})`,
        });
      }

      const planCall = await this.mcp.invokeTool('generate_recovery_plan', {
        tripId: trip.id,
      });
      toolCalls.push({
        toolName: 'generate_recovery_plan',
        durationMs: planCall.durationMs,
        summary: 'Generated multi-modal SmartRoute recovery options',
      });
      widget = planCall.widget;

      return {
        message:
          `SmartRoute analyzed the disruption on **${trip.title}** and generated multi-modal recovery options below. ` +
          `Review the impact, time/cost deltas, and click **Approve & Apply Plan** when you are ready — no changes are applied without your explicit approval.`,
        toolCalls,
        widget,
        usedModel: 'NitroStack MCP Router',
      };
    }

    // 2. Budget & Expense intent
    if (q.includes('budget') || q.includes('cost') || q.includes('spend') || q.includes('expense')) {
      if (!trip) {
        return {
          message: 'No trips available to inspect budget.',
          toolCalls,
          usedModel: 'NitroStack MCP Router',
        };
      }
      const budgetCall = await this.mcp.invokeTool('get_budget_summary', {
        tripId: trip.id,
      });
      const summary = budgetCall.result as {
        budgetUsd: number;
        spentUsd: number;
        remainingUsd: number;
        utilizationPercent: number;
      };
      toolCalls.push({
        toolName: 'get_budget_summary',
        durationMs: budgetCall.durationMs,
        summary: `Budget utilization ${summary.utilizationPercent}% ($${summary.spentUsd} / $${summary.budgetUsd})`,
      });

      return {
        message:
          `For **${trip.title}**: you have spent **$${summary.spentUsd}** of your **$${summary.budgetUsd}** budget ` +
          `(${summary.utilizationPercent}% used, **$${summary.remainingUsd}** remaining).`,
        toolCalls,
        usedModel: 'NitroStack MCP Router',
      };
    }

    // 3. Multi-modal Route Search / Comparison intent
    if (
      q.includes('compare') ||
      q.includes('search') ||
      q.includes('train') ||
      q.includes('bus') ||
      q.includes('flight') ||
      q.includes('route')
    ) {
      let origin = trip?.origin ?? 'Paris';
      let destination = trip?.destination ?? 'Amsterdam';
      if (q.includes('paris') && q.includes('amsterdam')) {
        origin = 'Paris';
        destination = 'Amsterdam';
      } else if (q.includes('london') && q.includes('paris')) {
        origin = 'London';
        destination = 'Paris';
      } else if (
        (q.includes('san francisco') || q.includes('sf')) &&
        (q.includes('los angeles') || q.includes('la'))
      ) {
        origin = 'San Francisco';
        destination = 'Los Angeles';
      }

      const compareCall = await this.mcp.invokeTool('compare_routes', {
        origin,
        destination,
        date: trip?.startDate ?? '2026-12-11',
      });
      toolCalls.push({
        toolName: 'compare_routes',
        durationMs: compareCall.durationMs,
        summary: `Compared multi-modal routes for ${origin} → ${destination}`,
      });
      widget = compareCall.widget;

      return {
        message:
          `Here is the multi-modal route comparison for **${origin} → ${destination}** (Demo Schedule Data). ` +
          `You can sort or select any flight, train, bus, or mixed option directly in the interactive MCP widget below.`,
        toolCalls,
        widget,
        usedModel: 'NitroStack MCP Router',
      };
    }

    // 4. Default: summarize active trip via MCP list_trips
    const listCall = await this.mcp.invokeTool('list_trips', {});
    toolCalls.push({
      toolName: 'list_trips',
      durationMs: listCall.durationMs,
      summary: `Loaded ${trips.length} trip(s)`,
    });

    return {
      message:
        `I am your TripPivot SmartRoute AI Assistant powered by NitroStack MCP. ` +
        `Try asking me:\n` +
        `- *"My Paris to Amsterdam flight was cancelled — find recovery routes"*\n` +
        `- *"Compare train, flight, and bus from Paris to Amsterdam"*\n` +
        `- *"How is my trip budget looking?"*`,
      toolCalls,
      usedModel: 'NitroStack MCP Router',
    };
  }
}
