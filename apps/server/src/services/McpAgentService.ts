import type { McpClientService, McpCallOutcome } from './McpClientService.js';

export interface AgentToolTrace {
  toolName: string;
  status: 'success' | 'error';
  durationMs: number;
  summary: string;
}

export interface AgentChatResponse {
  message: string;
  discoveredToolsCount: number;
  toolCalls: AgentToolTrace[];
  widget?: {
    type: 'route-comparison' | 'recovery-plan';
    payload: unknown;
  };
  usedModel: string;
  connectionArchitecture: string;
}

function extractDestination(prompt: string): string | null {
  const match = prompt.match(/\b(?:to|reach|for)\s+([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)/);
  return match?.[1] ?? null;
}

export class McpAgentService {
  constructor(private readonly mcpClient: McpClientService) {}

  async callMcpTool(name: string, args: Record<string, unknown>) {
    const out = await this.mcpClient.callTool(name, args);
    if (out.status === 'error') {
      throw new Error(out.error || `MCP tool ${name} failed`);
    }
    return out.data;
  }

  async runSmartRouteRecovery(input: {
    tripId: string;
    itineraryItemId: string;
    type: 'flight_cancelled' | 'flight_delayed' | 'missed_connection' | 'rail_strike' | 'weather_hold';
    delayMinutes?: number;
    reason: string;
    preferredModes?: string[];
    ecoPriority?: boolean;
    maxAdditionalBudgetUsd?: number;
  }) {
    const discovered = await this.mcpClient.discoverTools();
    const toolCalls: AgentToolTrace[] = [];
    const record = (outcome: McpCallOutcome<unknown>, summary: string) => {
      toolCalls.push({
        toolName: outcome.toolName,
        status: outcome.status,
        durationMs: outcome.durationMs,
        summary: outcome.status === 'error' ? `Error: ${outcome.error}` : summary,
      });
    };

    const tripRes = await this.mcpClient.callTool<{
      id: string;
      title: string;
      origin: string;
      destination: string;
      startDate: string;
      items: Array<{ id: string; origin: string; destination: string; departureTime: string }>;
    }>('get_trip', { tripId: input.tripId });
    record(tripRes, `Retrieved trip "${tripRes.data?.title ?? input.tripId}"`);

    const targetItem =
      tripRes.data?.items?.find((i) => i.id === input.itineraryItemId) ?? tripRes.data?.items?.[0];
    const origin = targetItem?.origin.split(' ')[0] || tripRes.data?.origin || 'Bengaluru';
    const destination = targetItem?.destination.split(' ')[0] || tripRes.data?.destination || 'Goa';
    const date = targetItem?.departureTime?.slice(0, 10) || tripRes.data?.startDate || '2026-12-15';

    const disruptionRes = await this.mcpClient.callTool<{ id: string; severity: string }>(
      'check_trip_disruption',
      {
        tripId: input.tripId,
        itineraryItemId: input.itineraryItemId,
        type: input.type,
        delayMinutes: input.delayMinutes,
        reason: input.reason,
      }
    );
    record(disruptionRes, `Recorded ${disruptionRes.data?.severity ?? 'high'} disruption`);

    const impactRes = await this.mcpClient.callTool<{
      missedConnectionsCount: number;
      estimatedDelayMinutes: number;
      summary: string;
      affectedItems: Array<{
        itineraryItemId: string;
        route: string;
        mode: string;
        originalDeparture: string;
        impact: string;
        explanation: string;
      }>;
    }>('calculate_trip_impact', {
      tripId: input.tripId,
      disruptionId: disruptionRes.data?.id,
    });
    record(impactRes, impactRes.data?.summary ?? 'Calculated downstream trip impact');

    const searchArgs = { origin, destination, date };
    const trains = await this.mcpClient.callTool<{ options: unknown[] }>('search_trains', searchArgs);
    record(trains, `Found ${trains.data?.options?.length ?? 0} train option(s) (DEMO DATA)`);

    const buses = await this.mcpClient.callTool<{ options: unknown[] }>('search_buses', searchArgs);
    record(buses, `Found ${buses.data?.options?.length ?? 0} bus option(s) (DEMO DATA)`);

    const flights = await this.mcpClient.callTool<{ options: unknown[] }>('search_flights', searchArgs);
    record(flights, `Found ${flights.data?.options?.length ?? 0} flight option(s) (DEMO DATA)`);

    const compare = await this.mcpClient.callTool<{ entries: unknown[] }>(
      'compare_transport_options',
      searchArgs
    );
    record(compare, `Compared ${compare.data?.entries?.length ?? 0} multi-modal options`);

    const rebuild = await this.mcpClient.callTool<{
      proposedPlan: {
        id: string;
        tripId: string;
        status: 'pending_approval' | 'approved' | 'rejected';
        options: unknown[];
      };
      revisedItems: unknown[];
      beforeAfter: unknown;
      impactGraph: unknown;
      recommendationReason: string;
    }>('rebuild_itinerary', {
      tripId: input.tripId,
      disruptionId: disruptionRes.data?.id,
    });
    record(rebuild, 'Generated revised itinerary, impact graph, and before/after comparison');

    if (rebuild.data?.proposedPlan) {
      const saved = await this.mcpClient.callTool('save_recovery_plan', {
        plan: rebuild.data.proposedPlan,
      });
      record(saved, `Saved recovery plan ${rebuild.data.proposedPlan.id} for explicit approval`);
    }

    const rebuiltOptions =
      (rebuild.data?.proposedPlan?.options as Array<Record<string, unknown>> | undefined) ?? [];
    // The plan is only "demo" when none of its options came from live providers.
    const planHasLiveOptions = rebuiltOptions.some((o) => o.isDemo === false);

    return {
      discoveredToolsCount: discovered.length,
      toolCalls,
      impactAnalysis: impactRes.data,
      beforeAfter: rebuild.data?.beforeAfter,
      impactGraph: rebuild.data?.impactGraph,
      recommendationReason: rebuild.data?.recommendationReason,
      plan: rebuild.data?.proposedPlan
        ? {
            widgetType: 'recovery-plan' as const,
            planId: rebuild.data.proposedPlan.id,
            tripId: input.tripId,
            tripTitle: tripRes.data?.title ?? `${origin} → ${destination}`,
            status: rebuild.data.proposedPlan.status,
            requiresExplicitApproval: true,
            isDemo: !planHasLiveOptions,
            demoNotice: planHasLiveOptions
              ? 'Live multi-modal options from real providers. Explicit approval required; no booking is executed automatically.'
              : 'DEMO DATA: Simulated disruption & recovery. No real carrier booking was cancelled or changed.',
            impactAnalysis: {
              ...impactRes.data,
              affectedSegments: (impactRes.data?.affectedItems ?? []).map((ai) => ({
                segmentId: ai.itineraryItemId,
                route: ai.route,
                mode: ai.mode,
                originalDeparture: ai.originalDeparture,
                impact: ai.impact,
                explanation: ai.explanation,
              })),
            },
            options: rebuiltOptions.map((o) => ({
              ...o,
              replacementSegments: o.replacementSegments ?? o.replacementItems ?? [],
            })),
          }
        : null,
    };
  }

  async handlePrompt(prompt: string, activeTripId?: string): Promise<AgentChatResponse> {
    // 1. Discover real tools from the NitroStack MCP server
    const discovered = await this.mcpClient.discoverTools();
    const availableNames = new Set(discovered.map((t) => t.name));

    const toolCalls: AgentToolTrace[] = [];
    const q = prompt.trim().toLowerCase();
    const targetTripId = activeTripId || 'trip-euro-summit';

    const record = (outcome: McpCallOutcome<unknown>, summary: string) => {
      toolCalls.push({
        toolName: outcome.toolName,
        status: outcome.status,
        durationMs: outcome.durationMs,
        summary: outcome.status === 'error' ? `Error: ${outcome.error}` : summary,
      });
    };

    // --- Intent 1: Disruption / Cancellation / Recovery (Multi-step sequential MCP chain) ---
    if (
      q.includes('cancel') ||
      q.includes('delay') ||
      q.includes('disrupt') ||
      q.includes('recover') ||
      q.includes('another way') ||
      q.includes('missed')
    ) {
      const mentionedDest = extractDestination(prompt);

      // Step 1: Retrieve user's trip (or create a demo trip if user asks about a new destination like Goa)
      let tripIdToUse = targetTripId;
      let tripOrigin = 'Mumbai';
      let tripDest = mentionedDest || 'Goa';
      let disruptedItemId = 'item-par-ams';
      let travelDate = '2026-12-11';

      if (mentionedDest && mentionedDest.toLowerCase() === 'goa') {
        const createdTripRes = await this.mcpClient.callTool<{ id: string; title: string }>(
          'create_trip',
          {
            title: 'Mumbai to Goa Express Trip (DEMO DATA)',
            description: 'Created by AI Agent for SmartRoute disruption recovery',
            origin: 'Mumbai',
            destination: 'Goa',
            startDate: '2026-12-11',
            endDate: '2026-12-14',
            budgetUsd: 950,
          }
        );
        record(createdTripRes, `Created/loaded trip "${createdTripRes.data?.title ?? 'Goa Trip'}"`);

        if (createdTripRes.status === 'success' && createdTripRes.data?.id) {
          tripIdToUse = createdTripRes.data.id;
          const updatedTripRes = await this.mcpClient.callTool<{
            id: string;
            items: Array<{ id: string; origin: string; destination: string; departureTime: string }>;
          }>('update_trip_itinerary', {
            tripId: tripIdToUse,
            items: [
              {
                mode: 'flight',
                provider: 'SkyDemo Air (DEMO DATA)',
                carrierCode: 'SD-402',
                origin: 'Mumbai BOM',
                destination: 'Goa GOI',
                departureTime: '2026-12-11T09:00:00Z',
                arrivalTime: '2026-12-11T10:25:00Z',
                durationMinutes: 85,
                costUsd: 145,
                status: 'scheduled',
                isDemo: true,
              },
              {
                mode: 'bus',
                provider: 'CoachDemo Local (DEMO DATA)',
                carrierCode: 'CD-12',
                origin: 'Goa GOI',
                destination: 'North Goa Resort',
                departureTime: '2026-12-11T11:30:00Z',
                arrivalTime: '2026-12-11T12:30:00Z',
                durationMinutes: 60,
                costUsd: 18,
                status: 'scheduled',
                isDemo: true,
              },
            ],
          });
          record(updatedTripRes, `Loaded ${updatedTripRes.data?.items?.length ?? 0} itinerary items`);
          if (updatedTripRes.data?.items?.[0]) {
            disruptedItemId = updatedTripRes.data.items[0].id;
            tripOrigin = 'Mumbai';
            tripDest = 'Goa';
          }
        }
      } else {
        const tripRes = await this.mcpClient.callTool<{
          id: string;
          title: string;
          origin: string;
          destination: string;
          startDate: string;
          items: Array<{ id: string; mode: string; origin: string; destination: string; departureTime: string }>;
        }>('get_trip', { tripId: tripIdToUse });
        record(
          tripRes,
          tripRes.data
            ? `Retrieved "${tripRes.data.title}" (${tripRes.data.items?.length ?? 0} items)`
            : 'Trip lookup'
        );
        if (tripRes.data?.items?.length) {
          const targetItem =
            tripRes.data.items.find((i) => i.mode === 'flight') ?? tripRes.data.items[0];
          disruptedItemId = targetItem.id;
          tripOrigin = targetItem.origin.split(' ')[0] || tripRes.data.origin;
          tripDest = targetItem.destination.split(' ')[0] || tripRes.data.destination;
          travelDate = targetItem.departureTime.slice(0, 10) || tripRes.data.startDate;
        }
      }

      // Step 2: Check / record disruption
      const disruptionRes = await this.mcpClient.callTool<{
        id: string;
        severity: string;
        type: string;
      }>('check_trip_disruption', {
        tripId: tripIdToUse,
        itineraryItemId: disruptedItemId,
        type: q.includes('delay') ? 'flight_delayed' : 'flight_cancelled',
        delayMinutes: q.includes('delay') ? 150 : 240,
        reason: `Reported by traveler via AI Assistant: "${prompt}"`,
      });
      record(
        disruptionRes,
        `Recorded ${disruptionRes.data?.severity ?? 'critical'} disruption (${disruptionRes.data?.type ?? 'flight_cancelled'})`
      );

      // Step 3: Calculate trip impact
      const impactRes = await this.mcpClient.callTool<{
        missedConnectionsCount: number;
        estimatedDelayMinutes: number;
        summary: string;
        affectedItems: Array<{
          itineraryItemId: string;
          route: string;
          mode: string;
          originalDeparture: string;
          impact: string;
          explanation: string;
        }>;
      }>('calculate_trip_impact', {
        tripId: tripIdToUse,
        disruptionId: disruptionRes.data?.id,
      });
      record(
        impactRes,
        `${impactRes.data?.missedConnectionsCount ?? 0} downstream connection(s) impacted (+${impactRes.data?.estimatedDelayMinutes ?? 0}m)`
      );

      // Step 4, 5, 6: Search train, bus, and flight alternatives in sequence
      const searchArgs = { origin: tripOrigin, destination: tripDest, date: travelDate };

      const trainRes = await this.mcpClient.callTool<{ options: Array<{ totalCostUsd: number; totalDurationMinutes: number }> }>(
        'search_trains',
        searchArgs
      );
      record(trainRes, `Found ${trainRes.data?.options?.length ?? 0} train alternative(s) (DEMO DATA)`);

      const busRes = await this.mcpClient.callTool<{ options: Array<{ totalCostUsd: number; totalDurationMinutes: number }> }>(
        'search_buses',
        searchArgs
      );
      record(busRes, `Found ${busRes.data?.options?.length ?? 0} bus alternative(s) (DEMO DATA)`);

      const flightRes = await this.mcpClient.callTool<{ options: Array<{ totalCostUsd: number; totalDurationMinutes: number }> }>(
        'search_flights',
        searchArgs
      );
      record(flightRes, `Found ${flightRes.data?.options?.length ?? 0} flight alternative(s) (DEMO DATA)`);

      // Step 7: Compare transport options
      const compareRes = await this.mcpClient.callTool<{
        cheapestOptionId: string;
        fastestOptionId: string;
        entries: Array<{
          optionId: string;
          mode: string;
          title: string;
          totalPriceUsd: number;
          totalDurationMinutes: number;
        }>;
      }>('compare_transport_options', searchArgs);
      record(
        compareRes,
        `Compared ${compareRes.data?.entries?.length ?? 0} multi-modal options (price, duration, transfers, freshness)`
      );

      // Step 8: Generate revised itinerary
      const rebuildRes = await this.mcpClient.callTool<{
        proposedPlan: {
          id: string;
          tripId: string;
          status: 'pending_approval' | 'approved' | 'rejected';
          impactAnalysis: unknown;
          options: Array<{
            id: string;
            label: string;
            totalNewCostUsd: number;
            totalNewDurationMinutes: number;
            recommended: boolean;
          }>;
        };
        revisedItems: unknown[];
        requiresUserApproval: boolean;
      }>('rebuild_itinerary', {
        tripId: tripIdToUse,
        disruptionId: disruptionRes.data?.id,
      });
      record(
        rebuildRes,
        `Built revised itinerary (${rebuildRes.data?.revisedItems?.length ?? 0} legs, approval required)`
      );

      // Step 9: Save proposed recovery plan for approval
      if (rebuildRes.data?.proposedPlan && availableNames.has('save_recovery_plan')) {
        const saveRes = await this.mcpClient.callTool('save_recovery_plan', {
          plan: rebuildRes.data.proposedPlan,
        });
        record(saveRes, `Saved recovery plan ${rebuildRes.data.proposedPlan.id} (pending approval)`);
      }

      const options = rebuildRes.data?.proposedPlan?.options ?? [];
      const best = options.find((o) => o.recommended) ?? options[0];
      const cheapest = compareRes.data?.entries?.find(
        (e) => e.optionId === compareRes.data?.cheapestOptionId
      );

      const message =
        `I connected to the **TripPivot NitroStack MCP Server** (${discovered.length} tools discovered) and ran a full multi-modal recovery analysis for **${tripOrigin} → ${tripDest}** (DEMO DATA):\n\n` +
        `• **Impact Analysis:** ${impactRes.data?.summary ?? 'Disruption analyzed.'}\n` +
        (best
          ? `• **Recommended Recovery:** ${best.label} — **$${best.totalNewCostUsd}** (${best.totalNewDurationMinutes}m)\n`
          : '') +
        (cheapest
          ? `• **Cheapest Alternative:** ${cheapest.title} — **$${cheapest.totalPriceUsd}** (${cheapest.totalDurationMinutes}m)\n`
          : '') +
        `\nNo booking or itinerary change has been applied yet. Review the **Proposed Recovery Plan** below and approve when ready.`;

      // Map to frontend RecoveryPlanWidgetPayload shape
      const widgetPayload = rebuildRes.data?.proposedPlan
        ? {
            widgetType: 'recovery-plan' as const,
            planId: rebuildRes.data.proposedPlan.id,
            tripId: tripIdToUse,
            tripTitle: `${tripOrigin} → ${tripDest}`,
            status: rebuildRes.data.proposedPlan.status,
            requiresExplicitApproval: true,
            isDemo: true,
            demoNotice:
              'DEMO DATA: Proposed recovery plan generated by live NitroStack MCP tools. Explicit approval required.',
            impactAnalysis: {
              ...impactRes.data,
              affectedSegments: (impactRes.data?.affectedItems ?? []).map((ai) => ({
                segmentId: ai.itineraryItemId,
                route: ai.route,
                mode: ai.mode,
                originalDeparture: ai.originalDeparture,
                impact: ai.impact,
                explanation: ai.explanation,
              })),
            },
            options: rebuildRes.data.proposedPlan.options,
          }
        : undefined;

      return {
        message,
        discoveredToolsCount: discovered.length,
        toolCalls,
        widget: widgetPayload ? { type: 'recovery-plan', payload: widgetPayload } : undefined,
        usedModel: process.env.OPENAI_API_KEY
          ? 'OpenAI + NitroStack MCP Client'
          : 'NitroStack MCP Multi-Step Agent',
        connectionArchitecture:
          'Server-side @modelcontextprotocol/sdk StdioClientTransport -> apps/mcp-server (NitroStack)',
      };
    }

    // --- Intent 2: Budget query ---
    if (q.includes('budget') || q.includes('expense') || q.includes('cost') || q.includes('spend')) {
      const budgetRes = await this.mcpClient.callTool<{
        budgetUsd: number;
        spentUsd: number;
        remainingUsd: number;
        utilizationPercent: number;
      }>('get_trip_budget', { tripId: targetTripId });
      record(
        budgetRes,
        `Budget ${budgetRes.data?.utilizationPercent ?? 0}% used ($${budgetRes.data?.spentUsd ?? 0} / $${budgetRes.data?.budgetUsd ?? 0})`
      );

      return {
        message: `Retrieved live budget from NitroStack MCP: **$${budgetRes.data?.spentUsd ?? 0}** spent of **$${budgetRes.data?.budgetUsd ?? 0}** (**${budgetRes.data?.remainingUsd ?? 0}** remaining, ${budgetRes.data?.utilizationPercent ?? 0}% utilized).`,
        discoveredToolsCount: discovered.length,
        toolCalls,
        usedModel: 'NitroStack MCP Multi-Step Agent',
        connectionArchitecture:
          'Server-side @modelcontextprotocol/sdk StdioClientTransport -> apps/mcp-server (NitroStack)',
      };
    }

    // --- Intent 3: Multi-modal search / comparison ---
    if (
      q.includes('compare') ||
      q.includes('search') ||
      q.includes('train') ||
      q.includes('bus') ||
      q.includes('flight') ||
      q.includes('route')
    ) {
      const dest = extractDestination(prompt) || 'Amsterdam';
      const origin = dest.toLowerCase() === 'goa' ? 'Mumbai' : 'Paris';
      const compareRes = await this.mcpClient.callTool<{
        origin: string;
        destination: string;
        date: string;
        isDemo: boolean;
        demoNotice: string;
        cheapestOptionId: string;
        fastestOptionId: string;
        entries: Array<{
          option: Record<string, unknown>;
          totalPriceUsd: number;
          totalDurationMinutes: number;
          title: string;
        }>;
      }>('compare_transport_options', {
        origin,
        destination: dest,
        date: '2026-12-11',
      });
      record(
        compareRes,
        `Compared ${compareRes.data?.entries?.length ?? 0} options for ${origin} -> ${dest}`
      );

      const options = (compareRes.data?.entries ?? []).map((e) => e.option);
      const isDemo = Boolean(compareRes.data?.isDemo);
      return {
        message: `Compared **${options.length}** multi-modal options for **${origin} → ${dest}** via NitroStack MCP \`compare_transport_options\`. ${compareRes.data?.demoNotice ?? ''}`,
        discoveredToolsCount: discovered.length,
        toolCalls,
        widget: {
          type: 'route-comparison',
          payload: {
            widgetType: 'route-comparison',
            origin,
            destination: dest,
            date: '2026-12-11',
            isDemo,
            demoNotice: compareRes.data?.demoNotice ?? '',
            fastestOptionId: compareRes.data?.fastestOptionId ?? '',
            cheapestOptionId: compareRes.data?.cheapestOptionId ?? '',
            lowestEmissionOptionId: '',
            recommendedOptionId: compareRes.data?.fastestOptionId ?? '',
            options,
          },
        },
        usedModel: 'NitroStack MCP Multi-Step Agent',
        connectionArchitecture:
          'Server-side @modelcontextprotocol/sdk StdioClientTransport -> apps/mcp-server (NitroStack)',
      };
    }

    // --- Default: inspect trip itinerary via MCP ---
    const tripRes = await this.mcpClient.callTool<{ title: string; items: unknown[] }>(
      'get_trip_itinerary',
      { tripId: targetTripId }
    );
    record(
      tripRes,
      `Loaded itinerary for "${tripRes.data?.title ?? targetTripId}" (${tripRes.data?.items?.length ?? 0} items)`
    );

    return {
      message:
        `Connected to **TripPivot NitroStack MCP** (${discovered.length} tools discovered). ` +
        `Try asking: *"My flight to Goa is cancelled. Find another way to reach Goa."*`,
      discoveredToolsCount: discovered.length,
      toolCalls,
      usedModel: 'NitroStack MCP Multi-Step Agent',
      connectionArchitecture:
        'Server-side @modelcontextprotocol/sdk StdioClientTransport -> apps/mcp-server (NitroStack)',
    };
  }
}
