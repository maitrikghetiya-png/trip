import 'reflect-metadata';
import { Inject, Injectable, ToolDecorator as Tool, Widget, z } from '@nitrostack/core';
import type { ExecutionContext } from '@nitrostack/core';
import { TransportModeSchema } from '@trippivot/shared';
import { TransportService } from '../services/TransportService.js';
import { TrainCatalogService } from '../catalog/TrainCatalogService.js';

const TransportSearchInputSchema = z.object({
  origin: z.string().min(2),
  destination: z.string().min(2),
  date: z.string().min(8),
  returnDate: z.string().min(8).optional(),
  passengers: z.number().int().positive().max(9).optional(),
  maxPriceUsd: z.number().positive().optional(),
});

@Injectable({ deps: [TransportService, TrainCatalogService] })
export class TransportTools {
  constructor(
    @Inject(TransportService) private readonly transportService: TransportService,
    @Inject(TrainCatalogService) private readonly trainCatalog: TrainCatalogService
  ) {}

  @Tool({
    name: 'search_flights',
    title: 'Search Flights',
    description:
      'Search live flight schedules via Aviationstack API when configured; otherwise returns PROVIDER_NOT_CONFIGURED or PROVIDER_UNAVAILABLE.',
    inputSchema: TransportSearchInputSchema,
  })
  async searchFlights(input: z.infer<typeof TransportSearchInputSchema>, ctx?: ExecutionContext) {
    ctx?.logger?.info('Tool search_flights invoked', input);
    try {
      return await this.transportService.searchFlights(input);
    } catch (err) {
      ctx?.logger?.error('search_flights failed', {
        error: err instanceof Error ? err.message : String(err),
      });
      throw err;
    }
  }

  @Tool({
    name: 'search_flight_fares',
    title: 'Search Flight Fares (Indicative)',
    description:
      'Search indicative flight fares via SerpApi Google Flights when SERPAPI_API_KEY is configured; otherwise returns PROVIDER_NOT_CONFIGURED or PROVIDER_UNAVAILABLE.',
    inputSchema: TransportSearchInputSchema,
  })
  async searchFlightFares(
    input: z.infer<typeof TransportSearchInputSchema>,
    ctx?: ExecutionContext
  ) {
    ctx?.logger?.info('Tool search_flight_fares invoked', input);
    try {
      return await this.transportService.searchFlightFares(input);
    } catch (err) {
      ctx?.logger?.error('search_flight_fares failed', {
        error: err instanceof Error ? err.message : String(err),
      });
      throw err;
    }
  }

  @Tool({
    name: 'search_trains',
    title: 'Search Trains',
    description:
      'Search live train routes, availability, and fares via RailCore API when configured; otherwise returns PROVIDER_NOT_CONFIGURED or PROVIDER_UNAVAILABLE.',
    inputSchema: TransportSearchInputSchema,
  })
  async searchTrains(input: z.infer<typeof TransportSearchInputSchema>, ctx?: ExecutionContext) {
    ctx?.logger?.info('Tool search_trains invoked', input);
    try {
      return await this.transportService.searchTrains(input);
    } catch (err) {
      ctx?.logger?.error('search_trains failed', {
        error: err instanceof Error ? err.message : String(err),
      });
      throw err;
    }
  }

  @Tool({
    name: 'search_buses',
    title: 'Search Buses',
    description:
      'Search live bus routes and fares via BusPlease remote MCP (Streamable HTTP) when configured; otherwise returns PROVIDER_NOT_CONFIGURED or PROVIDER_UNAVAILABLE.',
    inputSchema: TransportSearchInputSchema,
  })
  async searchBuses(input: z.infer<typeof TransportSearchInputSchema>, ctx?: ExecutionContext) {
    ctx?.logger?.info('Tool search_buses invoked', input);
    try {
      return await this.transportService.searchBuses(input);
    } catch (err) {
      ctx?.logger?.error('search_buses failed', {
        error: err instanceof Error ? err.message : String(err),
      });
      throw err;
    }
  }

  @Tool({
    name: 'compare_transport_options',
    title: 'Compare Multi-Modal Transport Options',
    description:
      'Compare configured flight, train, and bus providers on price, duration, departure/arrival, transfers, source, and data freshness.',
    inputSchema: TransportSearchInputSchema.extend({
      modes: z.array(TransportModeSchema).optional(),
    }),
  })
  @Widget('smartroute-comparison')
  async compareTransportOptions(
    input: z.infer<typeof TransportSearchInputSchema> & {
      modes?: z.infer<typeof TransportModeSchema>[];
    },
    ctx?: ExecutionContext
  ) {
    ctx?.logger?.info('Tool compare_transport_options invoked', input);
    try {
      return await this.transportService.compareTransportOptions(input);
    } catch (err) {
      ctx?.logger?.error('compare_transport_options failed', {
        error: err instanceof Error ? err.message : String(err),
      });
      throw err;
    }
  }

  @Tool({
    name: 'lookup_train_catalog',
    title: 'Lookup Passenger Train Catalog',
    description:
      'Search the imported passenger train reference catalog by origin, destination, or train number. Returns catalog metadata only (NOT live running status, schedules, or seat availability).',
    inputSchema: z.object({
      origin: z.string().optional(),
      destination: z.string().optional(),
      trainNumber: z.string().optional(),
      limit: z.number().int().positive().max(50).optional(),
    }),
  })
  async lookupTrainCatalog(
    input: { origin?: string; destination?: string; trainNumber?: string; limit?: number },
    ctx?: ExecutionContext
  ) {
    ctx?.logger?.info('Tool lookup_train_catalog invoked', input);
    return this.trainCatalog.searchCatalog(input);
  }
}
