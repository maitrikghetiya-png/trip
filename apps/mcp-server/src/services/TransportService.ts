import 'reflect-metadata';
import { Inject, Injectable } from '@nitrostack/core';
import { rankTransferHubs, type TransportMode, type TransportOption } from '@trippivot/shared';
import type {
  ProviderStatus,
  TransportProviderAdapter,
  TransportSearchRequest,
  TransportSearchResult,
} from '../adapters/TransportAdapter.js';
import {
  BusProviderAdapter,
  FlightFareProviderAdapter,
  FlightProviderAdapter,
  TrainProviderAdapter,
} from '../adapters/ProviderAdapters.js';

export interface ProviderStatusSummary {
  mode: Exclude<TransportMode, 'mixed' | 'ferry'>;
  source: string;
  status: ProviderStatus;
  count: number;
  fetchedAt: string;
  unavailableReason?: string;
}

export interface ComparedTransportEntry {
  optionId: string;
  mode: TransportMode;
  title: string;
  totalPriceUsd: number;
  totalDurationMinutes: number;
  departureTime: string;
  arrivalTime: string;
  transfers: number;
  source: string;
  dataFreshness: string;
  isDemo: boolean;
  option: TransportOption;
}

export interface TransportComparisonReport {
  origin: string;
  destination: string;
  date: string;
  isDemo: boolean;
  demoNotice: string;
  comparedAt: string;
  cheapestOptionId: string;
  fastestOptionId: string;
  fewestTransfersOptionId: string;
  providerStatuses: ProviderStatusSummary[];
  entries: ComparedTransportEntry[];
}

@Injectable({
  deps: [FlightProviderAdapter, FlightFareProviderAdapter, TrainProviderAdapter, BusProviderAdapter],
})
export class TransportService {
  constructor(
    @Inject(FlightProviderAdapter) private readonly flightAdapter: TransportProviderAdapter,
    @Inject(FlightFareProviderAdapter) private readonly flightFareAdapter: TransportProviderAdapter,
    @Inject(TrainProviderAdapter) private readonly trainAdapter: TransportProviderAdapter,
    @Inject(BusProviderAdapter) private readonly busAdapter: TransportProviderAdapter
  ) {}

  async searchFlights(req: TransportSearchRequest): Promise<TransportSearchResult> {
    return this.flightAdapter.search(req);
  }

  async searchFlightFares(req: TransportSearchRequest): Promise<TransportSearchResult> {
    return this.flightFareAdapter.search(req);
  }

  async searchTrains(req: TransportSearchRequest): Promise<TransportSearchResult> {
    return this.trainAdapter.search(req);
  }

  async searchBuses(req: TransportSearchRequest): Promise<TransportSearchResult> {
    return this.busAdapter.search(req);
  }

  async compareTransportOptions(
    req: TransportSearchRequest & { modes?: TransportMode[] }
  ): Promise<TransportComparisonReport> {
    const requestedModes = req.modes && req.modes.length > 0 ? req.modes : ['flight', 'train', 'bus'];
    const tasks: Array<{
      mode: Exclude<TransportMode, 'mixed' | 'ferry'>;
      promise: Promise<TransportSearchResult>;
    }> = [];

    if (requestedModes.includes('flight') || requestedModes.includes('mixed')) {
      tasks.push({ mode: 'flight', promise: this.searchFlights(req) });
      tasks.push({ mode: 'flight', promise: this.searchFlightFares(req) });
    }
    if (requestedModes.includes('train') || requestedModes.includes('mixed')) {
      tasks.push({ mode: 'train', promise: this.searchTrains(req) });
    }
    if (requestedModes.includes('bus') || requestedModes.includes('mixed')) {
      tasks.push({ mode: 'bus', promise: this.searchBuses(req) });
    }

    // Use Promise.allSettled so a single provider failure (e.g. RailCore HTTP 404
    // for a date with no trains) does not break the entire multi-modal comparison.
    // Other live providers (flight, bus) still return results and recovery continues.
    const settled = await Promise.allSettled(
      tasks.map(async (t) => ({ mode: t.mode, res: await t.promise }))
    );

    const providerStatuses: ProviderStatusSummary[] = [];
    const entries: ComparedTransportEntry[] = [];

    for (const result of settled) {
      if (result.status === 'rejected') {
        // A provider threw unexpectedly (should not happen because BaseLiveTransportProvider
        // catches all errors internally, but stay defensive). Record as unavailable and
        // continue with other live providers.
        providerStatuses.push({
          mode: 'train' as Exclude<TransportMode, 'mixed' | 'ferry'>,
          source: 'Unknown Provider',
          status: 'PROVIDER_UNAVAILABLE',
          count: 0,
          fetchedAt: new Date().toISOString(),
          unavailableReason:
            result.reason instanceof Error ? result.reason.message : String(result.reason),
        });
        continue;
      }

      const { mode, res } = result.value;
      providerStatuses.push({
        mode,
        source: res.source,
        status: res.status,
        count: res.options.length,
        fetchedAt: res.fetchedAt,
        unavailableReason: res.unavailableReason,
      });

      for (const opt of res.options) {
        entries.push({
          optionId: opt.id,
          mode: opt.mode,
          title: opt.title,
          totalPriceUsd: opt.totalCostUsd,
          totalDurationMinutes: opt.totalDurationMinutes,
          departureTime: opt.departureTime,
          arrivalTime: opt.arrivalTime,
          transfers: opt.transfers,
          source: res.source,
          dataFreshness: res.fetchedAt,
          isDemo: res.isDemo,
          option: opt,
        });
      }
    }

    // SmartRoute multi-modal fallback: when NO direct transport is available for
    // the requested pair, attempt grounded multi-modal alternatives through
    // sensible transfer hubs. An alternative is only produced when EVERY leg is
    // backed by live provider data — we never invent a leg, fare or schedule.
    if (entries.length === 0 && (!req.modes || req.modes.length === 0)) {
      const multiModal = await this.buildMultiModalAlternatives(req);
      entries.push(...multiModal);
    }

    const pricedEntries = entries.filter(
      (e) => e.option.fareType !== 'unavailable' && e.totalPriceUsd > 0
    );
    const sortedByPrice = [...pricedEntries].sort((a, b) => a.totalPriceUsd - b.totalPriceUsd);
    const sortedByDuration = [...entries].sort(
      (a, b) => a.totalDurationMinutes - b.totalDurationMinutes
    );
    const sortedByTransfers = [...entries].sort((a, b) => a.transfers - b.transfers);

    const fulfilled = settled.filter((r): r is { status: 'fulfilled'; value: { mode: Exclude<TransportMode, 'mixed' | 'ferry'>; res: TransportSearchResult } } => r.status === 'fulfilled');
    const isDemo = fulfilled.some(({ value: { res } }) => res.isDemo);
    const liveSources = providerStatuses.filter((p) => p.status === 'LIVE').map((p) => p.source);
    const unavailableSources = providerStatuses
      .filter((p) => p.status !== 'LIVE')
      .map((p) => `${p.source} (${p.status})`);

    const demoNotice = isDemo
      ? 'TEST/DEMO FIXTURE DATA: Simulated schedules & fares.'
      : liveSources.length > 0
        ? `Live provider data from ${liveSources.join(', ')}${
            unavailableSources.length > 0 ? `; unavailable: ${unavailableSources.join(', ')}` : ''
          }. No ticket has been booked.`
        : `No live transport options returned (${unavailableSources.join(', ')}).`;

    return {
      origin: req.origin,
      destination: req.destination,
      date: req.date,
      isDemo,
      demoNotice,
      comparedAt: new Date().toISOString(),
      cheapestOptionId: sortedByPrice[0]?.optionId ?? '',
      fastestOptionId: sortedByDuration[0]?.optionId ?? '',
      fewestTransfersOptionId: sortedByTransfers[0]?.optionId ?? '',
      providerStatuses,
      entries,
    };
  }

  /**
   * Search a single leg (origin -> destination) across all live adapters and
   * return only the grounded options they actually returned. Never fabricates.
   */
  private async searchLeg(
    origin: string,
    destination: string,
    date: string,
    passengers?: number
  ): Promise<TransportOption[]> {
    const legReq: TransportSearchRequest = {
      origin,
      destination,
      date,
      ...(typeof passengers === 'number' ? { passengers } : {}),
    };
    const settled = await Promise.allSettled([
      this.flightAdapter.search(legReq),
      this.flightFareAdapter.search(legReq),
      this.trainAdapter.search(legReq),
      this.busAdapter.search(legReq),
    ]);
    const options: TransportOption[] = [];
    for (const r of settled) {
      if (r.status !== 'fulfilled') continue;
      for (const opt of r.value.options) options.push(opt);
    }
    return options;
  }

  /**
   * Build grounded multi-modal alternatives (e.g. train + bus, flight + road
   * transfer) through at most two sensible transfer hubs. Each hub is chosen
   * from the shared dataset's transfer-hub ranking (geographically on the way,
   * never a circular detour). An alternative is emitted ONLY when both legs have
   * at least one live option — a missing leg means the route is NOT claimed.
   */
  private async buildMultiModalAlternatives(
    req: TransportSearchRequest
  ): Promise<ComparedTransportEntry[]> {
    const hubs = rankTransferHubs(req.origin, req.destination, 2);
    if (hubs.length === 0) return [];

    const entries: ComparedTransportEntry[] = [];

    for (const hub of hubs) {
      const [legA, legB] = await Promise.all([
        this.searchLeg(req.origin, hub.name, req.date, req.passengers),
        this.searchLeg(hub.name, req.destination, req.date, req.passengers),
      ]);
      if (legA.length === 0 || legB.length === 0) continue;

      const aOptions = pickBestLegOptions(legA, 2);
      const bOptions = pickBestLegOptions(legB, 2);

      let comboIndex = 0;
      for (const a of aOptions) {
        for (const b of bOptions) {
          comboIndex += 1;
          const option = combineLegs(a, b, hub.name, comboIndex);
          entries.push({
            optionId: option.id,
            mode: option.mode,
            title: option.title,
            totalPriceUsd: option.totalCostUsd,
            totalDurationMinutes: option.totalDurationMinutes,
            departureTime: option.departureTime,
            arrivalTime: option.arrivalTime,
            transfers: option.transfers,
            source: option.providerLabel,
            dataFreshness: option.fetchedAt ?? new Date().toISOString(),
            isDemo: false,
            option,
          });
        }
      }
    }

    return entries;
  }
}

/** Keep a couple of the most useful grounded options per leg (cheapest priced first). */
function pickBestLegOptions(options: TransportOption[], limit: number): TransportOption[] {
  return [...options]
    .sort((a, b) => {
      const aPriced = a.fareType !== 'unavailable' && a.totalCostUsd > 0 ? 0 : 1;
      const bPriced = b.fareType !== 'unavailable' && b.totalCostUsd > 0 ? 0 : 1;
      return aPriced - bPriced || a.totalDurationMinutes - b.totalDurationMinutes;
    })
    .slice(0, limit);
}

/**
 * Combine two grounded leg options into one clearly-labelled multi-modal option.
 * Transfer wait time is NOT invented: the combined duration is simply the sum of
 * the live leg durations, and this is stated in the highlights.
 */
function combineLegs(
  a: TransportOption,
  b: TransportOption,
  transferCity: string,
  comboIndex: number
): TransportOption {
  const aFareKnown = a.fareType !== 'unavailable' && a.totalCostUsd > 0;
  const bFareKnown = b.fareType !== 'unavailable' && b.totalCostUsd > 0;
  const fareKnown = aFareKnown && bFareKnown;
  const totalCostUsd = (aFareKnown ? a.totalCostUsd : 0) + (bFareKnown ? b.totalCostUsd : 0);

  const highlights = [
    `Multi-modal route via ${transferCity} (${a.mode} + ${b.mode})`,
    `Leg 1 (${a.mode}) · ${a.providerLabel}: ${a.title}`,
    `Leg 2 (${b.mode}) · ${b.providerLabel}: ${b.title}`,
    `Transfer at ${transferCity} — transfer wait time not provided by the live sources`,
    fareKnown
      ? 'Combined fare = sum of live per-leg fares (indicative)'
      : 'Combined fare incomplete — at least one leg has no live fare',
  ];

  const id = `multimodal-${transferCity}-${a.mode}-${b.mode}-${comboIndex}`
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .toLowerCase();

  return {
    id,
    mode: 'mixed',
    title: `${a.origin} → ${transferCity} → ${b.destination} (${a.mode} + ${b.mode})`,
    origin: a.origin,
    destination: b.destination,
    departureTime: a.departureTime,
    arrivalTime: b.arrivalTime,
    totalDurationMinutes: a.totalDurationMinutes + b.totalDurationMinutes,
    totalCostUsd,
    transfers: Math.max(a.transfers + b.transfers + 1, 1),
    co2Kg: a.co2Kg + b.co2Kg,
    reliabilityScore: Math.min(a.reliabilityScore, b.reliabilityScore),
    isDemo: false,
    providerLabel: 'SmartRoute multi-modal',
    dataStatus: 'LIVE',
    fareType: fareKnown ? 'indicative' : 'unavailable',
    fetchedAt: new Date().toISOString(),
    highlights,
    legs: [...a.legs, ...b.legs],
  };
}
