import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bus,
  CheckCircle2,
  Database,
  MapPin,
  Plane,
  Radar,
  RefreshCw,
  Route,
  Train,
  XCircle,
} from 'lucide-react';
import { api } from '../lib/api';
import type { CoverageRouteRecord, RouteCoverageReport } from '../types/domain';
import { Alert, Badge, Button, Card, PageHeader, Skeleton } from '../components/ui/primitives';

function outcomeBadge(outcome: CoverageRouteRecord['outcome']) {
  if (outcome === 'LIVE_RESULTS') return <Badge tone="emerald">Live results</Badge>;
  if (outcome === 'NO_RESULTS') return <Badge tone="amber">No results</Badge>;
  return <Badge tone="rose">Blocked</Badge>;
}

export function CoveragePage({ onOpenSmartRoute }: { onOpenSmartRoute: () => void }) {
  const [report, setReport] = useState<RouteCoverageReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.routeCoverage();
      setReport(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load route coverage report.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Developer report"
        title="Route Coverage"
        description="The size and verified-code composition of the bundled Indian city dataset, plus the real provider outcomes observed for every SmartRoute comparison run in this session. Any valid Indian city pair can be attempted; individual providers may still have no service, no verified code, or be unavailable for a given city or date."
        icon={Radar}
        actions={
          <>
            <Badge tone="brand">Developer Report</Badge>
            <Badge tone="cyan">No invented percentages</Badge>
            <Button variant="secondary" onClick={() => void load()} disabled={loading}>
              <RefreshCw className={loading ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} />
              Refresh
            </Button>
            <Button variant="primary" onClick={onOpenSmartRoute}>
              <Route className="h-4 w-4" />
              Open SmartRoute
            </Button>
          </>
        }
      />

      {error && (
        <Alert tone="error" title="Could not load coverage report">
          {error}
        </Alert>
      )}

      {loading && !report && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i}>
              <Skeleton className="h-16 w-full" />
            </Card>
          ))}
        </div>
      )}

      {report && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="space-y-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-brand-100 bg-brand-50 text-brand-600">
                  <Database className="h-4 w-4" />
                </span>
                <span className="text-xs font-medium uppercase tracking-wide text-ink-500">
                  Cities in dataset
                </span>
              </div>
              <div className="text-3xl font-extrabold tracking-[-0.02em] text-ink-900">
                {report.dataset.totalCities}
              </div>
              <div className="text-xs text-ink-500">
                {report.dataset.statesCovered.length} states · {report.dataset.unionTerritoriesCovered.length} UTs
              </div>
            </Card>

            <Card className="space-y-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-brand-100 bg-brand-50 text-brand-600">
                  <Plane className="h-4 w-4" />
                </span>
                <span className="text-xs font-medium uppercase tracking-wide text-ink-500">
                  Verified airports
                </span>
              </div>
              <div className="text-3xl font-extrabold tracking-[-0.02em] text-ink-900">
                {report.dataset.withVerifiedAirport}
              </div>
              <div className="text-xs text-ink-500">cities with an IATA code</div>
            </Card>

            <Card className="space-y-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-brand-100 bg-brand-50 text-brand-600">
                  <Train className="h-4 w-4" />
                </span>
                <span className="text-xs font-medium uppercase tracking-wide text-ink-500">
                  Verified rail stations
                </span>
              </div>
              <div className="text-3xl font-extrabold tracking-[-0.02em] text-ink-900">
                {report.dataset.withVerifiedRailway}
              </div>
              <div className="text-xs text-ink-500">cities with a station code</div>
            </Card>

            <Card className="space-y-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-brand-100 bg-brand-50 text-brand-600">
                  <Bus className="h-4 w-4" />
                </span>
                <span className="text-xs font-medium uppercase tracking-wide text-ink-500">
                  Bus-forwardable
                </span>
              </div>
              <div className="text-3xl font-extrabold tracking-[-0.02em] text-ink-900">
                {report.busPlease.forwardableCities}
              </div>
              <div className="text-xs text-ink-500">cities sent to BusPlease</div>
            </Card>
          </div>

          <Card className="space-y-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-brand-100 bg-brand-50 text-brand-600">
                <MapPin className="h-4 w-4" />
              </span>
              <h3 className="text-sm font-semibold text-ink-900">
                Cities with neither a verified airport nor station
              </h3>
            </div>
            <div className="text-3xl font-extrabold tracking-[-0.02em] text-ink-900">
              {report.dataset.withNeitherCode}
            </div>
            <p className="text-xs leading-relaxed text-ink-500">
              These cities are still searchable — flight/train providers honestly report that no
              verified code exists, while bus providers receive the canonical city name.
            </p>
          </Card>

          <Card>
            <h3 className="text-sm font-semibold text-ink-900">Provider search outcomes (this session)</h3>
            <p className="mt-1 text-xs text-ink-500">
              Recorded from actual comparisons. A provider with 0 live and 0 zero-results has simply
              not been queried yet.
            </p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b border-ink-200 text-xs uppercase tracking-wide text-ink-500">
                    <th className="py-2 pr-4 font-medium">Provider</th>
                    <th className="py-2 pr-4 font-medium">Live (≥1)</th>
                    <th className="py-2 pr-4 font-medium">Zero results</th>
                    <th className="py-2 pr-4 font-medium">Unavailable</th>
                    <th className="py-2 pr-4 font-medium">Not configured</th>
                    <th className="py-2 pr-4 font-medium">No verified code</th>
                  </tr>
                </thead>
                <tbody>
                  {report.providerStats.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-3 text-ink-400">
                        No comparisons have been recorded yet this session.
                      </td>
                    </tr>
                  ) : (
                    report.providerStats.map((p) => (
                      <tr key={p.provider} className="border-b border-ink-200">
                        <td className="py-2 pr-4 text-ink-900">{p.provider}</td>
                        <td className="py-2 pr-4 text-emerald-600">{p.live}</td>
                        <td className="py-2 pr-4 text-amber-600">{p.zeroResults}</td>
                        <td className="py-2 pr-4 text-rose-600">{p.unavailable}</td>
                        <td className="py-2 pr-4 text-ink-500">{p.notConfigured}</td>
                        <td className="py-2 pr-4 text-orange-600">{p.locationNotSupported}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="grid gap-4 sm:grid-cols-3">
            <Card className="space-y-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-brand-100 bg-brand-50 text-brand-600">
                  <Route className="h-4 w-4" />
                </span>
                <span className="text-xs font-medium uppercase tracking-wide text-ink-500">
                  Routes tested
                </span>
              </div>
              <div className="text-3xl font-extrabold tracking-[-0.02em] text-ink-900">
                {report.routesTested}
              </div>
            </Card>
            <Card className="space-y-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-100 bg-emerald-50 text-emerald-600">
                  <CheckCircle2 className="h-4 w-4" />
                </span>
                <span className="text-xs font-medium uppercase tracking-wide text-ink-500">
                  With live results
                </span>
              </div>
              <div className="text-3xl font-extrabold tracking-[-0.02em] text-emerald-600">
                {report.routesWithLiveResults}
              </div>
            </Card>
            <Card className="space-y-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-100 bg-amber-50 text-amber-600">
                  <AlertTriangle className="h-4 w-4" />
                </span>
                <span className="text-xs font-medium uppercase tracking-wide text-ink-500">
                  No results / blocked
                </span>
              </div>
              <div className="text-3xl font-extrabold tracking-[-0.02em] text-amber-600">
                {report.routesWithNoResults + report.routesBlocked}
              </div>
              <div className="text-xs text-ink-500">
                {report.routesWithNoResults} no results · {report.routesBlocked} blocked
              </div>
            </Card>
          </div>

          <Card>
            <h3 className="text-sm font-semibold text-ink-900">Routes tested</h3>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead>
                  <tr className="border-b border-ink-200 text-xs uppercase tracking-wide text-ink-500">
                    <th className="py-2 pr-4 font-medium">Route</th>
                    <th className="py-2 pr-4 font-medium">Date</th>
                    <th className="py-2 pr-4 font-medium">Outcome</th>
                    <th className="py-2 pr-4 font-medium">Options</th>
                    <th className="py-2 pr-4 font-medium">Providers</th>
                  </tr>
                </thead>
                <tbody>
                  {report.routes.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-3 text-ink-400">
                        No routes tested yet. Run a search in SmartRoute to populate this report.
                      </td>
                    </tr>
                  ) : (
                    report.routes.map((r) => (
                      <tr key={`${r.origin}-${r.destination}-${r.date}`} className="border-b border-ink-200 align-top">
                        <td className="py-2 pr-4 text-ink-900">
                          {r.origin} → {r.destination}
                        </td>
                        <td className="py-2 pr-4 text-ink-500">{r.date}</td>
                        <td className="py-2 pr-4">{outcomeBadge(r.outcome)}</td>
                        <td className="py-2 pr-4 text-ink-900">{r.optionCount}</td>
                        <td className="py-2 pr-4">
                          <div className="flex flex-wrap gap-1.5">
                            {r.providers.map((p) => (
                              <span
                                key={`${p.source}-${p.mode}`}
                                className="inline-flex items-center gap-1 rounded border border-ink-200 bg-ink-50 px-1.5 py-0.5 text-[10px] text-ink-500"
                              >
                                {p.status === 'LIVE' ? (
                                  p.count > 0 ? (
                                    <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                                  ) : (
                                    <AlertTriangle className="h-3 w-3 text-amber-600" />
                                  )
                                ) : (
                                  <XCircle className="h-3 w-3 text-rose-600" />
                                )}
                                {p.source}: {p.status}
                                {p.status === 'LIVE' ? ` (${p.count})` : ''}
                              </span>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>

          <Card>
            <h3 className="text-sm font-semibold text-ink-900">Notes</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-ink-500">
              {report.notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
              <li>{report.busPlease.note}</li>
            </ul>
          </Card>
        </>
      )}
    </div>
  );
}
