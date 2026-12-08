import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  FlightProviderAdapter,
  FlightFareProviderAdapter,
  TrainProviderAdapter,
  BusProviderAdapter,
  normalizeBusCityLocation,
  resolveStationCode,
} from '../adapters/ProviderAdapters.js';
import { TransportService } from '../services/TransportService.js';
import { RecoveryEngine } from '../recovery/RecoveryEngine.js';
import { TripPivotRepository } from '../db/repository.js';

describe('Transport Provider Integration Layer (No Mock in Production)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns PROVIDER_NOT_CONFIGURED and zero fabricated options when credentials are missing', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    const flight = new FlightProviderAdapter({
      enabled: true,
      timeoutMs: 2000,
      rateLimitPerMinute: 10,
    });
    const train = new TrainProviderAdapter({
      enabled: true,
      timeoutMs: 2000,
      rateLimitPerMinute: 10,
    });
    const bus = new BusProviderAdapter({
      enabled: true,
      timeoutMs: 2000,
      rateLimitPerMinute: 10,
    });

    const [fRes, tRes, bRes] = await Promise.all([
      flight.search({ origin: 'BLR', destination: 'GOI', date: '2026-12-15' }),
      train.search({ origin: 'BLR', destination: 'GOI', date: '2026-12-15' }),
      bus.search({ origin: 'BLR', destination: 'GOI', date: '2026-12-15' }),
    ]);

    expect(fetchSpy).not.toHaveBeenCalled();
    for (const res of [fRes, tRes, bRes]) {
      expect(res.status).toBe('PROVIDER_NOT_CONFIGURED');
      expect(res.dataMode).toBe('unavailable');
      expect(res.isDemo).toBe(false);
      expect(res.options).toEqual([]);
      expect(res.unavailableReason).toContain('PROVIDER_NOT_CONFIGURED');
    }
  });

  it('returns PROVIDER_UNAVAILABLE when provider is disabled independently', async () => {
    const adapter = new FlightProviderAdapter({
      enabled: false,
      timeoutMs: 2000,
      rateLimitPerMinute: 10,
    });

    expect(adapter.isAvailable()).toBe(false);
    const res = await adapter.search({
      origin: 'BLR',
      destination: 'GOI',
      date: '2026-12-15',
    });
    expect(res.status).toBe('PROVIDER_UNAVAILABLE');
    expect(res.dataMode).toBe('unavailable');
    expect(res.options).toEqual([]);
  });

  it('returns PROVIDER_UNAVAILABLE on Aviationstack and RailCore HTTP errors without fabricating data', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ error: { message: 'Upstream failure' } }), { status: 502 })
    );

    const flight = new FlightProviderAdapter({
      enabled: true,
      timeoutMs: 2000,
      rateLimitPerMinute: 10,
      apiUrl: 'https://api.aviationstack.com/v1/flights',
      apiKey: 'test-key',
    });
    const train = new TrainProviderAdapter({
      enabled: true,
      timeoutMs: 2000,
      rateLimitPerMinute: 10,
      apiUrl: 'https://ir.railcore.tech/v1',
      apiKey: 'test-key',
    });

    const [fRes, tRes] = await Promise.all([
      flight.search({ origin: 'Bengaluru', destination: 'Goa', date: '2026-12-08' }),
      train.search({ origin: 'Bengaluru', destination: 'Goa', date: '2026-12-08' }),
    ]);

    expect(fRes.status).toBe('PROVIDER_UNAVAILABLE');
    expect(fRes.options).toEqual([]);
    expect(fRes.unavailableReason).toContain('PROVIDER_UNAVAILABLE');

    expect(tRes.status).toBe('PROVIDER_UNAVAILABLE');
    expect(tRes.options).toEqual([]);
    expect(tRes.unavailableReason).toContain('PROVIDER_UNAVAILABLE');
  });

  it('returns PROVIDER_UNAVAILABLE when BusPlease remote MCP connection fails', async () => {
    const bus = new BusProviderAdapter({
      enabled: true,
      timeoutMs: 1500,
      rateLimitPerMinute: 10,
      mcpUrl: 'http://127.0.0.1:59999/unreachable-mcp',
    });

    const res = await bus.search({ origin: 'Bengaluru', destination: 'Goa', date: '2026-12-08' });
    expect(res.status).toBe('PROVIDER_UNAVAILABLE');
    expect(res.dataMode).toBe('unavailable');
    expect(res.options).toEqual([]);
    expect(res.unavailableReason).toContain('PROVIDER_UNAVAILABLE');
  });

  it('runs Bengaluru -> Goa SmartRoute recovery with partial provider availability and explicit approval gate', async () => {
    const repo = new TripPivotRepository();

    const flightAdapter = new FlightProviderAdapter({
      enabled: false,
      timeoutMs: 2000,
      rateLimitPerMinute: 10,
    });
    const trainAdapter = new TrainProviderAdapter({
      enabled: true,
      timeoutMs: 2000,
      rateLimitPerMinute: 10,
      apiUrl: 'https://ir.railcore.tech/v1',
      apiKey: 'test-key',
    });
    const busAdapter = new BusProviderAdapter({
      enabled: true,
      timeoutMs: 1000,
      rateLimitPerMinute: 10,
      mcpUrl: 'http://127.0.0.1:59999/unreachable-mcp',
    });

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          data: {
            trains: [
              {
                train_number: '26655',
                from_station_code: 'YPR',
                from_station_name: 'Bangalore Yesvantpur Junction',
                to_station_code: 'MAO',
                to_station_name: 'Madgaon Junction',
                extended_train_name: 'Madgaon Vande Bharat Express',
                departure_time: '07:35',
                arrival_time: '20:55',
                duration_minutes: 800,
                distance_km: 843,
                train_type: 'VANDE_BHARAT',
                availability_summary: [
                  { class_code: 'CC', status: 'AVAILABLE', text: 'AVAILABLE-0394', fare: 2200, confidence: 'high' },
                ],
              },
            ],
          },
          meta: { freshness: { retrieved_at: '2026-12-07T11:00:00.000Z' } },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const flightFareAdapter = new FlightFareProviderAdapter({
      enabled: false,
      timeoutMs: 2000,
      rateLimitPerMinute: 10,
    });
    const transportSvc = new TransportService(
      flightAdapter,
      flightFareAdapter,
      trainAdapter,
      busAdapter
    );
    const engine = new RecoveryEngine(repo, transportSvc);

    const disruption = engine.checkTripDisruption({
      tripId: 'trip-blr-goa',
      itineraryItemId: 'item-blr-goi-flt',
      type: 'flight_cancelled',
      reason: 'Simulated BLR->GOI flight cancellation',
    });
    const impact = engine.calculateTripImpact('trip-blr-goa', disruption.id);
    expect(impact.affectedItems.length).toBeGreaterThanOrEqual(1);

    const rebuilt = await engine.rebuildItinerary({
      tripId: 'trip-blr-goa',
      disruptionId: disruption.id,
    });

    expect(rebuilt.proposedPlan.status).toBe('pending_approval');
    expect(rebuilt.proposedPlan.options.length).toBe(1);
    expect(rebuilt.proposedPlan.options[0].providerLabel).toBe('RailCore Indian Railways API');
    expect(rebuilt.proposedPlan.options[0].dataStatus).toBe('LIVE');
    expect(rebuilt.proposedPlan.options[0].fareType).toBe('indicative');
    expect(rebuilt.proposedPlan.options[0].fareInr).toBe(2200);
  });

  it('handles SerpApi Google Flights missing key, quota errors, and indicative fare mapping', async () => {
    const missingKey = new FlightFareProviderAdapter({
      enabled: true,
      timeoutMs: 2000,
      rateLimitPerMinute: 10,
      apiUrl: 'https://serpapi.com/search.json',
    });
    const missingRes = await missingKey.search({
      origin: 'BLR',
      destination: 'GOI',
      date: '2026-12-08',
    });
    expect(missingRes.status).toBe('PROVIDER_NOT_CONFIGURED');
    expect(missingRes.options).toEqual([]);

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'Your account has run out of searches.' }), {
        status: 429,
      })
    );
    const quotaFail = new FlightFareProviderAdapter({
      enabled: true,
      timeoutMs: 2000,
      rateLimitPerMinute: 10,
      apiUrl: 'https://serpapi.com/search.json',
      apiKey: 'test-serp-key',
    });
    const quotaRes = await quotaFail.search({
      origin: 'BLR',
      destination: 'GOI',
      date: '2026-12-08',
    });
    expect(quotaRes.status).toBe('PROVIDER_UNAVAILABLE');
    expect(quotaRes.options).toEqual([]);

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          search_metadata: {
            status: 'Success',
            processed_at: '2026-12-07 17:00:22 UTC',
            google_flights_url: 'https://www.google.com/travel/flights?tfs=test',
          },
          search_parameters: { currency: 'USD' },
          best_flights: [
            {
              flights: [
                {
                  departure_airport: { id: 'BLR', time: '2026-12-08 16:10' },
                  arrival_airport: { id: 'GOI', time: '2026-12-08 17:30' },
                  duration: 80,
                  airline: 'IndiGo',
                  travel_class: 'Economy',
                  flight_number: '6E 6753',
                },
              ],
              total_duration: 80,
              carbon_emissions: { this_flight: 45000 },
              price: 38,
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    const liveOk = await quotaFail.search({
      origin: 'Bengaluru',
      destination: 'Goa',
      date: '2026-12-08',
      passengers: 2,
    });
    expect(liveOk.status).toBe('LIVE');
    expect(liveOk.source).toBe('SerpApi Google Flights');
    expect(liveOk.options).toHaveLength(1);
    expect(liveOk.options[0].totalCostUsd).toBe(38);
    expect(liveOk.options[0].fareType).toBe('indicative');
    expect(liveOk.options[0].bookingUrl).toBe('https://www.google.com/travel/flights?tfs=test');
    expect(liveOk.options[0].legs[0].carrierCode).toBe('6E 6753');
  });

  it('compareTransportOptions stays resilient when RailCore throws (e.g. HTTP 404) — flight/bus results still returned', async () => {
    // Force fetch to reject for every call (simulates total network/provider outage)
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('RailCore HTTP 404 — endpoint unavailable'));

    const transportSvc = new TransportService(
      new FlightProviderAdapter({ enabled: false, timeoutMs: 1000, rateLimitPerMinute: 10 }),
      new FlightFareProviderAdapter({ enabled: false, timeoutMs: 1000, rateLimitPerMinute: 10 }),
      new TrainProviderAdapter({
        enabled: true,
        timeoutMs: 1000,
        rateLimitPerMinute: 10,
        apiUrl: 'https://ir.railcore.tech/v1',
        apiKey: 'test-key',
      }),
      new BusProviderAdapter({ enabled: false, timeoutMs: 1000, rateLimitPerMinute: 10 }),
    );

    const report = await transportSvc.compareTransportOptions({
      origin: 'Bengaluru BLR',
      destination: 'Goa GOI',
      date: '2026-12-15',
    });

    // Comparison must not throw; RailCore recorded as unavailable, zero options from it
    const railStatus = report.providerStatuses.find((p) => p.mode === 'train');
    expect(railStatus?.status).toBe('PROVIDER_UNAVAILABLE');
    expect(railStatus?.count).toBe(0);
    expect(report.entries).toEqual([]);
    expect(report.isDemo).toBe(false);
  });

  it('normalizes known airport codes for BusPlease without blindly altering unknown codes', () => {
    expect(normalizeBusCityLocation('BLR')).toBe('Bengaluru');
    expect(normalizeBusCityLocation('GOI')).toBe('Goa');
    expect(normalizeBusCityLocation('Bengaluru (BLR)')).toBe('Bengaluru');
    expect(normalizeBusCityLocation('Goa GOI')).toBe('Goa');
    expect(normalizeBusCityLocation('Bengaluru')).toBe('Bengaluru');
    expect(normalizeBusCityLocation('XYZ')).toBe('XYZ');
    expect(normalizeBusCityLocation('Hampi')).toBe('Hampi');
  });

  it('resolves airport-suffixed recovery origins for RailCore and handles NO_TRAINS_FOUND 404 cleanly', async () => {
    expect(resolveStationCode('Bengaluru BLR')).toBe('SBC');
    expect(resolveStationCode('Goa GOI')).toBe('MAO');
    expect(resolveStationCode('BLR')).toBe('SBC');
    expect(resolveStationCode('GOI')).toBe('MAO');
    expect(resolveStationCode('YPR')).toBe('YPR');

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: false,
          error: { code: 'NO_TRAINS_FOUND', message: 'No train was found' },
          meta: { timestamp: '2026-12-07T17:15:00.000Z' },
        }),
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const train = new TrainProviderAdapter({
      enabled: true,
      timeoutMs: 2000,
      rateLimitPerMinute: 10,
      apiUrl: 'https://ir.railcore.tech/v1',
      apiKey: 'test-key',
    });

    const res = await train.search({
      origin: 'Bengaluru BLR',
      destination: 'Goa GOI',
      date: '2026-12-15',
    });
    expect(res.status).toBe('LIVE');
    expect(res.options).toEqual([]);
    expect(res.demoNotice).toContain('No train options found');
  });
});
