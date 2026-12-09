import { useEffect, useState } from 'react';
import { ExternalLink, Search, Train } from 'lucide-react';
import { buildExternalBookingUrl } from '@trippivot/shared';
import { api } from '../lib/api';
import type { RouteComparisonPayload, TransportMode, TransportOption, Trip } from '../types/domain';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  PageHeader,
  Skeleton,
} from '../components/ui/primitives';
import { CityAutocomplete, findCityByName, type CitySuggestion } from '../components/ui/CityAutocomplete';
import { RouteComparisonWidget } from '../components/widgets/RouteComparisonWidget';

const MODES: TransportMode[] = ['flight', 'train', 'bus', 'mixed'];

export function SearchComparePage({
  activeTrip,
  prefill,
  onAddOptionToTrip,
}: {
  activeTrip?: Trip;
  prefill?: { origin: string; destination: string; date: string; auto?: boolean } | null;
  onAddOptionToTrip: (option: TransportOption) => Promise<void>;
}) {
  const [origin, setOrigin] = useState(prefill?.origin ?? 'Bengaluru');
  const [destination, setDestination] = useState(prefill?.destination ?? 'Goa');
  const [selectedOrigin, setSelectedOrigin] = useState<CitySuggestion | null>(
    prefill ? findCityByName(prefill.origin) ?? null : null
  );
  const [selectedDestination, setSelectedDestination] = useState<CitySuggestion | null>(
    prefill ? findCityByName(prefill.destination) ?? null : null
  );
  const [date, setDate] = useState(prefill?.date ?? '2026-12-08');
  const [maxBudget, setMaxBudget] = useState('');
  const [selectedModes, setSelectedModes] = useState<TransportMode[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [comparison, setComparison] = useState<RouteComparisonPayload | null>(null);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [addedMsg, setAddedMsg] = useState<string | null>(null);

  // Train Reference Catalog Lookup (separate from live providers)
  const [catalogTrainNo, setCatalogTrainNo] = useState('');
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogRes, setCatalogRes] = useState<{
    source: string;
    notice: string;
    collectedAt: string;
    totalCatalogRecords: number;
    matches: Array<{
      trainNumber: string;
      trainName: string;
      startingStation: string;
      destinationStation: string;
      sourceUrl: string;
      collectedAt: string;
    }>;
  } | null>(null);

  // Runs the live provider comparison for resolved cities. `travelDate` lets the
  // auto-search effect pass the prefill date without relying on stale state.
  const runComparison = async (
    originCity: CitySuggestion,
    destinationCity: CitySuggestion,
    travelDate?: string
  ) => {
    setOrigin(originCity.name);
    setDestination(destinationCity.name);
    setLoading(true);
    setError(null);
    setAddedMsg(null);
    try {
      const res = await api.compareRoutes({
        origin: originCity.name,
        destination: destinationCity.name,
        date: travelDate ?? date,
        modes: selectedModes.length > 0 ? selectedModes : undefined,
        maxBudgetUsd: maxBudget ? Number(maxBudget) : undefined,
      });
      setComparison(res.result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed');
    } finally {
      setLoading(false);
    }
  };

  // When the user hits "Search live transport" from Trip Details — or the search
  // preview on the Home page — we jump here pre-filled with origin/destination/date.
  // Home passes `auto: true` so the live comparison runs immediately.
  useEffect(() => {
    if (!prefill) return;
    setOrigin(prefill.origin);
    setDestination(prefill.destination);
    setDate(prefill.date);
    const from = findCityByName(prefill.origin) ?? null;
    const to = findCityByName(prefill.destination) ?? null;
    setSelectedOrigin(from);
    setSelectedDestination(to);
    setComparison(null);
    setError(null);
    setAddedMsg(null);
    if (prefill.auto && from && to) {
      void runComparison(from, to, prefill.date);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefill]);

  const toggleMode = (m: TransportMode) => {
    setSelectedModes((prev) =>
      prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]
    );
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    // Resolve to a canonical city (selected suggestion preferred, else a known
    // city name). Unknown free text is rejected rather than passed to providers.
    const originCity = selectedOrigin ?? findCityByName(origin);
    const destinationCity = selectedDestination ?? findCityByName(destination);
    if (!originCity || !destinationCity) {
      setComparison(null);
      setError(
        'Pick both origin and destination from the city suggestions — free text is not a valid city.'
      );
      return;
    }
    await runComparison(originCity, destinationCity);
  };

  const handleCatalogLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setCatalogLoading(true);
    setError(null);
    try {
      const res = await api.lookupTrainCatalog({
        origin: origin || undefined,
        destination: destination || undefined,
        trainNumber: catalogTrainNo || undefined,
      });
      setCatalogRes(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Catalog lookup failed');
    } finally {
      setCatalogLoading(false);
    }
  };

  const handleAdd = async (opt: TransportOption) => {
    setAddingId(opt.id);
    setAddedMsg(null);
    try {
      await onAddOptionToTrip(opt);
      setAddedMsg(`Added "${opt.title}" to ${activeTrip?.title ?? 'active trip'}.`);
    } finally {
      setAddingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="SmartRoute"
        title="Multi-Modal Search & Route Comparison"
        description="Compare flights, trains and buses across live providers, powered by the NitroStack MCP compare_routes tool and its interactive widget."
        icon={Search}
        actions={
          <Badge tone={comparison ? (comparison.isDemo ? 'amber' : 'emerald') : 'brand'}>
            {comparison
              ? comparison.isDemo
                ? 'TEST / DEMO'
                : 'LIVE PROVIDERS'
              : 'READY TO SEARCH'}
          </Badge>
        }
      />

      <Card className="p-5 sm:p-6">
        <form onSubmit={handleSearch} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <CityAutocomplete
                label="Origin"
                required
                value={origin}
                onChange={(v) => {
                  setOrigin(v);
                  setSelectedOrigin(null);
                }}
                onSelect={(city) => setSelectedOrigin(city)}
                onClear={() => setSelectedOrigin(null)}
                placeholder="Search a city (e.g. Bengaluru)"
              />
            </div>
            <div>
              <CityAutocomplete
                label="Destination"
                required
                value={destination}
                onChange={(v) => {
                  setDestination(v);
                  setSelectedDestination(null);
                }}
                onSelect={(city) => setSelectedDestination(city)}
                onClear={() => setSelectedDestination(null)}
                placeholder="Search a city (e.g. Goa)"
              />
            </div>
            <div>
              <label htmlFor="sc-travel-date" className="mb-1.5 block text-xs font-medium text-ink-500">
                Travel Date
              </label>
              <Input
                id="sc-travel-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>
            <div>
              <label htmlFor="sc-max-budget" className="mb-1.5 block text-xs font-medium text-ink-500">
                Max Budget (USD)
              </label>
              <Input
                id="sc-max-budget"
                type="number"
                placeholder="Optional"
                value={maxBudget}
                onChange={(e) => setMaxBudget(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-col gap-4 border-t border-ink-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-ink-500">Modes:</span>
              {MODES.map((m) => {
                const active = selectedModes.includes(m);
                return (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleMode(m)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium capitalize transition-colors cursor-pointer ${
                      active
                        ? 'border-brand-500 bg-brand-50 text-brand-700'
                        : 'border-ink-200 bg-white text-ink-500 hover:border-brand-300 hover:text-ink-900'
                    }`}
                  >
                    {m}
                  </button>
                );
              })}
            </div>

            <Button type="submit" disabled={loading} className="shrink-0">
              <Search className="h-4 w-4" />
              {loading ? 'Comparing Routes...' : 'Search & Compare Routes'}
            </Button>
          </div>
        </form>
      </Card>

      {error && <Alert tone="error" title="Search Error">{error}</Alert>}
      {addedMsg && <Alert tone="success">{addedMsg}</Alert>}

      {loading && (
        <div className="space-y-3">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      )}

      {!loading && comparison && (
        <div className="yasta-rise">
          <RouteComparisonWidget
            payload={comparison}
            onSelectOption={activeTrip ? handleAdd : undefined}
            addingOptionId={addingId}
          />
        </div>
      )}

      {!loading && !comparison && (
        <EmptyState
          icon={Search}
          title="Start a route comparison"
          description="Enter an origin and destination (e.g. Paris → Amsterdam, or Bengaluru → Goa), then click Search & Compare Routes to pull live multi-modal options."
        />
      )}

      {/* Passenger Train Reference Catalog (Separate from Live Providers) */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2.5 text-base font-semibold text-ink-900">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                <Train className="h-4 w-4" />
              </span>
              Passenger Train Reference Catalog (etrain.info)
            </h2>
            <p className="mt-1.5 text-xs text-ink-500">
              Catalog discovery only — NOT live running status, schedules, fares, or seat availability.
            </p>
          </div>
          <Badge tone="cyan">
            {catalogRes
              ? `${catalogRes.totalCatalogRecords} Trains · Collected ${catalogRes.collectedAt}`
              : 'Catalog Reference'}
          </Badge>
        </div>

        <form onSubmit={handleCatalogLookup} className="flex flex-wrap items-end gap-3">
          <div className="w-full sm:w-56">
            <label htmlFor="cat-train-number" className="mb-1.5 block text-xs font-medium text-ink-500">
              Train Number (optional)
            </label>
            <Input
              id="cat-train-number"
              value={catalogTrainNo}
              onChange={(e) => setCatalogTrainNo(e.target.value)}
              placeholder="e.g. 02545"
            />
          </div>
          <Button type="submit" variant="secondary" disabled={catalogLoading}>
            <Search className="h-4 w-4" />
            {catalogLoading ? 'Searching Catalog...' : 'Search Train Catalog'}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              const irctc = buildExternalBookingUrl({
                transportType: 'train',
                originCity: origin,
                destinationCity: destination,
                travelDate: date,
              });
              window.open(irctc.searchUrl, '_blank', 'noopener,noreferrer');
            }}
          >
            <ExternalLink className="h-4 w-4" />
            Continue to Booking Website (IRCTC)
          </Button>
        </form>

        {catalogRes && (
          <div className="space-y-2">
            <Alert tone="info">{catalogRes.notice}</Alert>
            {catalogRes.matches.length === 0 ? (
              <div className="py-6 text-center text-xs text-ink-500">
                No catalog trains matched those station/number filters.
              </div>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {catalogRes.matches.map((t) => (
                  <div
                    key={t.trainNumber}
                    className="flex items-center justify-between gap-2 rounded-xl border border-ink-200 bg-ink-50 p-3 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-ink-900">
                        {t.trainNumber} · {t.trainName}
                      </div>
                      <div className="mt-0.5 text-ink-500">
                        {t.startingStation} → {t.destinationStation}
                      </div>
                      <div className="mt-0.5 text-[10px] text-ink-400">
                        Source: etrain.info · Collected {t.collectedAt}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
