import { useState } from 'react';
import { Calendar, Compass, DollarSign, PlusCircle, Route, Users } from 'lucide-react';
import type { TransportMode } from '../types/domain';
import { Alert, Badge, Button, Card, Input, PageHeader } from '../components/ui/primitives';
import { CityAutocomplete, formatCityIdentifiers, type CitySuggestion } from '../components/ui/CityAutocomplete';
import { ModeIcon } from '../components/widgets/ModeIcon';

export function CreateTripPage({
  onCreateTrip,
  onCancel,
}: {
  onCreateTrip: (input: {
    title: string;
    description: string;
    origin: string;
    destination: string;
    startDate: string;
    endDate: string;
    budgetUsd: number;
    originIata?: string;
    destinationIata?: string;
    originRailCode?: string;
    destinationRailCode?: string;
  }) => Promise<void>;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState('');
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [originCity, setOriginCity] = useState<CitySuggestion | null>(null);
  const [destinationCity, setDestinationCity] = useState<CitySuggestion | null>(null);
  const [departureDate, setDepartureDate] = useState('2026-12-20');
  const [returnDate, setReturnDate] = useState('2026-12-23');
  const [travelers, setTravelers] = useState('2');
  const [budgetUsd, setBudgetUsd] = useState('1800');
  const [preferredModes, setPreferredModes] = useState<TransportMode[]>(['train', 'flight']);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleMode = (m: TransportMode) => {
    setPreferredModes((prev) =>
      prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // A city must be picked from the suggestions — free text alone is not a
    // valid city and would break the live provider lookups downstream.
    if (!originCity || !destinationCity) {
      setError(
        'Select both origin and destination from the city suggestions so live providers receive valid location codes.'
      );
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const tripTitle = title.trim() || `${originCity.name} to ${destinationCity.name} Trip`;
      const desc = `Travelers: ${travelers} · Preferred modes: ${
        preferredModes.length > 0 ? preferredModes.join(', ') : 'any'
      }`;
      await onCreateTrip({
        title: tripTitle,
        description: desc,
        origin: originCity.name,
        destination: destinationCity.name,
        startDate: departureDate,
        endDate: returnDate,
        budgetUsd: Number(budgetUsd) || 1500,
        originIata: originCity.iata,
        destinationIata: destinationCity.iata,
        originRailCode: originCity.railwayCode,
        destinationRailCode: destinationCity.railwayCode,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create trip');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        eyebrow="Plan a journey"
        title="Create New Trip"
        description="Plan a multi-modal journey with built-in SmartRoute disruption protection."
        icon={Compass}
        actions={<Badge tone="emerald">Live Providers</Badge>}
      />

      {error && <Alert tone="error" title="Could not create trip">{error}</Alert>}

      <Card className="p-5 sm:p-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          <section className="space-y-4">
            <SectionHeading icon={Compass} title="Trip Overview" />
            <div>
              <label htmlFor="trip-name" className="mb-1.5 block text-xs font-medium text-ink-500">
                Trip Name (optional)
              </label>
              <Input
                id="trip-name"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Winter European Partner Tour"
              />
              <p className="mt-1 text-[11px] text-ink-400">
                Leave blank and we&apos;ll name it after your route.
              </p>
            </div>
          </section>

          <section className="space-y-4 border-t border-ink-200 pt-6">
            <SectionHeading icon={Compass} title="Route" />
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <CityAutocomplete
                  label="Origin"
                  required
                  value={origin}
                  onChange={(v) => {
                    setOrigin(v);
                    setOriginCity(null);
                  }}
                  onSelect={(city) => setOriginCity(city)}
                  onClear={() => setOriginCity(null)}
                  placeholder="Search a city (e.g. Bengaluru)"
                />
                {originCity && (
                  <p className="mt-1 text-[11px] font-medium text-emerald-600">
                    Selected: {originCity.displayName}
                    {formatCityIdentifiers(originCity) ? ` · ${formatCityIdentifiers(originCity)}` : ''}
                  </p>
                )}
              </div>
              <div>
                <CityAutocomplete
                  label="Destination"
                  required
                  value={destination}
                  onChange={(v) => {
                    setDestination(v);
                    setDestinationCity(null);
                  }}
                  onSelect={(city) => setDestinationCity(city)}
                  onClear={() => setDestinationCity(null)}
                  placeholder="Search a city (e.g. Goa)"
                />
                {destinationCity && (
                  <p className="mt-1 text-[11px] font-medium text-emerald-600">
                    Selected: {destinationCity.displayName}
                    {formatCityIdentifiers(destinationCity)
                      ? ` · ${formatCityIdentifiers(destinationCity)}`
                      : ''}
                  </p>
                )}
              </div>
            </div>
          </section>

          <section className="space-y-4 border-t border-ink-200 pt-6">
            <SectionHeading icon={Calendar} title="Dates & Travelers" />
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="departure-date"
                  className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-ink-500"
                >
                  <Calendar className="h-3.5 w-3.5 text-brand-600" /> Departure Date
                </label>
                <Input
                  id="departure-date"
                  type="date"
                  required
                  value={departureDate}
                  onChange={(e) => setDepartureDate(e.target.value)}
                />
              </div>
              <div>
                <label
                  htmlFor="return-date"
                  className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-ink-500"
                >
                  <Calendar className="h-3.5 w-3.5 text-brand-600" /> Return Date
                </label>
                <Input
                  id="return-date"
                  type="date"
                  required
                  value={returnDate}
                  onChange={(e) => setReturnDate(e.target.value)}
                />
              </div>
              <div>
                <label
                  htmlFor="travelers"
                  className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-ink-500"
                >
                  <Users className="h-3.5 w-3.5 text-brand-600" /> Number of Travelers
                </label>
                <Input
                  id="travelers"
                  type="number"
                  min={1}
                  max={20}
                  required
                  value={travelers}
                  onChange={(e) => setTravelers(e.target.value)}
                />
              </div>
              <div>
                <label
                  htmlFor="budget-usd"
                  className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-ink-500"
                >
                  <DollarSign className="h-3.5 w-3.5 text-emerald-600" /> Budget Preference (USD)
                </label>
                <Input
                  id="budget-usd"
                  type="number"
                  min={50}
                  required
                  value={budgetUsd}
                  onChange={(e) => setBudgetUsd(e.target.value)}
                />
                <p className="mt-1 text-[11px] text-ink-400">Used to rank options by value.</p>
              </div>
            </div>
          </section>

          <section className="space-y-4 border-t border-ink-200 pt-6">
            <SectionHeading icon={Route} title="Transport Preferences" />
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {(['flight', 'train', 'bus', 'mixed'] as TransportMode[]).map((mode) => {
                const active = preferredModes.includes(mode);
                return (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleMode(mode)}
                    className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium capitalize transition-colors cursor-pointer ${
                      active
                        ? 'border-brand-500 bg-brand-50 text-brand-700'
                        : 'border-ink-200 bg-white text-ink-500 hover:border-brand-300 hover:text-ink-900'
                    }`}
                  >
                    <ModeIcon mode={mode} className="h-4 w-4" />
                    {mode}
                  </button>
                );
              })}
            </div>
          </section>

          <div className="flex items-center justify-end gap-3 border-t border-ink-200 pt-5">
            <Button type="button" variant="ghost" onClick={onCancel}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              <PlusCircle className="h-4 w-4" />
              {submitting ? 'Creating Trip...' : 'Create Trip & View Itinerary'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

function SectionHeading({
  icon: Icon,
  title,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
}) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
        <Icon className="h-4 w-4" />
      </span>
      <h2 className="text-sm font-semibold text-ink-900">{title}</h2>
    </div>
  );
}
