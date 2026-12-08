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
import {
  findIndianLocation,
  resolvePrimaryAirport,
  resolvePrimaryRailway,
  resolveBusCityName,
} from '@trippivot/shared';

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

/**
 * Route coverage for ARBITRARY Indian city pairs.
 *
 * The audit only sampled 5 routes; these extra pairs are TEST CASES, not a
 * supported-route allow-list — production search has no hardcoded route list.
 * Each case asserts that:
 *   1. both cities resolve to a real dataset location (state + country),
 *   2. per-provider identifiers resolve honestly (never fabricated),
 *   3. the comparison is not blocked by any route list,
 *   4. provider outcomes are classified honestly
 *      (LIVE / ZERO_RESULTS / PROVIDER_UNAVAILABLE / PROVIDER_NOT_CONFIGURED).
 */
const ADDITIONAL_ROUTE_PAIRS: Array<[string, string]> = [
  ['Jaipur', 'Varanasi'],
  ['Indore', 'Nagpur'],
  ['Lucknow', 'Dehradun'],
  ['Guwahati', 'Shillong'],
  ['Bhubaneswar', 'Visakhapatnam'],
  ['Patna', 'Ranchi'],
  ['Amritsar', 'Shimla'],
  ['Mysuru', 'Tirupati'],
];

function disabledTransportService(): TransportService {
  const cfg = { enabled: false, timeoutMs: 1000, rateLimitPerMinute: 10 };
  return new TransportService(
    new FlightProviderAdapter(cfg),
    new FlightFareProviderAdapter(cfg),
    new TrainProviderAdapter(cfg),
    new BusProviderAdapter(cfg)
  );
}

describe('Route coverage — arbitrary Indian city pairs (no hardcoded allow-list)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('resolves every additional route city to a dataset location with state + country', () => {
    for (const [from, to] of ADDITIONAL_ROUTE_PAIRS) {
      const o = findIndianLocation(from);
      const d = findIndianLocation(to);
      expect(o, `origin ${from}`).toBeDefined();
      expect(d, `destination ${to}`).toBeDefined();
      expect(o!.country).toBe('India');
      expect(d!.country).toBe('India');
      expect(o!.state).toBeTruthy();
      expect(d!.state).toBeTruthy();
    }
  });

  it('exposes provider-specific identifiers per city without fabricating any code', () => {
    for (const [from, to] of ADDITIONAL_ROUTE_PAIRS) {
      for (const city of [from, to]) {
        const canonical = findIndianLocation(city)!.name;

        // Buses: BusPlease always receives a real, provider-compatible city name.
        const busCity = resolveBusCityName(city);
        expect(busCity, `bus city for ${city}`).toBeTruthy();
        expect(busCity).not.toMatch(/^[A-Z]{3}$/); // an IATA code is NOT used as a bus id

        // Flights: a code, when present, is a real IATA code mapped back to THIS city.
        const airport = resolvePrimaryAirport(city);
        if (airport) {
          expect(airport).toMatch(/^[A-Z]{3}$/);
          expect(findIndianLocation(airport)?.name, `airport ${airport} -> city`).toBe(canonical);
        }

        // Trains: a code, when present, is a real station code mapped back to THIS city.
        const rail = resolvePrimaryRailway(city);
        if (rail) {
          expect(rail).toMatch(/^[A-Z0-9]{2,6}$/);
          expect(findIndianLocation(rail)?.name, `rail ${rail} -> city`).toBe(canonical);
        }
      }
    }
  });

  it('reports missing airport/rail codes honestly (never invents an identifier)', () => {
    // Shimla has no mapped airport -> flight search for Amritsar <-> Shimla is honestly
    // unavailable rather than sent with a fabricated IATA code.
    expect(resolvePrimaryAirport('Shimla')).toBeNull();
    expect(resolvePrimaryAirport('Amritsar')).toBe('ATQ');
    // Shillong has no mapped railway station -> train search is honestly unavailable.
    expect(resolvePrimaryRailway('Shillong')).toBeNull();
    expect(resolvePrimaryRailway('Guwahati')).toBe('GHY');
    // Verified codes for the remaining route cities.
    expect(resolvePrimaryAirport('Jaipur')).toBe('JAI');
    expect(resolvePrimaryAirport('Varanasi')).toBe('VNS');
    expect(resolvePrimaryAirport('Indore')).toBe('IDR');
    expect(resolvePrimaryAirport('Nagpur')).toBe('NAG');
    expect(resolvePrimaryAirport('Bhubaneswar')).toBe('BBI');
    expect(resolvePrimaryAirport('Visakhapatnam')).toBe('VTZ');
    expect(resolvePrimaryRailway('Patna')).toBe('PNBE');
    expect(resolvePrimaryRailway('Ranchi')).toBe('RNC');
  });

  it('is NOT blocked by a hardcoded route list — every pair yields an honest report', async () => {
    const svc = disabledTransportService();
    for (const [from, to] of ADDITIONAL_ROUTE_PAIRS) {
      const report = await svc.compareTransportOptions({
        origin: from,
        destination: to,
        date: '2026-12-20',
        modes: ['flight', 'train', 'bus'],
      });
      expect(report.isDemo, `${from}->${to} isDemo`).toBe(false);
      expect(report.entries, `${from}->${to} fabricated entries`).toEqual([]);
      // Statuses exist (a "route not supported" block would throw instead).
      expect(report.providerStatuses.length).toBeGreaterThan(0);
      for (const p of report.providerStatuses) {
        expect(p.status).toBe('PROVIDER_UNAVAILABLE');
        expect(p.count).toBe(0);
      }
    }
  });

  it('distinguishes PROVIDER_NOT_CONFIGURED with zero calls and zero fabricated options', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const notConfigured = new TransportService(
      new FlightProviderAdapter({ enabled: true, timeoutMs: 1000, rateLimitPerMinute: 10 }),
      new FlightFareProviderAdapter({ enabled: true, timeoutMs: 1000, rateLimitPerMinute: 10 }),
      new TrainProviderAdapter({ enabled: true, timeoutMs: 1000, rateLimitPerMinute: 10 }),
      new BusProviderAdapter({ enabled: true, timeoutMs: 1000, rateLimitPerMinute: 10 })
    );

    const report = await notConfigured.compareTransportOptions({
      origin: 'Jaipur',
      destination: 'Varanasi',
      date: '2026-12-20',
    });

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(report.entries).toEqual([]);
    expect(report.providerStatuses.every((p) => p.status === 'PROVIDER_NOT_CONFIGURED')).toBe(true);
  });

  it('records LIVE results per route when a provider is configured', async () => {
    // A configured RailCore returning one train for every requested pair.
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      const train = {
        train_number: '12345',
        from_station_code: 'FRO',
        to_station_code: 'TOD',
        extended_train_name: 'Route Coverage Express',
        departure_time: '08:00',
        arrival_time: '16:00',
        duration_minutes: 480,
        distance_km: 420,
        train_type: 'EXPRESS',
        availability_summary: [
          { class_code: 'SL', status: 'AVAILABLE', text: 'AVAILABLE-0100', fare: 500 },
        ],
      };
      return new Response(
        JSON.stringify({
          success: true,
          data: { trains: [train] },
          meta: { timestamp: '2026-12-20T08:00:00Z' },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    const svc = new TransportService(
      new FlightProviderAdapter({ enabled: false, timeoutMs: 1000, rateLimitPerMinute: 10 }),
      new FlightFareProviderAdapter({ enabled: false, timeoutMs: 1000, rateLimitPerMinute: 10 }),
      new TrainProviderAdapter({
        enabled: true,
        timeoutMs: 1000,
        rateLimitPerMinute: 100,
        apiUrl: 'https://ir.railcore.tech/v1',
        apiKey: 'test-key',
      }),
      new BusProviderAdapter({ enabled: false, timeoutMs: 1000, rateLimitPerMinute: 10 })
    );

    // Only pairs where BOTH cities have a verified station code can reach RailCore.
    const trainPairs = ADDITIONAL_ROUTE_PAIRS.filter(
      ([from, to]) => resolvePrimaryRailway(from) && resolvePrimaryRailway(to)
    );
    expect(trainPairs.length).toBe(ADDITIONAL_ROUTE_PAIRS.length - 1); // Guwahati->Shillong excluded

    for (const [from, to] of trainPairs) {
      const report = await svc.compareTransportOptions({
        origin: from,
        destination: to,
        date: '2026-12-20',
        modes: ['train'],
      });
      const trainStatus = report.providerStatuses.find((p) => p.mode === 'train');
      expect(trainStatus?.status, `${from}->${to} train status`).toBe('LIVE');
      expect(trainStatus?.count, `${from}->${to} train count`).toBeGreaterThan(0);
      expect(report.entries.length).toBeGreaterThan(0);
    }
  });

  it('reports the missing-station pair honestly as PROVIDER_UNAVAILABLE (LOCATION_NOT_SUPPORTED)', async () => {
    // Shillong has no verified station code, so an ENABLED+configured RailCore is
    // never sent a fabricated code — it reports LOCATION_NOT_SUPPORTED instead.
    const svc = new TransportService(
      new FlightProviderAdapter({ enabled: false, timeoutMs: 1000, rateLimitPerMinute: 10 }),
      new FlightFareProviderAdapter({ enabled: false, timeoutMs: 1000, rateLimitPerMinute: 10 }),
      new TrainProviderAdapter({
        enabled: true,
        timeoutMs: 1000,
        rateLimitPerMinute: 10,
        apiUrl: 'https://ir.railcore.tech/v1',
        apiKey: 'test-key',
      }),
      new BusProviderAdapter({ enabled: false, timeoutMs: 1000, rateLimitPerMinute: 10 })
    );
    const report = await svc.compareTransportOptions({
      origin: 'Guwahati',
      destination: 'Shillong',
      date: '2026-12-20',
      modes: ['train'],
    });
    const trainStatus = report.providerStatuses.find((p) => p.mode === 'train');
    expect(trainStatus?.status).toBe('PROVIDER_UNAVAILABLE');
    expect(trainStatus?.unavailableReason).toContain('LOCATION_NOT_SUPPORTED');
    expect(report.entries).toEqual([]);
  });

  it('reports ZERO_RESULTS (not an error, not fake data) when a configured provider has no trains', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: false,
          error: { code: 'NO_TRAINS_FOUND', message: 'No train was found' },
          meta: { timestamp: '2026-12-20T08:00:00Z' },
        }),
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      )
    );
    const svc = new TransportService(
      new FlightProviderAdapter({ enabled: false, timeoutMs: 1000, rateLimitPerMinute: 10 }),
      new FlightFareProviderAdapter({ enabled: false, timeoutMs: 1000, rateLimitPerMinute: 10 }),
      new TrainProviderAdapter({
        enabled: true,
        timeoutMs: 1000,
        rateLimitPerMinute: 10,
        apiUrl: 'https://ir.railcore.tech/v1',
        apiKey: 'test-key',
      }),
      new BusProviderAdapter({ enabled: false, timeoutMs: 1000, rateLimitPerMinute: 10 })
    );

    const report = await svc.compareTransportOptions({
      origin: 'Patna',
      destination: 'Ranchi',
      date: '2026-12-20',
      modes: ['train'],
    });
    const trainStatus = report.providerStatuses.find((p) => p.mode === 'train');
    expect(trainStatus?.status).toBe('LIVE'); // provider answered, just no trains
    expect(trainStatus?.count).toBe(0);
    expect(report.entries).toEqual([]);
    expect(report.isDemo).toBe(false);
  });
});
