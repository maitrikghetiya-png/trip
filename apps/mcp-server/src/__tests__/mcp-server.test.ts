import 'reflect-metadata';
import { describe, it, expect, beforeEach } from 'vitest';
import { createMockContext, MockLogger } from '@nitrostack/core/testing';
import { createTripPivotMcpServer } from '../config/AppModule.js';
import type { NitroStackServer } from '@nitrostack/core';

const EXPECTED_TOOLS = [
  'create_trip',
  'get_trip',
  'get_trip_itinerary',
  'update_trip_itinerary',
  'search_flights',
  'search_flight_fares',
  'search_trains',
  'search_buses',
  'compare_transport_options',
  'lookup_train_catalog',
  'check_trip_disruption',
  'calculate_trip_impact',
  'find_alternative_route',
  'rebuild_itinerary',
  'save_recovery_plan',
  'get_trip_budget',
  'add_trip_expense',
  'calculate_budget_impact',
];

describe('TripPivot Official NitroStack MCP Server', () => {
  let server: NitroStackServer;
  let logger: MockLogger;

  beforeEach(async () => {
    server = await createTripPivotMcpServer();
    logger = new MockLogger();
  });

  it('registers all 18 required MCP tools and 4 interactive @Widget components via McpApplicationFactory', () => {
    const tools = server.getTools();
    for (const name of EXPECTED_TOOLS) {
      expect(tools.has(name), `Missing tool: ${name}`).toBe(true);
    }
    expect(tools.size).toBe(18);

    expect(tools.get('compare_transport_options')!.getComponent()?.getResourceUri()).toBe(
      'ui://widget/next-smartroute-comparison.html'
    );
    expect(tools.get('rebuild_itinerary')!.getComponent()?.getResourceUri()).toBe(
      'ui://widget/next-recovery-plan.html'
    );
    expect(tools.get('calculate_trip_impact')!.getComponent()?.getResourceUri()).toBe(
      'ui://widget/next-trip-impact.html'
    );
    expect(tools.get('calculate_budget_impact')!.getComponent()?.getResourceUri()).toBe(
      'ui://widget/next-budget-impact.html'
    );
  });

  it('executes Trip tools (create_trip, get_trip, get_trip_itinerary, update_trip_itinerary)', async () => {
    const ctx = createMockContext({ logger });
    const tools = server.getTools();

    const created = (await tools.get('create_trip')!.execute(
      {
        title: 'London to Paris Sprint',
        origin: 'London',
        destination: 'Paris',
        startDate: '2026-12-20',
        endDate: '2026-12-22',
        budgetUsd: 900,
      },
      ctx
    )) as { id: string; title: string };
    expect(created.id).toBeTruthy();

    const fetched = (await tools.get('get_trip')!.execute({ tripId: created.id }, ctx)) as {
      title: string;
    };
    expect(fetched.title).toBe('London to Paris Sprint');

    const updated = (await tools.get('update_trip_itinerary')!.execute(
      {
        tripId: created.id,
        items: [
          {
            mode: 'train',
            provider: 'Eurostar (DEMO DATA)',
            carrierCode: 'ES-9014',
            origin: 'London St Pancras',
            destination: 'Paris Gare du Nord',
            departureTime: '2026-12-20T09:00:00Z',
            arrivalTime: '2026-12-20T12:16:00Z',
            durationMinutes: 136,
            costUsd: 160,
            status: 'scheduled',
            isDemo: true,
          },
        ],
      },
      ctx
    )) as { items: unknown[] };
    expect(updated.items.length).toBe(1);

    const itinerary = (await tools.get('get_trip_itinerary')!.execute(
      { tripId: created.id },
      ctx
    )) as { totalDurationMinutes: number; totalTransportCostUsd: number };
    expect(itinerary.totalDurationMinutes).toBe(136);
    expect(itinerary.totalTransportCostUsd).toBe(160);
    expect(logger.hasLog('info', 'Tool create_trip invoked')).toBe(true);
  });

  it('executes Transport tools and returns PROVIDER_NOT_CONFIGURED when live keys are unset, plus lookup_train_catalog', async () => {
    const ctx = createMockContext({ logger });
    const tools = server.getTools();
    const query = { origin: 'Paris', destination: 'Amsterdam', date: '2026-12-11' };

    const flights = (await tools.get('search_flights')!.execute(query, ctx)) as {
      status: string;
      options: unknown[];
    };
    expect(flights.status).toBe('PROVIDER_NOT_CONFIGURED');
    expect(flights.options).toEqual([]);

    const trains = (await tools.get('search_trains')!.execute(query, ctx)) as {
      status: string;
      options: unknown[];
    };
    expect(trains.status).toBe('PROVIDER_NOT_CONFIGURED');
    expect(trains.options).toEqual([]);

    const buses = (await tools.get('search_buses')!.execute(query, ctx)) as {
      status: string;
      options: unknown[];
    };
    expect(buses.status).toBe('PROVIDER_NOT_CONFIGURED');
    expect(buses.options).toEqual([]);

    const catalog = (await tools.get('lookup_train_catalog')!.execute(
      { trainNumber: '02545' },
      ctx
    )) as { isLiveStatus: boolean; matches: Array<{ trainNumber: string }> };
    expect(catalog.isLiveStatus).toBe(false);
    expect(catalog.matches[0].trainNumber).toBe('02545');
  });

  it('executes Recovery disruption and impact analysis tools honestly without mock routes', async () => {
    const ctx = createMockContext({ logger });
    const tools = server.getTools();

    const disruption = (await tools.get('check_trip_disruption')!.execute(
      {
        tripId: 'trip-euro-summit',
        itineraryItemId: 'item-par-ams',
        type: 'flight_cancelled',
        reason: 'Fog at Paris CDG',
      },
      ctx
    )) as { id: string; severity: string };
    expect(disruption.severity).toBe('critical');

    const impact = (await tools.get('calculate_trip_impact')!.execute(
      { tripId: 'trip-euro-summit', disruptionId: disruption.id },
      ctx
    )) as { missedConnectionsCount: number };
    expect(impact.missedConnectionsCount).toBe(1);

    const alts = (await tools.get('find_alternative_route')!.execute(
      { tripId: 'trip-euro-summit', itineraryItemId: 'item-par-ams' },
      ctx
    )) as { options: unknown[] };
    expect(alts.options).toEqual([]);
  });

  it('executes Budget tools (get_trip_budget, add_trip_expense, calculate_budget_impact)', async () => {
    const ctx = createMockContext({ logger });
    const tools = server.getTools();

    const budgetBefore = (await tools.get('get_trip_budget')!.execute(
      { tripId: 'trip-euro-summit' },
      ctx
    )) as { spentUsd: number };
    expect(budgetBefore.spentUsd).toBeGreaterThan(0);

    const expense = (await tools.get('add_trip_expense')!.execute(
      {
        tripId: 'trip-euro-summit',
        category: 'recovery_fee',
        description: 'Rail rebooking fee (DEMO)',
        amountUsd: 45,
        paidBy: 'Maya Chen',
      },
      ctx
    )) as { amountUsd: number };
    expect(expense.amountUsd).toBe(45);

    const impact = (await tools.get('calculate_budget_impact')!.execute(
      { tripId: 'trip-euro-summit', additionalCostUsd: 120, refundUsd: 210 },
      ctx
    )) as { netDeltaUsd: number; wouldExceedBudget: boolean };
    expect(impact.netDeltaUsd).toBe(-90);
    expect(impact.wouldExceedBudget).toBe(false);
  });
});
