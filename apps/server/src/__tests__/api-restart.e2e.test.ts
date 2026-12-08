import { describe, it, expect, afterAll } from 'vitest';
import { spawn, type ChildProcess } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';

/**
 * End-to-end API restart proof.
 *
 * This test starts the REAL API server as a child process against a real
 * PostgreSQL database, creates a trip over HTTP, approves a SmartRoute recovery,
 * then genuinely kills and restarts the server process and confirms the trip and
 * its approved itinerary are still served from PostgreSQL.
 *
 * Requires TEST_DATABASE_URL (same database used by persistence.test.ts).
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL?.trim();
const HAS_DB = Boolean(TEST_DATABASE_URL);

const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PORT = 4599;
const BASE = `http://127.0.0.1:${PORT}/api`;
const createdTripIds = new Set<string>();
let admin: Pool | null = null;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function waitForHealth(child: ChildProcess): Promise<void> {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`API server exited early with code ${child.exitCode}`);
    }
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/healthz`);
      if (res.ok) {
        const body = (await res.json()) as { storage?: { backend?: string } };
        if (body.storage?.backend !== 'postgresql') {
          throw new Error(`API server started without PostgreSQL (backend=${body.storage?.backend})`);
        }
        return;
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes('PostgreSQL')) throw err;
    }
    await sleep(300);
  }
  throw new Error('API server did not become healthy in time');
}

async function startApi(): Promise<{ child: ChildProcess; stop: () => Promise<void> }> {
  const child = spawn('npx', ['tsx', 'src/index.ts'], {
    cwd: serverDir,
    env: {
      ...process.env,
      NODE_ENV: 'development',
      PORT: String(PORT),
      DATABASE_URL: TEST_DATABASE_URL,
      // Force the best-effort mirroring into the standalone MCP engine to fail
      // fast (it is not required for persistence and must not stall the request).
      TRIPPIVOT_MCP_ENTRY: '/nonexistent/mcp-entry.js',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let logs = '';
  child.stdout?.on('data', (d) => (logs += d.toString()));
  child.stderr?.on('data', (d) => (logs += d.toString()));

  const stop = async () => {
    if (child.exitCode !== null) return;
    const exited = new Promise<void>((resolve) => child.once('exit', () => resolve()));
    child.kill('SIGTERM');
    await Promise.race([exited, sleep(4000).then(() => child.kill('SIGKILL'))]);
  };

  try {
    await waitForHealth(child);
  } catch (err) {
    await stop();
    throw new Error(`${(err as Error).message}\n--- server logs ---\n${logs}`);
  }
  return { child, stop };
}

describe.skipIf(!HAS_DB)('API restart E2E (real PostgreSQL)', () => {
  afterAll(async () => {
    if (admin) {
      for (const id of createdTripIds) {
        await admin.query('DELETE FROM trips WHERE id = $1', [id]).catch(() => {});
      }
      await admin.end();
    }
  });

  it('serves a trip and its approved recovery itinerary after a real server restart', async () => {
    admin = new Pool({ connectionString: TEST_DATABASE_URL });

    let tripId = '';
    const first = await startApi();
    try {
      const createRes = await fetch(`${BASE}/trips`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          title: 'E2E Restart Trip',
          origin: 'Hyderabad',
          destination: 'Visakhapatnam',
          startDate: '2027-05-01',
          endDate: '2027-05-03',
          budgetUsd: 380,
        }),
      });
      expect(createRes.status).toBe(201);
      const { trip } = (await createRes.json()) as { trip: { id: string } };
      tripId = trip.id;
      createdTripIds.add(trip.id);

      const segRes = await fetch(`${BASE}/trips/${trip.id}/segments`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          mode: 'flight',
          provider: 'E2E Air',
          carrierCode: 'E2E-1',
          origin: 'Hyderabad HYD',
          destination: 'Visakhapatnam VTZ',
          departureTime: '2027-05-01T08:00:00Z',
          arrivalTime: '2027-05-01T09:30:00Z',
          durationMinutes: 90,
          costUsd: 95,
        }),
      });
      expect(segRes.status).toBe(201);
      const { trip: withSeg } = (await segRes.json()) as {
        trip: { segments: Array<{ id: string }> };
      };
      const segmentId = withSeg.segments[0].id;

      const disruptRes = await fetch(`${BASE}/recovery/disrupt`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          tripId: trip.id,
          segmentId,
          type: 'flight_cancelled',
          reason: 'E2E cyclone closure',
        }),
      });
      expect(disruptRes.status).toBe(200);
      const disrupt = (await disruptRes.json()) as {
        plan: { planId: string; options: Array<{ id: string }> };
      };
      const planId = disrupt.plan.planId;
      const optionId = disrupt.plan.options[0].id;

      const applyRes = await fetch(`${BASE}/recovery/apply`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          planId,
          optionId,
          explicitUserApproval: true,
          approvedBy: 'E2E Approver',
        }),
      });
      expect(applyRes.status).toBe(200);
    } finally {
      await first.stop();
    }

    // --- Real restart: brand-new server process reading from PostgreSQL ---
    const second = await startApi();
    try {
      const res = await fetch(`${BASE}/trips/${tripId}`);
      expect(res.status).toBe(200);
      const body = (await res.json()) as {
        trip: { status: string; segments: Array<{ status: string }> };
        recoveryPlans: Array<{ status: string }>;
      };
      expect(body.trip.status).toBe('recovered');
      expect(body.trip.segments.some((s) => s.status === 'recovered')).toBe(true);
      expect(body.recoveryPlans.some((p) => p.status === 'approved')).toBe(true);
    } finally {
      await second.stop();
    }
  }, 90_000);
});
