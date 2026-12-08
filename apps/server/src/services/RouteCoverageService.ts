import { getDatasetCoverage, INDIAN_LOCATIONS } from '@trippivot/shared';

/**
 * A single provider's status for one route comparison (as reported by the live
 * transport engine via the compare_transport_options MCP tool).
 */
export interface CoverageProviderStatus {
  mode: string;
  source: string;
  status: string;
  count: number;
  unavailableReason?: string;
}

export interface CoverageProviderStat {
  provider: string;
  live: number;
  zeroResults: number;
  unavailable: number;
  notConfigured: number;
  locationNotSupported: number;
}

export type CoverageRouteOutcome = 'LIVE_RESULTS' | 'NO_RESULTS' | 'BLOCKED';

export interface CoverageRouteRecord {
  origin: string;
  destination: string;
  date: string;
  testedAt: string;
  optionCount: number;
  outcome: CoverageRouteOutcome;
  providers: CoverageProviderStatus[];
}

export interface RouteCoverageReport {
  generatedAt: string;
  dataset: {
    totalCities: number;
    withVerifiedAirport: number;
    withVerifiedRailway: number;
    withNeitherCode: number;
    statesCovered: string[];
    unionTerritoriesCovered: string[];
  };
  busPlease: {
    forwardableCities: number;
    note: string;
  };
  providerStats: CoverageProviderStat[];
  routesTested: number;
  routes: CoverageRouteRecord[];
  routesWithLiveResults: number;
  routesWithNoResults: number;
  routesBlocked: number;
  notes: string[];
}

/**
 * Developer/admin route-coverage tracker.
 *
 * It reports the size and composition of the bundled Indian city dataset (honest
 * counts — never an invented "100% coverage" figure) together with the ACTUAL
 * provider outcomes observed at runtime for every route comparison the app has
 * run. A city pair can always be ATTEMPTED; this report shows where providers
 * genuinely returned results, where they returned zero, and where they were
 * unreachable / not configured / had no verified identifier for a city.
 */
export class RouteCoverageService {
  private readonly routes = new Map<string, CoverageRouteRecord>();
  private readonly providers = new Map<string, CoverageProviderStat>();

  recordComparison(report: {
    origin: string;
    destination: string;
    date: string;
    providerStatuses?: CoverageProviderStatus[];
    entries?: Array<{ option: unknown }>;
  }): void {
    const statuses = report.providerStatuses ?? [];
    const optionCount = report.entries?.length ?? 0;

    const anyLive = statuses.some((s) => s.status === 'LIVE');
    const anyLiveWithResults = statuses.some((s) => s.status === 'LIVE' && s.count > 0);
    const outcome: CoverageRouteOutcome = anyLiveWithResults
      ? 'LIVE_RESULTS'
      : anyLive
        ? 'NO_RESULTS'
        : 'BLOCKED';

    const key = `${report.origin}→${report.destination}|${report.date}`;
    this.routes.set(key, {
      origin: report.origin,
      destination: report.destination,
      date: report.date,
      testedAt: new Date().toISOString(),
      optionCount,
      outcome,
      providers: statuses,
    });

    for (const s of statuses) {
      const stat =
        this.providers.get(s.source) ??
        ({
          provider: s.source,
          live: 0,
          zeroResults: 0,
          unavailable: 0,
          notConfigured: 0,
          locationNotSupported: 0,
        } satisfies CoverageProviderStat);

      if (s.status === 'LIVE') {
        if (s.count > 0) stat.live += 1;
        else stat.zeroResults += 1;
      } else if (s.status === 'PROVIDER_NOT_CONFIGURED') {
        stat.notConfigured += 1;
      } else if (s.status === 'PROVIDER_UNAVAILABLE') {
        if (s.unavailableReason?.includes('LOCATION_NOT_SUPPORTED')) {
          stat.locationNotSupported += 1;
        } else {
          stat.unavailable += 1;
        }
      }

      this.providers.set(s.source, stat);
    }
  }

  generateReport(): RouteCoverageReport {
    const dataset = getDatasetCoverage();
    const routes = [...this.routes.values()].sort(
      (a, b) => a.origin.localeCompare(b.origin) || a.destination.localeCompare(b.destination)
    );

    return {
      generatedAt: new Date().toISOString(),
      dataset,
      busPlease: {
        forwardableCities: INDIAN_LOCATIONS.length,
        note:
          'SmartRoute forwards the canonical city name for every dataset city to the BusPlease MCP search_buses tool. ' +
          'Actual resolvability is determined live per query by BusPlease — cities it does not list return zero bus results (reported honestly).',
      },
      providerStats: [...this.providers.values()].sort((a, b) =>
        a.provider.localeCompare(b.provider)
      ),
      routesTested: routes.length,
      routes,
      routesWithLiveResults: routes.filter((r) => r.outcome === 'LIVE_RESULTS').length,
      routesWithNoResults: routes.filter((r) => r.outcome === 'NO_RESULTS').length,
      routesBlocked: routes.filter((r) => r.outcome === 'BLOCKED').length,
      notes: [
        'Dataset counts are the size and verified-code composition of the bundled Indian city/town dataset.',
        'Provider and route counts are RUNTIME observations from comparisons run in this session — they are not a claim of universal coverage.',
        'Any valid Indian city pair can be ATTEMPTED from the SmartRoute search; individual providers may still have no service, no verified airport/station code, or be temporarily unavailable for a given city or date.',
      ],
    };
  }
}
