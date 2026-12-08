import 'reflect-metadata';
import { Inject, Injectable } from '@nitrostack/core';
import { randomUUID } from 'node:crypto';
import type { CreateTripInput, ItineraryItem, Trip } from '@trippivot/shared';
import { TripPivotRepository } from '../db/repository.js';

@Injectable({ deps: [TripPivotRepository] })
export class TripService {
  constructor(@Inject(TripPivotRepository) private readonly repo: TripPivotRepository) {}

  createTrip(input: CreateTripInput): Trip {
    const now = new Date().toISOString();
    const trip: Trip = {
      id: input.id ?? `trip-${randomUUID().slice(0, 8)}`,
      title: input.title,
      description: input.description ?? '',
      origin: input.origin,
      destination: input.destination,
      startDate: input.startDate,
      endDate: input.endDate,
      budgetUsd: input.budgetUsd,
      currency: input.currency ?? 'USD',
      status: 'planned',
      // Mirrored real user trips pass isDemo=false; demo/seed flows default to true.
      isDemo: input.isDemo ?? true,
      originIata: input.originIata,
      destinationIata: input.destinationIata,
      originRailCode: input.originRailCode,
      destinationRailCode: input.destinationRailCode,
      createdAt: now,
      updatedAt: now,
      items: [],
    };
    return this.repo.saveTrip(trip);
  }

  getTrip(tripId: string): Trip {
    const trip = this.repo.getTrip(tripId);
    if (!trip) {
      throw new Error(`Trip not found: ${tripId}`);
    }
    return trip;
  }

  getTripItinerary(tripId: string): {
    tripId: string;
    title: string;
    status: Trip['status'];
    items: ItineraryItem[];
    totalDurationMinutes: number;
    totalTransportCostUsd: number;
    isDemo: boolean;
  } {
    const trip = this.getTrip(tripId);
    return {
      tripId: trip.id,
      title: trip.title,
      status: trip.status,
      items: trip.items,
      totalDurationMinutes: trip.items.reduce((acc, i) => acc + i.durationMinutes, 0),
      totalTransportCostUsd: trip.items.reduce((acc, i) => acc + i.costUsd, 0),
      isDemo: trip.isDemo,
    };
  }

  updateTripItinerary(
    tripId: string,
    items: Array<Omit<ItineraryItem, 'id' | 'tripId' | 'orderIndex'> & { id?: string }>
  ): Trip {
    const trip = this.getTrip(tripId);
    trip.items = items.map((item, idx) => ({
      ...item,
      id: item.id ?? `item-${randomUUID().slice(0, 8)}`,
      tripId: trip.id,
      orderIndex: idx,
    }));
    return this.repo.saveTrip(trip);
  }
}
