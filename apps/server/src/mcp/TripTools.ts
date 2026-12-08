import 'reflect-metadata';
import { ToolDecorator as Tool, z } from '@nitrostack/core';
import type { ExecutionContext } from '@nitrostack/core';
import type { TripService } from '../services/TripService.js';
import { TransportModeSchema } from '../types/domain.js';

export class TripTools {
  constructor(private readonly tripService: TripService) {}

  @Tool({
    name: 'list_trips',
    title: 'List Trips',
    description: 'List all trips and their multi-modal itinerary segments.',
    inputSchema: z.object({}),
  })
  async listTrips(_input: Record<string, never>, _ctx?: ExecutionContext) {
    return {
      trips: this.tripService.listTrips(),
      isDemo: true,
    };
  }

  @Tool({
    name: 'get_trip',
    title: 'Get Trip Details',
    description: 'Retrieve a specific trip and its ordered transport segments by tripId.',
    inputSchema: z.object({
      tripId: z.string().min(1),
    }),
  })
  async getTrip(input: { tripId: string }, _ctx?: ExecutionContext) {
    return this.tripService.getTrip(input.tripId);
  }

  @Tool({
    name: 'create_trip',
    title: 'Create Trip',
    description: 'Create a new multi-modal trip.',
    inputSchema: z.object({
      title: z.string().min(2),
      description: z.string().optional(),
      origin: z.string().min(2),
      destination: z.string().min(2),
      startDate: z.string().min(8),
      endDate: z.string().min(8),
      budgetUsd: z.number().nonnegative(),
      originIata: z.string().optional(),
      destinationIata: z.string().optional(),
      originRailCode: z.string().optional(),
      destinationRailCode: z.string().optional(),
    }),
  })
  async createTrip(
    input: {
      title: string;
      description?: string;
      origin: string;
      destination: string;
      startDate: string;
      endDate: string;
      budgetUsd: number;
      originIata?: string;
      destinationIata?: string;
      originRailCode?: string;
      destinationRailCode?: string;
    },
    _ctx?: ExecutionContext
  ) {
    return this.tripService.createTrip(input);
  }

  @Tool({
    name: 'add_segment',
    title: 'Add Itinerary Segment',
    description: 'Add a flight, train, bus, or mixed transport segment to an existing trip.',
    inputSchema: z.object({
      tripId: z.string().min(1),
      mode: TransportModeSchema,
      provider: z.string().min(1),
      carrierCode: z.string().min(1),
      origin: z.string().min(1),
      destination: z.string().min(1),
      departureTime: z.string().min(8),
      arrivalTime: z.string().min(8),
      durationMinutes: z.number().positive(),
      costUsd: z.number().nonnegative(),
      notes: z.string().optional(),
    }),
  })
  async addSegment(
    input: {
      tripId: string;
      mode: 'flight' | 'train' | 'bus' | 'mixed' | 'ferry';
      provider: string;
      carrierCode: string;
      origin: string;
      destination: string;
      departureTime: string;
      arrivalTime: string;
      durationMinutes: number;
      costUsd: number;
      notes?: string;
    },
    _ctx?: ExecutionContext
  ) {
    return this.tripService.addSegment(input);
  }
}
