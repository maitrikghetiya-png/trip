import { useEffect, useState } from 'react';
import { ExternalLink, Search, Train } from 'lucide-react';
import { buildExternalBookingUrl } from '@trippivot/shared';
import { api } from '../lib/api';
import type { RouteComparisonPayload, TransportMode, TransportOption, Trip } from '../types/domain';
import { Alert, Badge, Button, Card, Input, Skeleton } from '../components/ui/primitives';
import { CityAutocomplete, findCityByName, type CitySuggestion } from '../components/ui/CityAutocomplete';
import { RouteComparisonWidget } from '../components/widgets/RouteComparisonWidget';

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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-[#14213D]">Multi-Modal Search & Route Comparison</h2>
          <p className="text-xs text-[#64748B]">
            Powered by NitroStack MCP <code className="text-indigo-600">compare_routes</code> tool + interactive widget.
          </p>
        </div>
        <Badge tone={comparison ? (comparison.isDemo ? 'amber' : 'emerald') : 'indigo'}>
          {comparison
            ? comparison.isDemo
              ? 'TEST / DEMO'
              : 'LIVE PROVIDERS'
            : 'READY TO SEARCH'}
        </Badge>
      </div>

      <Card>
        <form onSubmit={handleSearch} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-4">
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
              <label className="block text-xs text-[#64748B] mb-1">Travel Date</label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
            </div>
            <div>
              <label className="block text-xs text-[#64748B] mb-1">Max Budget (USD)</label>
              <Input
                type="number"
                placeholder="Optional"
                value={maxBudget}
                onChange={(e) => setMaxBudget(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-[#64748B]">Modes:</span>
              {(['flight', 'train', 'bus', 'mixed'] as TransportMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => toggleMode(m)}
                  className={`rounded-lg px-3 py-1 text-xs font-medium capitalize border cursor-pointer ${
                    selectedModes.includes(m)
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                      : 'border-[#E2E8F0] bg-slate-50 text-[#64748B] hover:text-[#14213D]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            <Button type="submit" disabled={loading}>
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
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      )}

      {!loading && comparison && (
        <RouteComparisonWidget
          payload={comparison}
          onSelectOption={activeTrip ? handleAdd : undefined}
          addingOptionId={addingId}
        />
      )}

      {!loading && !comparison && (
        <Card className="text-center py-10 text-sm text-[#64748B]">
          Enter an origin and destination (e.g. <strong>Paris → Amsterdam</strong> or{' '}
          <strong>Bengaluru → Goa</strong>) and click <strong>Search & Compare Routes</strong>.
        </Card>
      )}

      {/* Passenger Train Reference Catalog (Separate from Live Providers) */}
      <Card className="border-[#E2E8F0] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-[#14213D] flex items-center gap-2">
              <Train className="h-4 w-4 text-indigo-600" />
              Passenger Train Reference Catalog (etrain.info)
            </h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              Catalog discovery only — NOT live running status, schedules, fares, or seat availability.
            </p>
          </div>
          <Badge tone="cyan">
            {catalogRes ? `${catalogRes.totalCatalogRecords} Trains · Collected ${catalogRes.collectedAt}` : 'Catalog Reference'}
          </Badge>
        </div>

        <form onSubmit={handleCatalogLookup} className="flex flex-wrap gap-2 items-end">
          <div className="w-48">
            <label className="block text-xs text-[#64748B] mb-1">Train Number (optional)</label>
            <Input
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
              <div className="text-xs text-[#64748B] py-4 text-center">
                No catalog trains matched those station/number filters.
              </div>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {catalogRes.matches.map((t) => (
                  <div
                    key={t.trainNumber}
                    className="rounded-xl border border-[#E2E8F0] bg-slate-50 p-3 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-[#14213D]">
                        {t.trainNumber} · {t.trainName}
                      </div>
                      <div className="text-[#64748B] mt-0.5">
                        {t.startingStation} → {t.destinationStation}
                      </div>
                      <div className="text-[10px] text-[#94A3B8] mt-0.5">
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
