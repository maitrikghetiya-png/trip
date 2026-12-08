import 'reflect-metadata';
import { Injectable } from '@nitrostack/core';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import {
  resolveBusCityName,
  resolvePrimaryAirport,
  resolvePrimaryRailway,
  type TransportOption,
} from '@trippivot/shared';
import type {
  TransportProviderAdapter,
  TransportSearchRequest,
  TransportSearchResult,
} from './TransportAdapter.js';
import {
  loadProvidersConfig,
  type ProviderRuntimeConfig,
} from './ProviderConfig.js';
import {
  fetchWithTimeout,
  SlidingWindowRateLimiter,
} from './ProviderGuards.js';

const INR_PER_USD = 84;

function inrToUsd(inr: number): number {
  return Math.round((inr / INR_PER_USD) * 100) / 100;
}

/**
 * Thrown when a provider cannot be queried because we have no VERIFIED
 * identifier for one of the cities — i.e. no real airport IATA code or no real
 * Indian Railways station code. We never invent codes, so instead of sending a
 * made-up code to the provider we report this honestly as LOCATION_NOT_SUPPORTED.
 */
export class LocationNotSupportedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LocationNotSupportedError';
  }
}

/**
 * Verified Indian Railways station code for a city/town, resolved from the shared
 * location dataset. Returns null (never a fabricated code) when the city has no
 * verified station mapping. Backwards-compatible helper used by recovery flows.
 */
export function resolveStationCode(input: string): string | null {
  return resolvePrimaryRailway(input);
}

/**
 * Normalizes a known city name or airport IATA code into the canonical city name
 * BusPlease expects, without blindly altering unknown values (a bus provider may
 * still serve a town that is not in our dataset).
 */
export function normalizeBusCityLocation(input: string): string {
  return resolveBusCityName(input);
}

/**
 * Resolve a city to its PRIMARY verified IATA airport code, or throw
 * LocationNotSupportedError when the city has no airport mapping. Never
 * fabricates a code — a missing mapping is reported honestly instead.
 */
export function requireAirport(input: string, providerName: string): string {
  const code = resolvePrimaryAirport(input);
  if (!code) {
    throw new LocationNotSupportedError(
      `${providerName} cannot search flights for "${input}": no verified IATA airport code is mapped to this city.`
    );
  }
  return code;
}

/**
 * Resolve a city to its PRIMARY verified Indian Railways station code, or throw
 * LocationNotSupportedError when the city has no verified station mapping.
 */
export function requireStationCode(input: string, providerName: string): string {
  const code = resolveStationCode(input);
  if (!code) {
    throw new LocationNotSupportedError(
      `${providerName} cannot search trains for "${input}": no verified railway station code is mapped to this city.`
    );
  }
  return code;
}

function parseJourneyDuration(journey?: string | null): number {
  if (!journey) return 600;
  const hMatch = journey.match(/(\d+)\s*h/i);
  const mMatch = journey.match(/(\d+)\s*m/i);
  const hours = hMatch ? Number(hMatch[1]) : 0;
  const mins = mMatch ? Number(mMatch[1]) : 0;
  const total = hours * 60 + mins;
  return total > 0 ? total : 600;
}

/**
 * Base class for real documented transport provider adapters.
 * Never returns mock/demo data in production runtime; returns explicit
 * PROVIDER_NOT_CONFIGURED or PROVIDER_UNAVAILABLE when disabled, missing credentials, or failing.
 */
abstract class BaseLiveTransportProvider implements TransportProviderAdapter {
  abstract readonly mode: 'flight' | 'train' | 'bus';
  abstract readonly providerName: string;
  readonly isDemo = false;
  protected readonly limiter: SlidingWindowRateLimiter;

  constructor(protected readonly config: ProviderRuntimeConfig) {
    this.limiter = new SlidingWindowRateLimiter(config.rateLimitPerMinute);
  }

  protected abstract hasCredentials(): boolean;
  protected abstract missingCredentialsMessage(): string;
  protected abstract fetchLive(
    req: TransportSearchRequest
  ): Promise<{
    options: TransportOption[];
    retrievedAt?: string;
    normalizedOrigin?: string;
    normalizedDestination?: string;
  }>;

  isAvailable(): boolean {
    return this.config.enabled && this.hasCredentials();
  }

  async search(req: TransportSearchRequest): Promise<TransportSearchResult> {
    const requestedAt = new Date().toISOString();

    if (!this.config.enabled) {
      return {
        options: [],
        source: this.providerName,
        isDemo: false,
        dataMode: 'unavailable',
        status: 'PROVIDER_UNAVAILABLE',
        demoNotice: `Provider "${this.providerName}" is disabled.`,
        unavailableReason: `PROVIDER_UNAVAILABLE: ${this.mode} provider is disabled.`,
        fetchedAt: requestedAt,
      };
    }

    if (!this.hasCredentials()) {
      const reason = this.missingCredentialsMessage();
      return {
        options: [],
        source: this.providerName,
        isDemo: false,
        dataMode: 'unavailable',
        status: 'PROVIDER_NOT_CONFIGURED',
        demoNotice: reason,
        unavailableReason: reason,
        fetchedAt: requestedAt,
      };
    }

    try {
      this.limiter.consume(this.providerName);
      const { options, retrievedAt, normalizedOrigin, normalizedDestination } =
        await this.fetchLive(req);
      const fetchedAt = retrievedAt ?? new Date().toISOString();

      const filtered =
        typeof req.maxPriceUsd === 'number' && req.maxPriceUsd > 0
          ? options.filter(
              (o) => o.fareType === 'unavailable' || o.totalCostUsd <= req.maxPriceUsd!
            )
          : options;

      const routeOrigin = normalizedOrigin ?? req.origin;
      const routeDest = normalizedDestination ?? req.destination;
      const demoNotice =
        filtered.length > 0
          ? `Live results retrieved from ${this.providerName} at ${fetchedAt}.`
          : `No ${this.mode} options found from ${this.providerName} for ${routeOrigin} -> ${routeDest} on ${req.date}.`;

      return {
        options: filtered,
        source: this.providerName,
        isDemo: false,
        dataMode: 'live',
        status: 'LIVE',
        demoNotice,
        fetchedAt,
        requestedOrigin: req.origin,
        requestedDestination: req.destination,
        ...(normalizedOrigin ? { normalizedOrigin } : {}),
        ...(normalizedDestination ? { normalizedDestination } : {}),
      };
    } catch (err) {
      if (err instanceof LocationNotSupportedError) {
        return {
          options: [],
          source: this.providerName,
          isDemo: false,
          dataMode: 'unavailable',
          status: 'PROVIDER_UNAVAILABLE',
          demoNotice: err.message,
          unavailableReason: `LOCATION_NOT_SUPPORTED: ${err.message}`,
          fetchedAt: requestedAt,
          requestedOrigin: req.origin,
          requestedDestination: req.destination,
        };
      }
      const msg = err instanceof Error ? err.message : String(err);
      return {
        options: [],
        source: this.providerName,
        isDemo: false,
        dataMode: 'unavailable',
        status: 'PROVIDER_UNAVAILABLE',
        demoNotice: `Provider "${this.providerName}" unavailable: ${msg}`,
        unavailableReason: `PROVIDER_UNAVAILABLE: ${msg}`,
        fetchedAt: requestedAt,
      };
    }
  }
}

interface AviationstackFlightItem {
  flight_date?: string;
  flight_status?: string;
  departure?: {
    airport?: string;
    iata?: string;
    terminal?: string | null;
    gate?: string | null;
    delay?: number | null;
    scheduled?: string;
    estimated?: string;
  };
  arrival?: {
    airport?: string;
    iata?: string;
    scheduled?: string;
    estimated?: string | null;
  };
  airline?: { name?: string; iata?: string };
  flight?: {
    number?: string;
    iata?: string;
    codeshared?: {
      airline_name?: string;
      flight_iata?: string;
    } | null;
  };
}

@Injectable()
export class FlightProviderAdapter extends BaseLiveTransportProvider {
  readonly mode = 'flight' as const;
  readonly providerName = 'Aviationstack Flight Data API';

  constructor(configOverride?: ProviderRuntimeConfig) {
    super(
      configOverride && typeof configOverride.enabled === 'boolean'
        ? configOverride
        : loadProvidersConfig().flight
    );
  }

  protected hasCredentials(): boolean {
    return Boolean(this.config.apiKey && this.config.apiUrl);
  }

  protected missingCredentialsMessage(): string {
    return 'PROVIDER_NOT_CONFIGURED: Set AVIATIONSTACK_API_KEY to query Aviationstack live flight schedules.';
  }

  protected async fetchLive(
    req: TransportSearchRequest
  ): Promise<{ options: TransportOption[]; retrievedAt?: string }> {
    const depIata = requireAirport(req.origin, this.providerName);
    const arrIata = requireAirport(req.destination, this.providerName);
    const url =
      `${this.config.apiUrl}?access_key=${encodeURIComponent(this.config.apiKey!)}` +
      `&dep_iata=${encodeURIComponent(depIata)}` +
      `&arr_iata=${encodeURIComponent(arrIata)}` +
      `&limit=10`;

    const res = await fetchWithTimeout(
      url,
      { method: 'GET', headers: { Accept: 'application/json' } },
      this.config.timeoutMs,
      this.providerName
    );
    if (!res.ok) {
      throw new Error(`Aviationstack API returned HTTP ${res.status}`);
    }

    const json = (await res.json()) as {
      error?: { code?: string; message?: string };
      data?: AviationstackFlightItem[];
    };
    if (json.error) {
      throw new Error(json.error.message || json.error.code || 'Aviationstack API error');
    }

    const fetchedAt = new Date().toISOString();
    const rows = Array.isArray(json.data) ? json.data : [];

    // Deduplicate codeshares on the same departure time + operating flight
    const seen = new Set<string>();
    const options: TransportOption[] = [];

    for (const item of rows) {
      const opFlight = item.flight?.codeshared?.flight_iata?.toUpperCase() || item.flight?.iata || item.flight?.number || 'FLT';
      const depTime = item.departure?.scheduled ?? `${req.date}T00:00:00Z`;
      const dedupeKey = `${opFlight}-${depTime}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      const arrTime = item.arrival?.scheduled ?? `${req.date}T02:00:00Z`;
      const durMins = Math.max(
        30,
        Math.round((new Date(arrTime).getTime() - new Date(depTime).getTime()) / 60_000) || 90
      );
      const airlineName =
        item.flight?.codeshared?.airline_name || item.airline?.name || 'Airline';
      const flightCode = item.flight?.iata || opFlight;
      const delay = item.departure?.delay;
      const status = item.flight_status || 'scheduled';

      const highlights = [
        `Status: ${status}`,
        ...(delay ? [`Delay: ${delay} min`] : []),
        ...(item.departure?.terminal ? [`Terminal ${item.departure.terminal}`] : []),
        'Fare not returned by Aviationstack schedule API — verify live fare on Skyscanner',
      ];

      options.push({
        id: `avstack-${flightCode}-${options.length + 1}`,
        mode: 'flight',
        title: `${depIata} -> ${arrIata} (${airlineName} ${flightCode})`,
        origin: item.departure?.iata || depIata,
        destination: item.arrival?.iata || arrIata,
        departureTime: depTime,
        arrivalTime: arrTime,
        totalDurationMinutes: durMins,
        totalCostUsd: 0,
        transfers: 0,
        co2Kg: 95,
        reliabilityScore: delay && delay > 30 ? 72 : 88,
        isDemo: false,
        providerLabel: this.providerName,
        dataStatus: 'LIVE',
        fareType: 'unavailable',
        fetchedAt,
        highlights,
        legs: [
          {
            mode: 'flight',
            provider: airlineName,
            carrierCode: flightCode,
            origin: item.departure?.iata || depIata,
            destination: item.arrival?.iata || arrIata,
            departureTime: depTime,
            arrivalTime: arrTime,
            durationMinutes: durMins,
          },
        ],
      });
    }

    return { options, retrievedAt: fetchedAt };
  }
}

interface RailCoreAvailability {
  class_code?: string;
  status?: string;
  text?: string;
  fare?: number;
  confidence?: string;
  last_updated_at?: string;
}

interface RailCoreTrain {
  train_number: string;
  from_station_code: string;
  from_station_name?: string;
  to_station_code: string;
  to_station_name?: string;
  train_name?: string;
  extended_train_name?: string;
  departure_time: string;
  arrival_time: string;
  duration_minutes: number;
  distance_km?: number;
  train_type?: string;
  classes?: string[];
  availability_summary?: RailCoreAvailability[];
}

@Injectable()
export class TrainProviderAdapter extends BaseLiveTransportProvider {
  readonly mode = 'train' as const;
  readonly providerName = 'RailCore Indian Railways API';

  constructor(configOverride?: ProviderRuntimeConfig) {
    super(
      configOverride && typeof configOverride.enabled === 'boolean'
        ? configOverride
        : loadProvidersConfig().train
    );
  }

  protected hasCredentials(): boolean {
    return Boolean(this.config.apiUrl && this.config.apiKey);
  }

  protected missingCredentialsMessage(): string {
    return 'PROVIDER_NOT_CONFIGURED: Set RAIL_API_KEY and RAIL_API_URL to query RailCore live Indian Railways routes.';
  }

  protected async fetchLive(
    req: TransportSearchRequest
  ): Promise<{
    options: TransportOption[];
    retrievedAt?: string;
    normalizedOrigin?: string;
    normalizedDestination?: string;
  }> {
    const fromCode = requireStationCode(req.origin, this.providerName);
    const toCode = requireStationCode(req.destination, this.providerName);
    const base = this.config.apiUrl!.replace(/\/+$/, '');
    const url =
      `${base}/routes/trains?from=${encodeURIComponent(fromCode)}` +
      `&to=${encodeURIComponent(toCode)}` +
      `&date=${encodeURIComponent(req.date)}` +
      `&quota=GN&match=city`;

    const res = await fetchWithTimeout(
      url,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${this.config.apiKey!}`,
          Accept: 'application/json',
        },
      },
      this.config.timeoutMs,
      this.providerName
    );

    const json = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      error?: { message?: string; code?: string };
      data?: { trains?: RailCoreTrain[] };
      meta?: { timestamp?: string; freshness?: { retrieved_at?: string } };
    };

    if (res.status === 404 && json.error?.code === 'NO_TRAINS_FOUND') {
      return {
        options: [],
        retrievedAt: json.meta?.timestamp || new Date().toISOString(),
        normalizedOrigin: fromCode,
        normalizedDestination: toCode,
      };
    }

    if (!res.ok) {
      throw new Error(`RailCore API returned HTTP ${res.status}`);
    }

    if (json.success === false) {
      throw new Error(json.error?.message || json.error?.code || 'RailCore API error');
    }

    const retrievedAt =
      json.meta?.freshness?.retrieved_at || json.meta?.timestamp || new Date().toISOString();
    const trains = Array.isArray(json.data?.trains) ? json.data!.trains! : [];

    const options: TransportOption[] = trains.map((t) => {
      const availList = Array.isArray(t.availability_summary) ? t.availability_summary : [];
      const preferred =
        availList.find((a) => a.status === 'AVAILABLE' && typeof a.fare === 'number') ??
        availList.find((a) => typeof a.fare === 'number') ??
        availList[0];

      const fareInr = typeof preferred?.fare === 'number' ? preferred.fare : 0;
      const depIso = `${req.date}T${t.departure_time}:00+05:30`;
      const depMs = new Date(depIso).getTime();
      const durMins = Math.max(30, t.duration_minutes || 480);
      const arrIso = Number.isFinite(depMs)
        ? new Date(depMs + durMins * 60_000).toISOString()
        : `${req.date}T${t.arrival_time}:00+05:30`;

      const trainTitle = t.extended_train_name || t.train_name || `Train ${t.train_number}`;
      const highlights: string[] = [
        `Train #${t.train_number} (${t.train_type || 'EXPRESS'})`,
      ];
      if (preferred?.class_code) {
        highlights.push(
          `${preferred.class_code}: ${preferred.text || preferred.status || 'Check IRCTC'}${fareInr ? ` · ₹${fareInr}` : ''}`
        );
      }
      if (t.distance_km) {
        highlights.push(`${t.distance_km} km`);
      }

      const fareType: 'confirmed' | 'indicative' | 'unavailable' =
        fareInr > 0 ? 'indicative' : 'unavailable';

      return {
        id: `railcore-${t.train_number}-${req.date}`,
        mode: 'train',
        title: `${trainTitle} (#${t.train_number})`,
        origin: `${t.from_station_code}${t.from_station_name ? ` (${t.from_station_name})` : ''}`,
        destination: `${t.to_station_code}${t.to_station_name ? ` (${t.to_station_name})` : ''}`,
        departureTime: depIso,
        arrivalTime: arrIso,
        totalDurationMinutes: durMins,
        totalCostUsd: fareInr > 0 ? inrToUsd(fareInr) : 0,
        transfers: 0,
        co2Kg: Math.max(12, Math.round((t.distance_km ?? 500) * 0.032)),
        reliabilityScore: preferred?.status === 'AVAILABLE' ? 92 : 84,
        isDemo: false,
        providerLabel: this.providerName,
        dataStatus: 'LIVE',
        fareType,
        fareInr: fareInr > 0 ? fareInr : undefined,
        fetchedAt: retrievedAt,
        highlights,
        legs: [
          {
            mode: 'train',
            provider: 'Indian Railways (RailCore)',
            carrierCode: t.train_number,
            origin: t.from_station_code,
            destination: t.to_station_code,
            departureTime: depIso,
            arrivalTime: arrIso,
            durationMinutes: durMins,
          },
        ],
      };
    });

    return {
      options,
      retrievedAt,
      
    };
  }
}

interface BusPleaseBusItem {
  id: string;
  operator: string;
  bus_type?: string | null;
  make?: string | null;
  departs: string;
  departs_iso: string;
  arrives: string;
  arrives_next_day?: boolean;
  journey?: string | null;
  fare_inr: number;
  fare_before_gst_inr?: number;
  gst_inr?: number;
  seats_left?: number;
  boarding_point?: string | null;
  drop_points?: Array<{ name?: string; time?: string; town?: string }>;
  refund?: string | null;
  book_url?: string;
}

@Injectable()
export class BusProviderAdapter extends BaseLiveTransportProvider {
  readonly mode = 'bus' as const;
  readonly providerName = 'BusPlease Remote MCP';

  constructor(configOverride?: ProviderRuntimeConfig) {
    super(
      configOverride && typeof configOverride.enabled === 'boolean'
        ? configOverride
        : loadProvidersConfig().bus
    );
  }

  protected hasCredentials(): boolean {
    return Boolean(this.config.mcpUrl);
  }

  protected missingCredentialsMessage(): string {
    return 'PROVIDER_NOT_CONFIGURED: Set BUS_MCP_URL (e.g. https://busplease.com/api/mcp) to connect to BusPlease remote MCP.';
  }

  protected async fetchLive(
    req: TransportSearchRequest
  ): Promise<{
    options: TransportOption[];
    retrievedAt?: string;
    normalizedOrigin?: string;
    normalizedDestination?: string;
  }> {
    const normalizedOrigin = normalizeBusCityLocation(req.origin);
    const normalizedDestination = normalizeBusCityLocation(req.destination);

    const client = new Client(
      { name: 'trippivot-smartroute-bus-client', version: '1.0.0' },
      { capabilities: {} }
    );
    const transport = new StreamableHTTPClientTransport(new URL(this.config.mcpUrl!));

    try {
      await client.connect(transport);
      const toolsRes = await client.listTools();
      const searchTool = toolsRes.tools.find((t) => t.name === 'search_buses');
      if (!searchTool) {
        throw new Error(
          `BusPlease MCP at ${this.config.mcpUrl} did not expose expected "search_buses" tool (found: ${toolsRes.tools.map((t) => t.name).join(', ')})`
        );
      }

      const callRes = await client.callTool({
        name: searchTool.name,
        arguments: {
          from: normalizedOrigin,
          to: normalizedDestination,
          date: req.date,
        },
      });

      if (callRes.isError) {
        const errText = Array.isArray(callRes.content)
          ? callRes.content.map((c) => ('text' in c ? c.text : '')).join(' ')
          : 'BusPlease MCP tool error';
        throw new Error(errText || 'BusPlease MCP tool error');
      }

      const fetchedAt = new Date().toISOString();
      const structured = callRes.structuredContent as
        | { from?: string; to?: string; date?: string; buses?: BusPleaseBusItem[] }
        | undefined;
      const buses = Array.isArray(structured?.buses) ? structured!.buses! : [];

      const options: TransportOption[] = buses.slice(0, 12).map((b) => {
        const durMins = parseJourneyDuration(b.journey);
        const depIso = b.departs_iso || `${req.date}T${b.departs}:00+05:30`;
        const depMs = new Date(depIso).getTime();
        const arrIso = Number.isFinite(depMs)
          ? new Date(depMs + durMins * 60_000).toISOString()
          : `${req.date}T${b.arrives}:00+05:30`;

        const fareInr = Number(b.fare_inr ?? 0);
        const highlights: string[] = [
          `₹${fareInr.toFixed(0)} incl. GST`,
          ...(typeof b.seats_left === 'number' ? [`${b.seats_left} seats left`] : []),
          ...(b.boarding_point ? [`Boards at ${b.boarding_point}`] : []),
          ...(b.bus_type ? [b.bus_type] : []),
        ];

        return {
          id: `busplease-${b.id}`,
          mode: 'bus',
          title: `${b.operator}${b.bus_type ? ` (${b.bus_type})` : ''}`,
          origin: structured?.from || req.origin,
          destination: structured?.to || req.destination,
          departureTime: depIso,
          arrivalTime: arrIso,
          totalDurationMinutes: durMins,
          totalCostUsd: inrToUsd(fareInr),
          transfers: 0,
          co2Kg: 34,
          reliabilityScore: (b.seats_left ?? 0) > 5 ? 87 : 80,
          isDemo: false,
          providerLabel: this.providerName,
          dataStatus: 'LIVE',
          fareType: fareInr > 0 ? 'indicative' : 'unavailable',
          fareInr: fareInr > 0 ? fareInr : undefined,
          fetchedAt,
          bookingUrl: b.book_url,
          seatsLeft: b.seats_left,
          highlights,
          legs: [
            {
              mode: 'bus',
              provider: b.operator,
              carrierCode: b.make || 'BUS',
              origin: b.boarding_point || req.origin,
              destination: b.drop_points?.[0]?.name || req.destination,
              departureTime: depIso,
              arrivalTime: arrIso,
              durationMinutes: durMins,
            },
          ],
        };
      });

      return {
        options,
        retrievedAt: fetchedAt,
        normalizedOrigin,
        normalizedDestination,
      };
    } finally {
      await client.close().catch(() => undefined);
    }
  }
}

interface SerpApiFlightLeg {
  departure_airport?: { name?: string; id?: string; time?: string };
  arrival_airport?: { name?: string; id?: string; time?: string };
  duration?: number;
  airplane?: string;
  airline?: string;
  travel_class?: string;
  flight_number?: string;
}

interface SerpApiFlightGroup {
  flights?: SerpApiFlightLeg[];
  total_duration?: number;
  carbon_emissions?: { this_flight?: number };
  price?: number;
  type?: string;
  booking_token?: string;
}

function normalizeSerpApiTime(raw: string | undefined, fallbackDate: string): string {
  if (!raw) return `${fallbackDate}T00:00:00`;
  // SerpApi returns "YYYY-MM-DD HH:MM"
  return raw.includes(' ') ? `${raw.replace(' ', 'T')}:00` : raw;
}

@Injectable()
export class FlightFareProviderAdapter extends BaseLiveTransportProvider {
  readonly mode = 'flight' as const;
  readonly providerName = 'SerpApi Google Flights';

  constructor(configOverride?: ProviderRuntimeConfig) {
    super(
      configOverride && typeof configOverride.enabled === 'boolean'
        ? configOverride
        : loadProvidersConfig().flightFare
    );
  }

  protected hasCredentials(): boolean {
    return Boolean(this.config.apiKey && this.config.apiUrl);
  }

  protected missingCredentialsMessage(): string {
    return 'PROVIDER_NOT_CONFIGURED: Set SERPAPI_API_KEY to query SerpApi Google Flights indicative fares.';
  }

  protected async fetchLive(
    req: TransportSearchRequest
  ): Promise<{ options: TransportOption[]; retrievedAt?: string;
    normalizedOrigin?: string;
    normalizedDestination?: string; }> {
    const depIata = requireAirport(req.origin, this.providerName);
    const arrIata = requireAirport(req.destination, this.providerName);

    const params = new URLSearchParams({
      engine: 'google_flights',
      departure_id: depIata,
      arrival_id: arrIata,
      outbound_date: req.date,
      type: req.returnDate ? '1' : '2',
      adults: String(req.passengers ?? 1),
      currency: 'USD',
      hl: 'en',
      api_key: this.config.apiKey!,
    });
    if (req.returnDate) {
      params.set('return_date', req.returnDate);
    }

    const url = `${this.config.apiUrl}?${params.toString()}`;
    const res = await fetchWithTimeout(
      url,
      { method: 'GET', headers: { Accept: 'application/json' } },
      this.config.timeoutMs,
      this.providerName
    );
    if (!res.ok) {
      throw new Error(`SerpApi Google Flights returned HTTP ${res.status}`);
    }

    const json = (await res.json()) as {
      error?: string;
      search_metadata?: {
        status?: string;
        processed_at?: string;
        google_flights_url?: string;
      };
      search_parameters?: {
        currency?: string;
      };
      best_flights?: SerpApiFlightGroup[];
      other_flights?: SerpApiFlightGroup[];
    };

    if (json.error) {
      throw new Error(json.error);
    }

    const rawTimestamp = json.search_metadata?.processed_at;
    const parsedTime = rawTimestamp ? new Date(rawTimestamp.replace(' UTC', 'Z')) : null;
    const retrievedAt =
      parsedTime && !Number.isNaN(parsedTime.getTime())
        ? parsedTime.toISOString()
        : new Date().toISOString();

    const bookingUrl = json.search_metadata?.google_flights_url;
    const currency = json.search_parameters?.currency || 'USD';
    const combined = [
      ...(Array.isArray(json.best_flights) ? json.best_flights : []),
      ...(Array.isArray(json.other_flights) ? json.other_flights : []),
    ];

    const options: TransportOption[] = [];
    for (let idx = 0; idx < combined.length && options.length < 10; idx++) {
      const group = combined[idx];
      const legs = Array.isArray(group.flights) ? group.flights : [];
      if (legs.length === 0) continue;

      const firstLeg = legs[0];
      const lastLeg = legs[legs.length - 1];
      const flightNumbers = legs
        .map((l) => l.flight_number?.trim())
        .filter((n): n is string => Boolean(n));
      const primaryAirline = firstLeg.airline || 'Airline';
      const primaryFlightNo = flightNumbers.join(' / ') || 'Flight';
      const depCode = firstLeg.departure_airport?.id || depIata;
      const arrCode = lastLeg.arrival_airport?.id || arrIata;
      const depTime = normalizeSerpApiTime(firstLeg.departure_airport?.time, req.date);
      const arrTime = normalizeSerpApiTime(lastLeg.arrival_airport?.time, req.date);
      const totalDuration = Math.max(30, Number(group.total_duration ?? firstLeg.duration ?? 90));
      const stops = Math.max(0, legs.length - 1);
      const price = typeof group.price === 'number' && group.price > 0 ? group.price : 0;
      const co2Kg = group.carbon_emissions?.this_flight
        ? Math.max(1, Math.round(group.carbon_emissions.this_flight / 1000))
        : 95;

      const highlights: string[] = [
        stops === 0 ? 'Nonstop' : `${stops} stop${stops === 1 ? '' : 's'}`,
        ...(firstLeg.travel_class ? [firstLeg.travel_class] : []),
        ...(price > 0
          ? [`Indicative search price (${currency} ${price}) — verify on booking provider`]
          : ['Fare not returned by search result']),
      ];

      options.push({
        id: `serpapi-${primaryFlightNo.replace(/\s+/g, '')}-${idx + 1}`,
        mode: 'flight',
        title: `${depCode} -> ${arrCode} (${primaryAirline} ${primaryFlightNo})`,
        origin: depCode,
        destination: arrCode,
        departureTime: depTime,
        arrivalTime: arrTime,
        totalDurationMinutes: totalDuration,
        totalCostUsd: price,
        transfers: stops,
        co2Kg,
        reliabilityScore: stops === 0 ? 90 : 82,
        isDemo: false,
        providerLabel: this.providerName,
        dataStatus: 'LIVE',
        fareType: price > 0 ? 'indicative' : 'unavailable',
        fetchedAt: retrievedAt,
        ...(bookingUrl ? { bookingUrl } : {}),
        highlights,
        legs: legs.map((l) => ({
          mode: 'flight' as const,
          provider: l.airline || primaryAirline,
          carrierCode: l.flight_number || primaryFlightNo,
          origin: l.departure_airport?.id || depCode,
          destination: l.arrival_airport?.id || arrCode,
          departureTime: normalizeSerpApiTime(l.departure_airport?.time, req.date),
          arrivalTime: normalizeSerpApiTime(l.arrival_airport?.time, req.date),
          durationMinutes: Math.max(20, Number(l.duration ?? totalDuration)),
        })),
      });
    }

    return {
      options,
      retrievedAt,
      normalizedOrigin: depIata,
      normalizedDestination: arrIata,
    };
  }
}
