import { GoogleGenAI, type Content, type FunctionDeclaration } from '@google/genai';
import type { McpClientService } from './McpClientService.js';
import type { TripService } from './TripService.js';

export interface GeminiChatHistoryItem {
  role: 'user' | 'assistant';
  text: string;
}

export interface GeminiToolTrace {
  toolName: string;
  status: 'success' | 'error';
  durationMs: number;
  summary: string;
}

export interface GeminiAssistantReply {
  message: string;
  discoveredToolsCount: number;
  toolCalls: GeminiToolTrace[];
  widget?: {
    type: 'route-comparison' | 'recovery-plan';
    payload: unknown;
  };
  usedModel: string;
  connectionArchitecture: string;
}

export class GeminiConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GeminiConfigError';
  }
}

export class GeminiAssistantService {
  constructor(
    private readonly mcpClient: McpClientService,
    private readonly tripService: TripService
  ) {}

  getModelName(): string {
    return process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
  }

  private getApiKey(): string {
    const key = process.env.GEMINI_API_KEY?.trim();
    if (!key) {
      throw new GeminiConfigError(
        'GEMINI_API_KEY is missing on the server. Set GEMINI_API_KEY in .env to enable the Gemini AI Travel Assistant.'
      );
    }
    return key;
  }

  async handleChat(input: {
    prompt: string;
    activeTripId?: string;
    history?: GeminiChatHistoryItem[];
  }): Promise<GeminiAssistantReply> {
    const apiKey = this.getApiKey();
    const modelName = this.getModelName();

    // 1. Discover real tools from the NitroStack MCP server
    const discovered = await this.mcpClient.discoverTools();
    const functionDeclarations: FunctionDeclaration[] = discovered.map((tool) => ({
      name: tool.name,
      description: tool.description || tool.name,
      parametersJsonSchema: tool.inputSchema,
    }));

    // 2. Gather active trip context so Gemini understands itinerary, dates, budget & disruptions
    const trips = this.tripService.listTrips();
    const activeTrip =
      (input.activeTripId ? trips.find((t) => t.id === input.activeTripId) : undefined) ?? trips[0];

    const tripContextText = activeTrip
      ? JSON.stringify({
          id: activeTrip.id,
          title: activeTrip.title,
          origin: activeTrip.origin,
          destination: activeTrip.destination,
          startDate: activeTrip.startDate,
          endDate: activeTrip.endDate,
          budgetUsd: activeTrip.budgetUsd,
          status: activeTrip.status,
          segments: activeTrip.segments.map((s) => ({
            id: s.id,
            mode: s.mode,
            carrierCode: s.carrierCode,
            origin: s.origin,
            destination: s.destination,
            departureTime: s.departureTime,
            arrivalTime: s.arrivalTime,
            costUsd: s.costUsd,
            status: s.status,
          })),
        })
      : 'No active trip selected.';

    const systemInstruction =
      `You are the TripPivot SmartRoute AI Travel Assistant ("When one route fails, find another way.").\n` +
      `Active Trip Context: ${tripContextText}\n\n` +
      `Rules:\n` +
      `1. Use the NitroStack MCP tools whenever searching flights/trains/buses, comparing transport options, checking disruptions, calculating trip impact, rebuilding itineraries, or checking budgets.\n` +
      `2. Report only actual results returned by the tools. Always state the provider name, data status (LIVE, TEST, CATALOG, or UNAVAILABLE), fare type (confirmed, indicative, or unavailable), and retrieval time when available.\n` +
      `3. If a provider returns PROVIDER_NOT_CONFIGURED or PROVIDER_UNAVAILABLE, state that clearly and continue using only available real results.\n` +
      `4. NEVER invent schedules, fares, seat availability, or claim that a booking, cancellation, or payment has been completed.\n` +
      `5. Always present recovery plans for explicit user approval before any itinerary change.`;

    // 3. Build conversation history + current user prompt
    const contents: Content[] = [];
    for (const h of (input.history ?? []).slice(-10)) {
      contents.push({
        role: h.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: h.text }],
      });
    }
    contents.push({
      role: 'user',
      parts: [{ text: input.prompt }],
    });

    const ai = new GoogleGenAI({ apiKey });
    const toolCalls: GeminiToolTrace[] = [];
    let widget: GeminiAssistantReply['widget'] | undefined;

    // 4. Multi-turn Gemini <-> NitroStack MCP tool-calling loop
    let finalText = '';
    for (let turn = 0; turn < 6; turn++) {
      const response = await ai.models.generateContent({
        model: modelName,
        contents,
        config: {
          systemInstruction,
          tools: [{ functionDeclarations }],
        },
      });

      const calls = response.functionCalls;
      if (!calls || calls.length === 0) {
        finalText = response.text ?? '';
        break;
      }

      // Append model's exact candidate content (preserves thoughtSignature for Gemini 3.x tool calls)
      const modelContent = response.candidates?.[0]?.content;
      contents.push(
        modelContent ?? {
          role: 'model',
          parts: calls.map((fc) => ({ functionCall: fc })),
        }
      );

      // Execute each requested tool on the real NitroStack MCP server
      const responseParts: Array<{
        functionResponse: { name: string; response: Record<string, unknown> };
      }> = [];

      for (const call of calls) {
        const toolName = call.name ?? '';
        const args = (call.args ?? {}) as Record<string, unknown>;
        const outcome = await this.mcpClient.callTool(toolName, args);

        toolCalls.push({
          toolName,
          status: outcome.status,
          durationMs: outcome.durationMs,
          summary:
            outcome.status === 'error'
              ? `Error: ${outcome.error}`
              : `Executed ${toolName} via NitroStack MCP`,
        });

        // Attach interactive widget payload when comparison or recovery rebuild runs
        if (outcome.status === 'success' && toolName === 'compare_transport_options') {
          const d = outcome.data as {
            origin: string;
            destination: string;
            date: string;
            demoNotice: string;
            cheapestOptionId: string;
            fastestOptionId: string;
            entries: Array<{ option: Record<string, unknown> }>;
          };
          widget = {
            type: 'route-comparison',
            payload: {
              widgetType: 'route-comparison',
              origin: d.origin,
              destination: d.destination,
              date: d.date,
              isDemo: Boolean((d as { isDemo?: boolean }).isDemo),
              demoNotice: d.demoNotice,
              fastestOptionId: d.fastestOptionId,
              cheapestOptionId: d.cheapestOptionId,
              lowestEmissionOptionId: '',
              recommendedOptionId: d.fastestOptionId,
              providerStatuses: (d as { providerStatuses?: unknown[] }).providerStatuses,
              options: (d.entries ?? []).map((e) => e.option),
            },
          };
        } else if (outcome.status === 'success' && toolName === 'rebuild_itinerary') {
          const d = outcome.data as {
            proposedPlan: {
              id: string;
              tripId: string;
              status: 'pending_approval' | 'approved' | 'rejected';
              impactAnalysis: {
                affectedItems?: Array<{
                  itineraryItemId: string;
                  route: string;
                  mode: string;
                  originalDeparture: string;
                  impact: string;
                  explanation: string;
                }>;
              };
              options: Array<Record<string, unknown>>;
            };
          };
          if (d?.proposedPlan) {
            widget = {
              type: 'recovery-plan',
              payload: {
                widgetType: 'recovery-plan',
                planId: d.proposedPlan.id,
                tripId: d.proposedPlan.tripId,
                tripTitle: activeTrip?.title ?? d.proposedPlan.tripId,
                status: d.proposedPlan.status,
                requiresExplicitApproval: true,
                isDemo: true,
                demoNotice: 'DEMO DATA: Proposed recovery plan requires explicit user approval.',
                impactAnalysis: {
                  ...d.proposedPlan.impactAnalysis,
                  affectedSegments: (d.proposedPlan.impactAnalysis?.affectedItems ?? []).map(
                    (ai) => ({
                      segmentId: ai.itineraryItemId,
                      route: ai.route,
                      mode: ai.mode,
                      originalDeparture: ai.originalDeparture,
                      impact: ai.impact,
                      explanation: ai.explanation,
                    })
                  ),
                },
                options: d.proposedPlan.options.map((o) => ({
                  ...o,
                  replacementSegments: o.replacementSegments ?? o.replacementItems ?? [],
                })),
              },
            };
          }
        }

        responseParts.push({
          functionResponse: {
            name: toolName,
            response:
              outcome.status === 'success'
                ? { result: outcome.data }
                : { error: outcome.error },
          },
        });
      }

      contents.push({
        role: 'user',
        parts: responseParts,
      });
    }

    if (!finalText) {
      finalText =
        'Gemini completed tool execution. Review the tool activity and interactive results below (DEMO DATA — no booking was completed).';
    }

    return {
      message: finalText,
      discoveredToolsCount: discovered.length,
      toolCalls,
      widget,
      usedModel: `Google Gemini (${modelName})`,
      connectionArchitecture:
        'Backend @google/genai -> @modelcontextprotocol/sdk StdioClientTransport -> apps/mcp-server (NitroStack)',
    };
  }
}
