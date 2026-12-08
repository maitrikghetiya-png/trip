import { randomUUID } from 'node:crypto';
import type { TripPivotRepository } from '../db/repository.js';
import type { Segment, TransportMode, Trip } from '../types/domain.js';

export interface CreateTripInput {
  title: string;
  description?: string;
  origin: string;
  destination: string;
  startDate: string;
  endDate: string;
  budgetUsd: number;
  currency?: string;
  originIata?: string;
  destinationIata?: string;
  originRailCode?: string;
  destinationRailCode?: string;
}

export interface AddSegmentInput {
  tripId: string;
  mode: TransportMode;
  provider: string;
  carrierCode: string;
  origin: string;
  destination: string;
  departureTime: string;
  arrivalTime: string;
  durationMinutes: number;
  costUsd: number;
  notes?: string;
}

export class TripService {
  constructor(private readonly repo: TripPivotRepository) {}

  listTrips(): Trip[] {
    return this.repo.listTrips();
  }

  getTrip(tripId: string): Trip {
    const trip = this.repo.getTrip(tripId);
    if (!trip) {
      throw new Error(`Trip not found: ${tripId}`);
    }
    return trip;
  }

  async createTrip(input: CreateTripInput): Promise<Trip> {
    const now = new Date().toISOString();
    const trip: Trip = {
      id: `trip-${randomUUID().slice(0, 8)}`,
      title: input.title,
      description: input.description ?? '',
      origin: input.origin,
      destination: input.destination,
      startDate: input.startDate,
      endDate: input.endDate,
      budgetUsd: input.budgetUsd,
      currency: input.currency ?? 'USD',
      status: 'planned',
      // A trip created through the app is a real user trip, not demo/seed data.
      isDemo: false,
      originIata: input.originIata,
      destinationIata: input.destinationIata,
      originRailCode: input.originRailCode,
      destinationRailCode: input.destinationRailCode,
      createdAt: now,
      updatedAt: now,
      segments: [],
    };
    return this.repo.saveTrip(trip);
  }

  async addSegment(input: AddSegmentInput): Promise<Trip> {
    const trip = this.getTrip(input.tripId);
    const segment: Segment = {
      id: `seg-${randomUUID().slice(0, 8)}`,
      tripId: trip.id,
      orderIndex: trip.segments.length,
      mode: input.mode,
      provider: input.provider,
      carrierCode: input.carrierCode,
      origin: input.origin,
      destination: input.destination,
      departureTime: input.departureTime,
      arrivalTime: input.arrivalTime,
      durationMinutes: input.durationMinutes,
      costUsd: input.costUsd,
      // Live search results are never marked as booked/confirmed and never as demo.
      status: 'scheduled',
      isDemo: false,
      notes: input.notes,
    };
    trip.segments.push(segment);
    return this.repo.saveTrip(trip);
  }

  async removeSegment(tripId: string, segmentId: string): Promise<Trip> {
    const trip = this.getTrip(tripId);
    const before = trip.segments.length;
    trip.segments = trip.segments.filter((s) => s.id !== segmentId);
    if (trip.segments.length === before) {
      throw new Error(`Segment not found: ${segmentId}`);
    }
    return this.repo.saveTrip(trip);
  }
}
