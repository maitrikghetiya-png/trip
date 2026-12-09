import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { Pool } from 'pg';
import { createServices, type AppServices } from '../mcp/container.js';
import { sanitizeDbError } from '../db/repository.js';
import type { RecoveryPlan } from '../types/domain.js';

/**
 * PostgreSQL persistence tests.
 *
 * These run against a REAL PostgreSQL database supplied through the
 * TEST_DATABASE_URL environment variable (never mocked) so "survives a restart"
 * is proven by reloading state from disk, not from an in-process cache:
 *
 *   TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/trippivot_test npm test
 *
 * When TEST_DATABASE_URL is not set the suite is skipped. The error-handling
 * tests below do not need a database and always run.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL?.trim();
const HAS_DB = Boolean(TEST_DATABASE_URL);

const createdTripIds = new Set<string>();
let admin: Pool | null = null;

async function boot(): Promise<AppServices> {
  process.env.DATABASE_URL = TEST_DATABASE_URL;
  const services = createServices();
  await services.repo.init();
  const status = services.repo.getStorageStatus();
  // Never let a silent memory fallback masquerade as a persistence pass.
  expect(status.backend).toBe('postgresql');
  return services;
}

describe.skipIf(!HAS_DB)('PostgreSQL persistence (real database)', () => {
  beforeAll(() => {
    admin = new Pool({ connectionString: TEST_DATABASE_URL });
  });

  afterAll(async () => {
    if (admin) {
      for (const id of createdTripIds) {
        await admin.query('DELETE FROM trips WHERE id = $1', [id]).catch(() => {});
      }
      await admin.end();
    }
    delete process.env.DATABASE_URL;
  });

  it('stores a user-created trip and retrieves it after an API restart', async () => {
    const server = await boot();
    const trip = await server.tripService.createTrip({
      title: 'Persistence Smoke Trip',
      origin: 'Delhi',
      destination: 'Mumbai',
      startDate: '2027-02-01',
      endDate: '2027-02-03',
      budgetUsd: 420,
      originIata: 'DEL',
      destinationIata: 'BOM',
    });
    createdTripIds.add(trip.id);
    expect(trip.isDemo).toBe(false);
    await server.repo.close();

    // Simulate an API restart: brand-new repository, state must come from PostgreSQL.
    const restarted = await boot();
    const reloaded = restarted.tripService.getTrip(trip.id);
    expect(reloaded.title).toBe('Persistence Smoke Trip');
    expect(reloaded.origin).toBe('Delhi');
    expect(reloaded.isDemo).toBe(false);
    expect(reloaded.originIata).toBe('DEL');
    expect(reloaded.destinationIata).toBe('BOM');

    // Existing trip-selection logic keeps working: demo seed data stays separate.
    const all = restarted.tripService.listTrips();
    expect(all.some((t) => t.id === trip.id && !t.isDemo)).toBe(true);
    expect(all.some((t) => t.isDemo)).toBe(true);
    await restarted.repo.close();
  });

  it('keeps an approved recovery segment attached to the correct trip after restart', async () => {
    const server = await boot();
    const trip = await server.tripService.createTrip({
      title: 'Recovery Persistence Trip',
      origin: 'Bengaluru',
      destination: 'Kochi',
      startDate: '2027-03-05',
      endDate: '2027-03-07',
      budgetUsd: 650,
    });
    createdTripIds.add(trip.id);

    await server.tripService.addSegment({
      tripId: trip.id,
      mode: 'flight',
      provider: 'Test Air',
      carrierCode: 'TST-101',
      origin: 'Bengaluru BLR',
      destination: 'Kochi COK',
      departureTime: '2027-03-05T08:00:00Z',
      arrivalTime: '2027-03-05T09:20:00Z',
      durationMinutes: 80,
      costUsd: 120,
    });

    const withSeg = server.tripService.getTrip(trip.id);
    const disruptedSegmentId = withSeg.segments[0].id;

    await server.recoveryService.reportAndAnalyzeDisruption({
      tripId: trip.id,
      segmentId: disruptedSegmentId,
      type: 'flight_cancelled',
      reason: 'Test storm closure',
    });
    const widget = await server.recoveryService.generateRecoveryPlan(trip.id);
    const optionId = widget.options[0].id;

    await server.recoveryService.applyRecoveryPlan({
      planId: widget.planId,
      optionId,
      explicitUserApproval: true,
      approvedBy: 'Test Approver',
    });
    await server.repo.close();

    // Restart: the approved recovery itinerary and its plan must live in PostgreSQL.
    const restarted = await boot();
    const reloaded = restarted.tripService.getTrip(trip.id);
    expect(reloaded.status).toBe('recovered');

    const recoverySegments = reloaded.segments.filter((s) => s.status === 'recovered');
    expect(recoverySegments.length).toBeGreaterThan(0);
    // The recovery segments replaced the disrupted one, so it must be gone.
    expect(reloaded.segments.some((s) => s.id === disruptedSegmentId)).toBe(false);

    const plans = restarted.repo.listRecoveryPlans(trip.id);
    const approvedPlan = plans.find((p) => p.id === widget.planId);
    expect(approvedPlan?.status).toBe('approved');
    expect(approvedPlan?.tripId).toBe(trip.id);
    expect(approvedPlan?.approvedBy).toBe('Test Approver');

    // The disruption must still be recorded against the trip (resolved).
    const disruptions = restarted.repo.listDisruptions(trip.id);
    expect(disruptions.some((d) => d.resolved)).toBe(true);
    await restarted.repo.close();
  });

  it('mirrors a live-engine recovery plan into PostgreSQL by recording its disruption first', async () => {
    const server = await boot();
    const trip = await server.tripService.createTrip({
      title: 'Live Engine Recovery Trip',
      origin: 'Delhi',
      destination: 'Mumbai',
      startDate: '2027-06-01',
      endDate: '2027-06-03',
      budgetUsd: 500,
    });
    createdTripIds.add(trip.id);

    const withSeg = await server.tripService.addSegment({
      tripId: trip.id,
      mode: 'flight',
      provider: 'Live Air',
      carrierCode: 'LA-1',
      origin: 'Delhi DEL',
      destination: 'Mumbai BOM',
      departureTime: '2027-06-01T09:00:00Z',
      arrivalTime: '2027-06-01T11:00:00Z',
      durationMinutes: 120,
      costUsd: 130,
    });
    const segmentId = withSeg.segments[0].id;

    // A plan produced by the standalone SmartRoute engine references a disruption
    // id that PostgreSQL has never seen. Saving the plan first must fail the FK:
    // this is the exact bug that broke POST /recovery/smartroute.
    const plan = {
      id: 'plan-live-smoke',
      tripId: trip.id,
      disruptionId: 'dis-live-engine-1',
      createdAt: new Date().toISOString(),
      status: 'pending_approval',
      impactAnalysis: { tripId: trip.id, disruption: { id: 'dis-live-engine-1' } },
      options: [],
    } as unknown as RecoveryPlan;
    await expect(server.repo.saveRecoveryPlan({ ...plan })).rejects.toThrow(/foreign key/i);

    // The fixed ordering: persist the disruption, then the plan.
    await server.repo.saveDisruption({
      id: 'dis-live-engine-1',
      tripId: trip.id,
      segmentId,
      type: 'flight_delayed',
      severity: 'high',
      delayMinutes: 180,
      reason: 'Live engine disruption',
      reportedAt: new Date().toISOString(),
      resolved: false,
    });
    await server.repo.saveRecoveryPlan({ ...plan });
    await server.repo.close();

    const restarted = await boot();
    expect(restarted.repo.listRecoveryPlans(trip.id).some((p) => p.id === 'plan-live-smoke')).toBe(true);
    expect(
      restarted.repo.listDisruptions(trip.id).some((d) => d.id === 'dis-live-engine-1')
    ).toBe(true);
    await restarted.repo.close();
  });

  it('does not leak itinerary segments when switching between trips after restart', async () => {
    const server = await boot();
    const tripA = await server.tripService.createTrip({
      title: 'Isolation Trip A',
      origin: 'Chennai',
      destination: 'Madurai',
      startDate: '2027-04-01',
      endDate: '2027-04-02',
      budgetUsd: 200,
    });
    const tripB = await server.tripService.createTrip({
      title: 'Isolation Trip B',
      origin: 'Pune',
      destination: 'Nashik',
      startDate: '2027-04-03',
      endDate: '2027-04-04',
      budgetUsd: 210,
    });
    createdTripIds.add(tripA.id);
    createdTripIds.add(tripB.id);

    await server.tripService.addSegment({
      tripId: tripA.id,
      mode: 'train',
      provider: 'Test Rail A',
      carrierCode: 'TRA-1',
      origin: 'Chennai',
      destination: 'Madurai',
      departureTime: '2027-04-01T06:00:00Z',
      arrivalTime: '2027-04-01T12:00:00Z',
      durationMinutes: 360,
      costUsd: 30,
    });
    await server.tripService.addSegment({
      tripId: tripB.id,
      mode: 'bus',
      provider: 'Test Bus B',
      carrierCode: 'TBB-9',
      origin: 'Pune',
      destination: 'Nashik',
      departureTime: '2027-04-03T07:00:00Z',
      arrivalTime: '2027-04-03T11:00:00Z',
      durationMinutes: 240,
      costUsd: 20,
    });
    await server.repo.close();

    const restarted = await boot();
    const a = restarted.tripService.getTrip(tripA.id);
    const b = restarted.tripService.getTrip(tripB.id);

    expect(a.segments).toHaveLength(1);
    expect(b.segments).toHaveLength(1);
    expect(a.segments[0].carrierCode).toBe('TRA-1');
    expect(b.segments[0].carrierCode).toBe('TBB-9');
    expect(a.segments.some((s) => s.tripId !== tripA.id)).toBe(false);
    expect(b.segments.some((s) => s.tripId !== tripB.id)).toBe(false);
    await restarted.repo.close();
  });
});

describe('database error handling', () => {
  const UNREACHABLE_URL =
    'postgresql://testuser:supersecretpw@127.0.0.1:59999/trippivot_missing';

  it('masks the DATABASE_URL and credentials in error text', () => {
    const raw = `connect ECONNREFUSED ${UNREACHABLE_URL}`;
    const clean = sanitizeDbError(new Error(raw), UNREACHABLE_URL);
    expect(clean).not.toContain('supersecretpw');
    expect(clean).not.toContain(UNREACHABLE_URL);
    expect(clean).toContain('[DATABASE_URL]');
  });

  it('logs PostgreSQL connection failures on the server with credentials masked', async () => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const prevNodeEnv = process.env.NODE_ENV;
    const prevUrl = process.env.DATABASE_URL;
    try {
      process.env.NODE_ENV = 'development';
      process.env.DATABASE_URL = UNREACHABLE_URL;
      const server = createServices();
      await server.repo.init();
      const logged = spy.mock.calls.map((call) => call.join(' ')).join('\n');
      expect(logged).toMatch(/PostgreSQL connection failed/i);
      expect(logged).not.toContain('supersecretpw');
      await server.repo.close();
    } finally {
      spy.mockRestore();
      process.env.NODE_ENV = prevNodeEnv;
      process.env.DATABASE_URL = prevUrl;
    }
  });

  it('falls back to memory in development with a sanitized status note', async () => {
    const prevNodeEnv = process.env.NODE_ENV;
    const prevUrl = process.env.DATABASE_URL;
    try {
      process.env.NODE_ENV = 'development';
      process.env.DATABASE_URL = UNREACHABLE_URL;
      const server = createServices();
      await server.repo.init();
      const status = server.repo.getStorageStatus();
      expect(status.backend).toBe('memory');
      expect(status.connected).toBe(false);
      expect(status.note).not.toContain('supersecretpw');
      await server.repo.close();
    } finally {
      process.env.NODE_ENV = prevNodeEnv;
      process.env.DATABASE_URL = prevUrl;
    }
  });

  it('refuses to silently fall back to memory in production', async () => {
    const prevNodeEnv = process.env.NODE_ENV;
    const prevReqDb = process.env.REQUIRE_DATABASE;
    const prevUrl = process.env.DATABASE_URL;
    try {
      process.env.NODE_ENV = 'production';
      process.env.REQUIRE_DATABASE = 'true';
      process.env.DATABASE_URL = UNREACHABLE_URL;
      const server = createServices();
      await expect(server.repo.init()).rejects.toThrow(/production/i);
      await server.repo.close();
    } finally {
      process.env.NODE_ENV = prevNodeEnv;
      if (prevReqDb === undefined) delete process.env.REQUIRE_DATABASE;
      else process.env.REQUIRE_DATABASE = prevReqDb;
      process.env.DATABASE_URL = prevUrl;
    }
  });

  it('reports memory storage when DATABASE_URL is not configured (development)', async () => {
    const prevNodeEnv = process.env.NODE_ENV;
    const prevUrl = process.env.DATABASE_URL;
    try {
      process.env.NODE_ENV = 'development';
      delete process.env.DATABASE_URL;
      const server = createServices();
      await server.repo.init();
      const status = server.repo.getStorageStatus();
      expect(status.backend).toBe('memory');
      expect(status.connected).toBe(false);
      expect(status.note).toMatch(/DATABASE_URL is not set/i);
      await server.repo.close();
    } finally {
      process.env.NODE_ENV = prevNodeEnv;
      if (prevUrl === undefined) delete process.env.DATABASE_URL;
      else process.env.DATABASE_URL = prevUrl;
    }
  });

  it('refuses to fall back to memory when DATABASE_URL is missing in production', async () => {
    const prevNodeEnv = process.env.NODE_ENV;
    const prevReqDb = process.env.REQUIRE_DATABASE;
    const prevUrl = process.env.DATABASE_URL;
    try {
      process.env.NODE_ENV = 'production';
      process.env.REQUIRE_DATABASE = 'true';
      delete process.env.DATABASE_URL;
      const server = createServices();
      await expect(server.repo.init()).rejects.toThrow(/production/i);
      await server.repo.close();
    } finally {
      process.env.NODE_ENV = prevNodeEnv;
      if (prevReqDb === undefined) delete process.env.REQUIRE_DATABASE;
      else process.env.REQUIRE_DATABASE = prevReqDb;
      if (prevUrl === undefined) delete process.env.DATABASE_URL;
      else process.env.DATABASE_URL = prevUrl;
    }
  });
});
