import 'reflect-metadata';
import { Injectable } from '@nitrostack/core';
import { Pool } from 'pg';
import type {
  Disruption,
  Expense,
  ItineraryItem,
  RecoveryPlan,
  Trip,
} from '@trippivot/shared';

function deepClone<T>(val: T): T {
  return JSON.parse(JSON.stringify(val)) as T;
}

const SEED_TRIPS: Trip[] = [
  {
    id: 'trip-euro-summit',
    title: 'EuroTech Summit Multi-Modal Tour',
    description:
      'DEMO DATA: Multi-city business trip across London, Paris, Amsterdam, and Berlin.',
    origin: 'London',
    destination: 'Berlin',
    startDate: '2026-12-10',
    endDate: '2026-12-14',
    budgetUsd: 2400,
    currency: 'USD',
    status: 'active',
    isDemo: true,
    createdAt: '2026-12-01T09:00:00.000Z',
    updatedAt: '2026-12-07T08:30:00.000Z',
    items: [
      {
        id: 'item-lon-par',
        tripId: 'trip-euro-summit',
        orderIndex: 0,
        mode: 'train',
        provider: 'Eurostar (DEMO DATA)',
        carrierCode: 'ES-9014',
        origin: 'London St Pancras',
        destination: 'Paris Gare du Nord',
        departureTime: '2026-12-10T08:31:00Z',
        arrivalTime: '2026-12-10T11:47:00Z',
        durationMinutes: 136,
        costUsd: 165,
        status: 'scheduled',
        bookingRef: 'DEMO-ES9014',
        isDemo: true,
      },
      {
        id: 'item-par-ams',
        tripId: 'trip-euro-summit',
        orderIndex: 1,
        mode: 'flight',
        provider: 'Air France (DEMO DATA)',
        carrierCode: 'AF-1640',
        origin: 'Paris CDG',
        destination: 'Amsterdam AMS',
        departureTime: '2026-12-11T10:15:00Z',
        arrivalTime: '2026-12-11T11:40:00Z',
        durationMinutes: 85,
        costUsd: 210,
        status: 'scheduled',
        bookingRef: 'DEMO-AF1640',
        isDemo: true,
      },
      {
        id: 'item-ams-ber',
        tripId: 'trip-euro-summit',
        orderIndex: 2,
        mode: 'train',
        provider: 'DB ICE International (Demo)',
        carrierCode: 'ICE-145',
        origin: 'Amsterdam Centraal',
        destination: 'Berlin Hbf',
        departureTime: '2026-12-12T13:00:00Z',
        arrivalTime: '2026-12-12T18:52:00Z',
        durationMinutes: 352,
        costUsd: 135,
        status: 'scheduled',
        bookingRef: 'DEMO-ICE145',
        isDemo: true,
      },
    ],
  },
  {
    id: 'trip-blr-goa',
    title: 'Bengaluru to Goa Tech Retreat (DEMO DATA)',
    description:
      'DEMO DATA: Flight from Bengaluru (BLR) to Goa (GOI) with downstream airport shuttle & hotel check-in.',
    origin: 'Bengaluru',
    destination: 'Goa',
    startDate: '2026-12-15',
    endDate: '2026-12-18',
    budgetUsd: 800,
    currency: 'USD',
    status: 'active',
    isDemo: true,
    createdAt: '2026-12-05T09:00:00.000Z',
    updatedAt: '2026-12-07T09:00:00.000Z',
    items: [
      {
        id: 'item-blr-goi-flt',
        tripId: 'trip-blr-goa',
        orderIndex: 0,
        mode: 'flight',
        provider: 'IndiGo (DEMO DATA)',
        carrierCode: '6E-512',
        origin: 'Bengaluru BLR',
        destination: 'Goa GOI',
        departureTime: '2026-12-15T08:00:00Z',
        arrivalTime: '2026-12-15T09:20:00Z',
        durationMinutes: 80,
        costUsd: 110,
        status: 'scheduled',
        bookingRef: 'DEMO-6E512',
        isDemo: true,
      },
      {
        id: 'item-goi-shuttle',
        tripId: 'trip-blr-goa',
        orderIndex: 1,
        mode: 'bus',
        provider: 'Goa Coastal Shuttle (DEMO DATA)',
        carrierCode: 'GCS-10',
        origin: 'Goa GOI',
        destination: 'Calangute Beach Resort',
        departureTime: '2026-12-15T10:15:00Z',
        arrivalTime: '2026-12-15T11:15:00Z',
        durationMinutes: 60,
        costUsd: 18,
        status: 'scheduled',
        bookingRef: 'DEMO-GCS10',
        isDemo: true,
        notes: 'Activity/Hotel Check-in at Calangute Beach Resort (12:00 PM)',
      },
    ],
  },
];

const SEED_EXPENSES: Expense[] = [
  {
    id: 'exp-1',
    tripId: 'trip-euro-summit',
    category: 'transport',
    description: 'Eurostar London -> Paris (DEMO DATA)',
    amountUsd: 165,
    paidBy: 'Maya Chen',
    createdAt: '2026-12-01T10:00:00.000Z',
  },
  {
    id: 'exp-2',
    tripId: 'trip-euro-summit',
    category: 'lodging',
    description: 'Hotel Montmartre 1 night (DEMO DATA)',
    amountUsd: 220,
    paidBy: 'Liam Patel',
    createdAt: '2026-12-02T11:30:00.000Z',
  },
  {
    id: 'exp-3',
    tripId: 'trip-euro-summit',
    category: 'transport',
    description: 'Air France CDG -> AMS (DEMO DATA)',
    amountUsd: 210,
    paidBy: 'Maya Chen',
    createdAt: '2026-12-02T12:15:00.000Z',
  },
];

@Injectable()
export class TripPivotRepository {
  private pool: Pool | null = null;
  private pgConnected = false;

  private trips = new Map<string, Trip>();
  private disruptions = new Map<string, Disruption>();
  private recoveryPlans = new Map<string, RecoveryPlan>();
  private expenses = new Map<string, Expense>();

  constructor() {
    for (const t of SEED_TRIPS) this.trips.set(t.id, deepClone(t));
    for (const e of SEED_EXPENSES) this.expenses.set(e.id, deepClone(e));
  }

  async connectPgIfConfigured(): Promise<boolean> {
    const url = process.env.DATABASE_URL;
    if (!url) return false;
    try {
      this.pool = new Pool({ connectionString: url, connectionTimeoutMillis: 2000 });
      await this.pool.query('SELECT 1');
      this.pgConnected = true;
      return true;
    } catch {
      this.pgConnected = false;
      if (this.pool) {
        await this.pool.end().catch(() => {});
        this.pool = null;
      }
      return false;
    }
  }

  isPostgresConnected(): boolean {
    return this.pgConnected;
  }

  listTrips(): Trip[] {
    return Array.from(this.trips.values()).map((t) => deepClone(t));
  }

  getTrip(tripId: string): Trip | undefined {
    const t = this.trips.get(tripId);
    return t ? deepClone(t) : undefined;
  }

  saveTrip(trip: Trip): Trip {
    const normalized: Trip = {
      ...deepClone(trip),
      items: [...trip.items]
        .sort((a, b) => a.orderIndex - b.orderIndex)
        .map((item: ItineraryItem, idx: number) => ({ ...item, orderIndex: idx })),
      updatedAt: new Date().toISOString(),
    };
    this.trips.set(normalized.id, normalized);
    return deepClone(normalized);
  }

  listDisruptions(tripId: string): Disruption[] {
    return Array.from(this.disruptions.values())
      .filter((d) => d.tripId === tripId)
      .map((d) => deepClone(d));
  }

  saveDisruption(disruption: Disruption): Disruption {
    const copy = deepClone(disruption);
    this.disruptions.set(copy.id, copy);
    return deepClone(copy);
  }

  getRecoveryPlan(planId: string): RecoveryPlan | undefined {
    const p = this.recoveryPlans.get(planId);
    return p ? deepClone(p) : undefined;
  }

  listRecoveryPlans(tripId: string): RecoveryPlan[] {
    return Array.from(this.recoveryPlans.values())
      .filter((p) => p.tripId === tripId)
      .map((p) => deepClone(p));
  }

  saveRecoveryPlan(plan: RecoveryPlan): RecoveryPlan {
    const copy = deepClone(plan);
    this.recoveryPlans.set(copy.id, copy);
    return deepClone(copy);
  }

  listExpenses(tripId: string): Expense[] {
    return Array.from(this.expenses.values())
      .filter((e) => e.tripId === tripId)
      .map((e) => deepClone(e));
  }

  saveExpense(expense: Expense): Expense {
    const copy = deepClone(expense);
    this.expenses.set(copy.id, copy);
    return deepClone(copy);
  }
}
