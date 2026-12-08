import 'reflect-metadata';
import { Inject, Injectable, ToolDecorator as Tool, z } from '@nitrostack/core';
import type { ExecutionContext } from '@nitrostack/core';
import {
  CreateTripInputSchema,
  ItineraryItemSchema,
  TripSchema,
} from '@trippivot/shared';
import { TripService } from '../services/TripService.js';

const GetTripItineraryOutputSchema = z.object({
  tripId: z.string(),
  title: z.string(),
  status: z.string(),
  items: z.array(ItineraryItemSchema),
  totalDurationMinutes: z.number(),
  totalTransportCostUsd: z.number(),
  isDemo: z.boolean(),
});

@Injectable({ deps: [TripService] })
export class TripTools {
  constructor(@Inject(TripService) private readonly tripService: TripService) {}

  @Tool({
    name: 'create_trip',
    title: 'Create Trip',
    description:
      'Create a new multi-modal trip with origin, destination, dates, and budget. Returns the created Trip record.',
    inputSchema: CreateTripInputSchema,
  })
  async createTrip(input: z.infer<typeof CreateTripInputSchema>, ctx?: ExecutionContext) {
    ctx?.logger?.info('Tool create_trip invoked', { origin: input.origin, destination: input.destination });
    try {
      const trip = this.tripService.createTrip(input);
      return TripSchema.parse(trip);
    } catch (err) {
      ctx?.logger?.error('create_trip failed', { error: err instanceof Error ? err.message : String(err) });
      throw err;
    }
  }

  @Tool({
    name: 'get_trip',
    title: 'Get Trip',
    description:
      'Retrieve full details for a trip by tripId, including status, budget, and ordered itinerary items.',
    inputSchema: z.object({ tripId: z.string().min(1) }),
  })
  async getTrip(input: { tripId: string }, ctx?: ExecutionContext) {
    ctx?.logger?.info('Tool get_trip invoked', { tripId: input.tripId });
    try {
      const trip = this.tripService.getTrip(input.tripId);
      return TripSchema.parse(trip);
    } catch (err) {
      ctx?.logger?.error('get_trip failed', { error: err instanceof Error ? err.message : String(err) });
      throw err;
    }
  }

  @Tool({
    name: 'get_trip_itinerary',
    title: 'Get Trip Itinerary',
    description:
      'Fetch the ordered multi-modal itinerary items, total duration, and total transport cost for a trip.',
    inputSchema: z.object({ tripId: z.string().min(1) }),
  })
  async getTripItinerary(input: { tripId: string }, ctx?: ExecutionContext) {
    ctx?.logger?.info('Tool get_trip_itinerary invoked', { tripId: input.tripId });
    try {
      const itinerary = this.tripService.getTripItinerary(input.tripId);
      return GetTripItineraryOutputSchema.parse(itinerary);
    } catch (err) {
      ctx?.logger?.error('get_trip_itinerary failed', {
        error: err instanceof Error ? err.message : String(err),
      });
      throw err;
    }
  }

  @Tool({
    name: 'update_trip_itinerary',
    title: 'Update Trip Itinerary',
    description:
      'Replace or reorder the itinerary items on a trip after explicit user review. Never performs real bookings.',
    inputSchema: z.object({
      tripId: z.string().min(1),
      items: z.array(
        ItineraryItemSchema.omit({ id: true, tripId: true, orderIndex: true }).extend({
          id: z.string().optional(),
        })
      ),
    }),
  })
  async updateTripItinerary(
    input: {
      tripId: string;
      items: Array<
        Omit<z.infer<typeof ItineraryItemSchema>, 'id' | 'tripId' | 'orderIndex'> & {
          id?: string;
        }
      >;
    },
    ctx?: ExecutionContext
  ) {
    ctx?.logger?.info('Tool update_trip_itinerary invoked', {
      tripId: input.tripId,
      itemCount: input.items.length,
    });
    try {
      const updated = this.tripService.updateTripItinerary(input.tripId, input.items);
      return TripSchema.parse(updated);
    } catch (err) {
      ctx?.logger?.error('update_trip_itinerary failed', {
        error: err instanceof Error ? err.message : String(err),
      });
      throw err;
    }
  }
}
