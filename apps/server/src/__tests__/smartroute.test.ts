import { describe, it, expect, beforeEach } from 'vitest';
import { createServices } from '../mcp/container.js';
import { buildNitroStackRuntime } from '../mcp/app.js';
import { AssistantService } from '../services/AssistantService.js';

describe('TripPivot SmartRoute & NitroStack MCP', () => {
  let services: ReturnType<typeof createServices>;
  let mcp: ReturnType<typeof buildNitroStackRuntime>;
  let assistant: AssistantService;

  beforeEach(async () => {
    services = createServices();
    // Tests run against the clean in-memory seeded store
    mcp = buildNitroStackRuntime(services);
    assistant = new AssistantService(services, mcp);
  });

  it('registers all 14 NitroStack MCP tools including widget-backed tools', () => {
    const catalog = mcp.listToolCatalog();
    const names = catalog.map((t) => t.name);
    expect(names).toContain('list_trips');
    expect(names).toContain('compare_routes');
    expect(names).toContain('analyze_disruption');
    expect(names).toContain('generate_recovery_plan');
    expect(names).toContain('apply_recovery_plan');
    expect(names).toContain('get_budget_summary');
    expect(names).toContain('vote_recovery_option');

    const compare = catalog.find((t) => t.name === 'compare_routes');
    expect(compare?.widgetName).toBe('route-comparison');

    const recovery = catalog.find((t) => t.name === 'generate_recovery_plan');
    expect(recovery?.widgetName).toBe('recovery-plan');
  });

  it('returns route-comparison widget payload from compare_routes MCP tool with demo label', async () => {
    const out = await mcp.invokeTool('compare_routes', {
      origin: 'Paris',
      destination: 'Amsterdam',
      date: '2026-12-11',
    });

    expect(out.widget?.type).toBe('route-comparison');
    const payload = out.widget?.payload as {
      isDemo: boolean;
      options: Array<{ mode: string }>;
      recommendedOptionId: string;
    };
    expect(payload.isDemo).toBe(true);
    expect(payload.options.length).toBeGreaterThanOrEqual(3);
    expect(payload.recommendedOptionId).toBeTruthy();
  });

  it('analyzes disruption impact, generates recovery plan, and enforces explicit user approval', async () => {
    const trips = services.tripService.listTrips();
    const euroTrip = trips.find((t) => t.id === 'trip-euro-summit')!;
    const flightSeg = euroTrip.segments.find((s) => s.mode === 'flight')!;

    const impact = await mcp.invokeTool('analyze_disruption', {
      tripId: euroTrip.id,
      segmentId: flightSeg.id,
      type: 'flight_cancelled',
      reason: 'Dense fog at Paris CDG',
    });

    const impactResult = impact.result as { missedConnectionsCount: number; severity: string };
    expect(impactResult.severity).toBe('critical');
    expect(impactResult.missedConnectionsCount).toBe(1);

    const planOut = await mcp.invokeTool('generate_recovery_plan', {
      tripId: euroTrip.id,
    });
    expect(planOut.widget?.type).toBe('recovery-plan');

    const plan = planOut.result as { planId: string; options: Array<{ id: string }> };
    const firstOptionId = plan.options[0].id;

    // Must reject without explicitUserApproval=true
    await expect(
      mcp.invokeTool('apply_recovery_plan', {
        planId: plan.planId,
        optionId: firstOptionId,
        explicitUserApproval: false,
        approvedBy: 'Maya Chen',
      })
    ).rejects.toThrow(/APPROVAL_REQUIRED/);

    // Must succeed with explicitUserApproval=true
    const applied = await mcp.invokeTool('apply_recovery_plan', {
      planId: plan.planId,
      optionId: firstOptionId,
      explicitUserApproval: true,
      approvedBy: 'Maya Chen',
    });
    const appliedRes = applied.result as { trip: { status: string } };
    expect(appliedRes.trip.status).toBe('recovered');
  });

  it('tracks budget expenses and group collaboration comments', async () => {
    await mcp.invokeTool('add_expense', {
      tripId: 'trip-euro-summit',
      category: 'recovery_fee',
      description: 'Station lounge pass',
      amountUsd: 35,
      paidBy: 'Maya Chen',
    });

    const budgetOut = await mcp.invokeTool('get_budget_summary', {
      tripId: 'trip-euro-summit',
    });
    const summary = budgetOut.result as { spentUsd: number; byCategory: { recovery_fee: number } };
    expect(summary.byCategory.recovery_fee).toBe(35);
    expect(summary.spentUsd).toBeGreaterThan(700);

    const cmtOut = await mcp.invokeTool('add_comment', {
      tripId: 'trip-euro-summit',
      authorName: 'Maya Chen',
      message: 'Let us take Eurostar!',
    });
    expect((cmtOut.result as { authorName: string }).authorName).toBe('Maya Chen');
  });

  it('routes AI assistant recovery prompt through NitroStack MCP tools and returns widget', async () => {
    const reply = await assistant.handleMessage(
      'My Paris to Amsterdam flight was cancelled, find a recovery route',
      'trip-euro-summit'
    );
    expect(reply.toolCalls.some((t) => t.toolName === 'analyze_disruption')).toBe(true);
    expect(reply.toolCalls.some((t) => t.toolName === 'generate_recovery_plan')).toBe(true);
    expect(reply.widget?.type).toBe('recovery-plan');
  });
});
