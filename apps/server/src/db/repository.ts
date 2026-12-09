import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Pool, type PoolConfig } from 'pg';
import type {
  Trip,
  Segment,
  Disruption,
  RecoveryPlan,
  Expense,
  Collaborator,
  TripComment,
  McpToolExecutionLog,
} from '../types/domain.js';
import {
  DEMO_TRIPS,
  DEMO_DISRUPTIONS,
  DEMO_EXPENSES,
  DEMO_COLLABORATORS,
  DEMO_COMMENTS,
} from './seedData.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function deepClone<T>(val: T): T {
  return JSON.parse(JSON.stringify(val)) as T;
}

/**
 * Strip the database URL / credentials out of any error text so a connection
 * failure can be logged and surfaced in the health payload without leaking
 * secrets to logs or the frontend.
 */
export function sanitizeDbError(err: unknown, databaseUrl?: string): string {
  let message = err instanceof Error ? err.message : String(err);
  if (databaseUrl) message = message.split(databaseUrl).join('[DATABASE_URL]');
  // Mask credentials in any postgres:// or postgresql:// connection string.
  message = message.replace(/postgres(?:ql)?:\/\/[^\s'"]+/gi, '[DATABASE_URL]');
  return message;
}

/** Resolve TLS for hosted PostgreSQL without hardcoding it. */
function resolveSsl(databaseUrl: string): PoolConfig['ssl'] {
  const flag = process.env.DATABASE_SSL?.trim().toLowerCase();
  if (flag === 'true' || flag === 'require') return { rejectUnauthorized: false };
  if (flag === 'false' || flag === 'disable') return undefined;
  if (/sslmode=(require|verify-ca|verify-full)/i.test(databaseUrl)) return { rejectUnauthorized: false };
  return undefined;
}

/**
 * Load the canonical SQL schema. It lives next to this file in dev
 * (src/db/schema.sql) and is copied into dist/db/schema.sql at build time, but
 * we also probe the workspace copy so `node dist/index.js` can never silently
 * start without a schema because of a missing build artifact.
 */
function readSchemaSql(): string {
  const candidates = [
    path.join(__dirname, 'schema.sql'), // src/db (tsx) or dist/db (node)
    path.resolve(process.cwd(), 'src/db/schema.sql'),
    path.resolve(process.cwd(), 'db/schema.sql'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return fs.readFileSync(candidate, 'utf-8');
  }
  throw new Error(
    `Database schema file (schema.sql) not found. Looked in: ${candidates.join(', ')}`
  );
}

/** True when the process must refuse to run without a working database. */
function isDatabaseRequired(): boolean {
  return (
    (process.env.NODE_ENV ?? '').toLowerCase() === 'production' &&
    process.env.REQUIRE_DATABASE === 'true'
  );
}

function isPlaceholderDatabaseUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.trim().toLowerCase();
    return !host || host === 'host' || host === '<host>' || host === 'your-host';
  } catch {
    return /@host(?::\d+)?\//i.test(rawUrl);
  }
}

export class TripPivotRepository {
  private pool: Pool | null = null;
  private pgReady = false;
  private pgError: string | null = null;

  // In-memory store (used seamlessly when PostgreSQL is not configured/running, and as a fast cache)
  private trips: Map<string, Trip> = new Map();
  private disruptions: Map<string, Disruption> = new Map();
  private recoveryPlans: Map<string, RecoveryPlan> = new Map();
  private expenses: Map<string, Expense> = new Map();
  private collaborators: Map<string, Collaborator> = new Map();
  private comments: Map<string, TripComment> = new Map();
  private mcpLogs: McpToolExecutionLog[] = [];

  constructor() {
    this.loadSeedIntoMemory();
  }

  private loadSeedIntoMemory(): void {
    this.trips.clear();
    this.disruptions.clear();
    this.recoveryPlans.clear();
    this.expenses.clear();
    this.collaborators.clear();
    this.comments.clear();

    for (const t of DEMO_TRIPS) this.trips.set(t.id, deepClone(t));
    for (const d of DEMO_DISRUPTIONS) this.disruptions.set(d.id, deepClone(d));
    for (const e of DEMO_EXPENSES) this.expenses.set(e.id, deepClone(e));
    for (const c of DEMO_COLLABORATORS) this.collaborators.set(c.id, deepClone(c));
    for (const cm of DEMO_COMMENTS) this.comments.set(cm.id, deepClone(cm));
  }

  async init(): Promise<void> {
    const databaseUrl = process.env.DATABASE_URL?.trim();
    const required = isDatabaseRequired();
    if (!databaseUrl || isPlaceholderDatabaseUrl(databaseUrl)) {
      this.pgReady = false;
      this.pgError = !databaseUrl
        ? 'DATABASE_URL is not set'
        : 'DATABASE_URL is not configured (placeholder host)';
      const logFn = required ? console.error : console.warn;
      logFn(
        JSON.stringify({
          level: required ? 'error' : 'warn',
          timestamp: new Date().toISOString(),
          message: `${this.pgError}; PostgreSQL persistence is disabled`,
          storage: 'memory',
        })
      );
      if (required) {
        throw new Error(
          'DATABASE_URL is required in production but was not set. Refusing to silently fall back to the in-memory store.'
        );
      }
      return;
    }

    try {
      this.pool = new Pool({
        connectionString: databaseUrl,
        connectionTimeoutMillis: 2500,
        ssl: resolveSsl(databaseUrl),
      });
      await this.pool.query('SELECT 1');
      await this.ensureSchema();
      await this.seedPgIfEmpty();
      await this.syncFromPg();
      this.pgReady = true;
      this.pgError = null;
    } catch (err) {
      this.pgReady = false;
      this.pgError = sanitizeDbError(err, databaseUrl);
      if (this.pool) {
        await this.pool.end().catch(() => {});
        this.pool = null;
      }
      const logFn = required ? console.error : console.warn;
      // Surface the failure on the server logs (credentials masked) so an
      // operator can see why PostgreSQL was not reached without triggering fatal errors on fallback.
      logFn(
        JSON.stringify({
          level: required ? 'error' : 'warn',
          timestamp: new Date().toISOString(),
          message: required
            ? 'PostgreSQL connection failed and NODE_ENV=production forbids the in-memory fallback'
            : 'PostgreSQL connection failed; falling back to the in-memory demo store',
          storage: 'memory',
          database: this.pgError,
        })
      );
      if (required) {
        throw new Error(
          `PostgreSQL is unavailable and NODE_ENV=production forbids the in-memory fallback: ${this.pgError}`
        );
      }
    }
  }

  getStorageStatus(): { backend: 'postgresql' | 'memory'; connected: boolean; note: string } {
    return {
      backend: this.pgReady ? 'postgresql' : 'memory',
      connected: this.pgReady,
      note: this.pgReady
        ? 'Connected to PostgreSQL'
        : this.pgError || 'Running with in-memory demo store',
    };
  }

  async ensureSchema(): Promise<void> {
    if (!this.pool) return;
    const sql = readSchemaSql();
    await this.pool.query(sql);
  }

  async seedPgIfEmpty(): Promise<void> {
    if (!this.pool) return;
    const { rows } = await this.pool.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM trips');
    if (Number(rows[0]?.count ?? 0) > 0) return;

    for (const trip of DEMO_TRIPS) {
      await this.insertTripPg(trip);
    }
    for (const exp of DEMO_EXPENSES) {
      await this.insertExpensePg(exp);
    }
    for (const col of DEMO_COLLABORATORS) {
      await this.insertCollaboratorPg(col);
    }
    for (const cmt of DEMO_COMMENTS) {
      await this.insertCommentPg(cmt);
    }
  }

  private async syncFromPg(): Promise<void> {
    if (!this.pool) return;
    const tripsRes = await this.pool.query('SELECT * FROM trips ORDER BY created_at DESC');
    const segsRes = await this.pool.query('SELECT * FROM segments ORDER BY order_index ASC');
    const disRes = await this.pool.query('SELECT * FROM disruptions ORDER BY reported_at DESC');
    const plansRes = await this.pool.query('SELECT * FROM recovery_plans ORDER BY created_at DESC');
    const expRes = await this.pool.query('SELECT * FROM expenses ORDER BY created_at DESC');
    const colRes = await this.pool.query('SELECT * FROM collaborators ORDER BY joined_at ASC');
    const cmtRes = await this.pool.query('SELECT * FROM trip_comments ORDER BY created_at ASC');

    this.trips.clear();
    const segsByTrip = new Map<string, Segment[]>();
    for (const row of segsRes.rows) {
      const seg: Segment = {
        id: row.id,
        tripId: row.trip_id,
        orderIndex: Number(row.order_index),
        mode: row.mode,
        provider: row.provider,
        carrierCode: row.carrier_code,
        origin: row.origin,
        destination: row.destination,
        departureTime: row.departure_time,
        arrivalTime: row.arrival_time,
        durationMinutes: Number(row.duration_minutes),
        costUsd: Number(row.cost_usd),
        status: row.status,
        bookingRef: row.booking_ref ?? undefined,
        isDemo: Boolean(row.is_demo),
        notes: row.notes ?? undefined,
      };
      const list = segsByTrip.get(seg.tripId) ?? [];
      list.push(seg);
      segsByTrip.set(seg.tripId, list);
    }

    for (const row of tripsRes.rows) {
      this.trips.set(row.id, {
        id: row.id,
        title: row.title,
        description: row.description,
        origin: row.origin,
        destination: row.destination,
        originIata: row.origin_iata ?? undefined,
        destinationIata: row.destination_iata ?? undefined,
        originRailCode: row.origin_rail_code ?? undefined,
        destinationRailCode: row.destination_rail_code ?? undefined,
        startDate: row.start_date,
        endDate: row.end_date,
        budgetUsd: Number(row.budget_usd),
        currency: row.currency,
        status: row.status,
        isDemo: Boolean(row.is_demo),
        createdAt: new Date(row.created_at).toISOString(),
        updatedAt: new Date(row.updated_at).toISOString(),
        segments: segsByTrip.get(row.id) ?? [],
      });
    }

    this.disruptions.clear();
    for (const row of disRes.rows) {
      this.disruptions.set(row.id, {
        id: row.id,
        tripId: row.trip_id,
        segmentId: row.segment_id ?? '',
        type: row.type,
        severity: row.severity,
        delayMinutes: Number(row.delay_minutes),
        reason: row.reason,
        reportedAt: new Date(row.reported_at).toISOString(),
        resolved: Boolean(row.resolved),
      });
    }

    this.recoveryPlans.clear();
    for (const row of plansRes.rows) {
      const payload = row.payload as RecoveryPlan;
      this.recoveryPlans.set(row.id, {
        ...payload,
        status: row.status,
        approvedBy: row.approved_by ?? undefined,
        approvedAt: row.approved_at ? new Date(row.approved_at).toISOString() : undefined,
        selectedOptionId: row.selected_option_id ?? undefined,
      });
    }

    this.expenses.clear();
    for (const row of expRes.rows) {
      this.expenses.set(row.id, {
        id: row.id,
        tripId: row.trip_id,
        category: row.category,
        description: row.description,
        amountUsd: Number(row.amount_usd),
        paidBy: row.paid_by,
        createdAt: new Date(row.created_at).toISOString(),
      });
    }

    this.collaborators.clear();
    for (const row of colRes.rows) {
      this.collaborators.set(row.id, {
        id: row.id,
        tripId: row.trip_id,
        name: row.name,
        email: row.email,
        role: row.role,
        avatarColor: row.avatar_color,
        joinedAt: new Date(row.joined_at).toISOString(),
      });
    }

    this.comments.clear();
    for (const row of cmtRes.rows) {
      this.comments.set(row.id, {
        id: row.id,
        tripId: row.trip_id,
        authorName: row.author_name,
        message: row.message,
        recoveryOptionId: row.recovery_option_id ?? undefined,
        createdAt: new Date(row.created_at).toISOString(),
      });
    }
  }

  /**
   * Run a PostgreSQL statement and re-throw any failure with the connection
   * string / credentials stripped, so a write error can be logged or returned to
   * the client without ever leaking DATABASE_URL.
   */
  private async runPg<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (err) {
      throw new Error(`Database error: ${sanitizeDbError(err, process.env.DATABASE_URL)}`);
    }
  }

  private async insertTripPg(trip: Trip): Promise<void> {
    if (!this.pool) return;
    await this.runPg(() =>
      this.pool!.query(
        `INSERT INTO trips (id, title, description, origin, destination, origin_iata, destination_iata, origin_rail_code, destination_rail_code, start_date, end_date, budget_usd, currency, status, is_demo, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
       ON CONFLICT (id) DO UPDATE SET
         title = EXCLUDED.title, description = EXCLUDED.description, origin = EXCLUDED.origin,
         destination = EXCLUDED.destination, origin_iata = EXCLUDED.origin_iata,
         destination_iata = EXCLUDED.destination_iata, origin_rail_code = EXCLUDED.origin_rail_code,
         destination_rail_code = EXCLUDED.destination_rail_code,
         start_date = EXCLUDED.start_date, end_date = EXCLUDED.end_date,
         budget_usd = EXCLUDED.budget_usd, status = EXCLUDED.status, updated_at = EXCLUDED.updated_at`,
        [
          trip.id,
          trip.title,
          trip.description,
          trip.origin,
          trip.destination,
          trip.originIata ?? null,
          trip.destinationIata ?? null,
          trip.originRailCode ?? null,
          trip.destinationRailCode ?? null,
          trip.startDate,
          trip.endDate,
          trip.budgetUsd,
          trip.currency,
          trip.status,
          trip.isDemo,
          trip.createdAt,
          trip.updatedAt,
        ]
      )
    );
    // Persist segments non-destructively: upsert each segment and remove only
    // segments that are no longer part of the trip. We must NOT blanket-DELETE
    // the trip's segments before re-inserting, because disruptions/recovery_plans
    // reference segments(id) — a delete-all would cascade away approved recovery
    // history (see schema.sql ON DELETE SET NULL comments).
    const segmentIds = trip.segments.map((s) => s.id);
    await this.runPg(() =>
      this.pool!.query('DELETE FROM segments WHERE trip_id = $1 AND NOT (id = ANY($2::text[]))', [
        trip.id,
        segmentIds,
      ])
    );
    for (const seg of trip.segments) {
      await this.runPg(() =>
        this.pool!.query(
          `INSERT INTO segments (id, trip_id, order_index, mode, provider, carrier_code, origin, destination, departure_time, arrival_time, duration_minutes, cost_usd, status, booking_ref, is_demo, notes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
         ON CONFLICT (id) DO UPDATE SET
           trip_id = EXCLUDED.trip_id,
           order_index = EXCLUDED.order_index,
           mode = EXCLUDED.mode,
           provider = EXCLUDED.provider,
           carrier_code = EXCLUDED.carrier_code,
           origin = EXCLUDED.origin,
           destination = EXCLUDED.destination,
           departure_time = EXCLUDED.departure_time,
           arrival_time = EXCLUDED.arrival_time,
           duration_minutes = EXCLUDED.duration_minutes,
           cost_usd = EXCLUDED.cost_usd,
           status = EXCLUDED.status,
           booking_ref = EXCLUDED.booking_ref,
           is_demo = EXCLUDED.is_demo,
           notes = EXCLUDED.notes`,
          [
            seg.id,
            seg.tripId,
            seg.orderIndex,
            seg.mode,
            seg.provider,
            seg.carrierCode,
            seg.origin,
            seg.destination,
            seg.departureTime,
            seg.arrivalTime,
            seg.durationMinutes,
            seg.costUsd,
            seg.status,
            seg.bookingRef ?? null,
            seg.isDemo,
            seg.notes ?? null,
          ]
        )
      );
    }
  }

  private async insertExpensePg(exp: Expense): Promise<void> {
    if (!this.pool) return;
    await this.runPg(() =>
      this.pool!.query(
        `INSERT INTO expenses (id, trip_id, category, description, amount_usd, paid_by, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (id) DO NOTHING`,
        [exp.id, exp.tripId, exp.category, exp.description, exp.amountUsd, exp.paidBy, exp.createdAt]
      )
    );
  }

  private async insertCollaboratorPg(col: Collaborator): Promise<void> {
    if (!this.pool) return;
    await this.runPg(() =>
      this.pool!.query(
        `INSERT INTO collaborators (id, trip_id, name, email, role, avatar_color, joined_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (id) DO NOTHING`,
        [col.id, col.tripId, col.name, col.email, col.role, col.avatarColor, col.joinedAt]
      )
    );
  }

  private async insertCommentPg(cmt: TripComment): Promise<void> {
    if (!this.pool) return;
    await this.runPg(() =>
      this.pool!.query(
        `INSERT INTO trip_comments (id, trip_id, author_name, message, recovery_option_id, created_at)
       VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (id) DO NOTHING`,
        [cmt.id, cmt.tripId, cmt.authorName, cmt.message, cmt.recoveryOptionId ?? null, cmt.createdAt]
      )
    );
  }

  // --- Trips & Segments ---
  listTrips(): Trip[] {
    return Array.from(this.trips.values())
      .map((t) => deepClone(t))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  getTrip(id: string): Trip | undefined {
    const trip = this.trips.get(id);
    return trip ? deepClone(trip) : undefined;
  }

  async saveTrip(trip: Trip): Promise<Trip> {
    const normalized: Trip = {
      ...deepClone(trip),
      segments: [...trip.segments]
        .sort((a, b) => a.orderIndex - b.orderIndex)
        .map((s, idx) => ({ ...s, orderIndex: idx })),
      updatedAt: new Date().toISOString(),
    };
    // Write-through to PostgreSQL first so a failure surfaces to the caller
    // instead of being masked by an in-memory-only update.
    if (this.pgReady) {
      await this.insertTripPg(normalized);
    }
    this.trips.set(normalized.id, normalized);
    return deepClone(normalized);
  }

  // --- Disruptions ---
  listDisruptions(tripId?: string): Disruption[] {
    return Array.from(this.disruptions.values())
      .filter((d) => (!tripId ? true : d.tripId === tripId))
      .map((d) => deepClone(d))
      .sort((a, b) => b.reportedAt.localeCompare(a.reportedAt));
  }

  async saveDisruption(disruption: Disruption): Promise<Disruption> {
    const copy = deepClone(disruption);
    this.disruptions.set(copy.id, copy);
    if (this.pgReady && this.pool) {
      await this.runPg(() =>
        this.pool!.query(
          `INSERT INTO disruptions (id, trip_id, segment_id, type, severity, delay_minutes, reason, reported_at, resolved)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         ON CONFLICT (id) DO UPDATE SET resolved = EXCLUDED.resolved, delay_minutes = EXCLUDED.delay_minutes`,
          [
            copy.id,
            copy.tripId,
            copy.segmentId,
            copy.type,
            copy.severity,
            copy.delayMinutes,
            copy.reason,
            copy.reportedAt,
            copy.resolved,
          ]
        )
      );
    }
    return deepClone(copy);
  }

  // --- Recovery Plans ---
  listRecoveryPlans(tripId?: string): RecoveryPlan[] {
    return Array.from(this.recoveryPlans.values())
      .filter((p) => (!tripId ? true : p.tripId === tripId))
      .map((p) => deepClone(p))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  getRecoveryPlan(planId: string): RecoveryPlan | undefined {
    const p = this.recoveryPlans.get(planId);
    return p ? deepClone(p) : undefined;
  }

  async saveRecoveryPlan(plan: RecoveryPlan): Promise<RecoveryPlan> {
    const copy = deepClone(plan);
    this.recoveryPlans.set(copy.id, copy);
    if (this.pgReady && this.pool) {
      await this.runPg(() =>
        this.pool!.query(
          `INSERT INTO recovery_plans (id, trip_id, disruption_id, created_at, status, approved_by, approved_at, selected_option_id, payload)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         ON CONFLICT (id) DO UPDATE SET
           status = EXCLUDED.status,
           approved_by = EXCLUDED.approved_by,
           approved_at = EXCLUDED.approved_at,
           selected_option_id = EXCLUDED.selected_option_id,
           payload = EXCLUDED.payload`,
          [
            copy.id,
            copy.tripId,
            copy.disruptionId,
            copy.createdAt,
            copy.status,
            copy.approvedBy ?? null,
            copy.approvedAt ?? null,
            copy.selectedOptionId ?? null,
            JSON.stringify(copy),
          ]
        )
      );
    }
    return deepClone(copy);
  }

  // --- Expenses ---
  listExpenses(tripId: string): Expense[] {
    return Array.from(this.expenses.values())
      .filter((e) => e.tripId === tripId)
      .map((e) => deepClone(e))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async saveExpense(expense: Expense): Promise<Expense> {
    const copy = deepClone(expense);
    this.expenses.set(copy.id, copy);
    if (this.pgReady) {
      await this.insertExpensePg(copy);
    }
    return deepClone(copy);
  }

  getExpense(expenseId: string): Expense | undefined {
    const exp = this.expenses.get(expenseId);
    return exp ? deepClone(exp) : undefined;
  }

  async updateExpense(expense: Expense): Promise<Expense> {
    const copy = deepClone(expense);
    this.expenses.set(copy.id, copy);
    if (this.pgReady && this.pool) {
      await this.runPg(() =>
        this.pool!.query(
          `UPDATE expenses SET category = $1, description = $2, amount_usd = $3, paid_by = $4 WHERE id = $5`,
          [copy.category, copy.description, copy.amountUsd, copy.paidBy, copy.id]
        )
      );
    }
    return deepClone(copy);
  }

  // --- Collaborators & Comments ---
  listCollaborators(tripId: string): Collaborator[] {
    return Array.from(this.collaborators.values())
      .filter((c) => c.tripId === tripId)
      .map((c) => deepClone(c));
  }

  async saveCollaborator(col: Collaborator): Promise<Collaborator> {
    const copy = deepClone(col);
    this.collaborators.set(copy.id, copy);
    if (this.pgReady) {
      await this.insertCollaboratorPg(copy);
    }
    return deepClone(copy);
  }

  listComments(tripId: string): TripComment[] {
    return Array.from(this.comments.values())
      .filter((c) => c.tripId === tripId)
      .map((c) => deepClone(c))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async saveComment(comment: TripComment): Promise<TripComment> {
    const copy = deepClone(comment);
    this.comments.set(copy.id, copy);
    if (this.pgReady) {
      await this.insertCommentPg(copy);
    }
    return deepClone(copy);
  }

  // --- MCP Logs ---
  recordMcpLog(log: McpToolExecutionLog): void {
    this.mcpLogs.unshift(log);
    if (this.mcpLogs.length > 50) {
      this.mcpLogs.length = 50;
    }
  }

  listMcpLogs(): McpToolExecutionLog[] {
    return deepClone(this.mcpLogs);
  }

  async close(): Promise<void> {
    if (this.pool) {
      await this.pool.end();
      this.pool = null;
    }
  }
}
