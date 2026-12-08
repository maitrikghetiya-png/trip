import { useState } from 'react';
import { Calendar, Compass, DollarSign, PlusCircle, Users } from 'lucide-react';
import type { TransportMode } from '../types/domain';
import { Alert, Badge, Button, Card, Input } from '../components/ui/primitives';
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
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-2xl font-bold text-white flex items-center gap-2">
            <Compass className="h-6 w-6 text-indigo-400" />
            Create New Trip
          </h2>
          <p className="text-sm text-slate-400 mt-0.5">
            Plan a multi-modal journey with built-in SmartRoute disruption protection.
          </p>
        </div>
        <Badge tone="emerald">Live Providers</Badge>
      </div>

      {error && <Alert tone="error" title="Could not create trip">{error}</Alert>}

      <Card className="p-6">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Trip Name (optional)
            </label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Winter European Partner Tour"
            />
          </div>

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
                <p className="mt-1 text-[11px] text-emerald-400">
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
                <p className="mt-1 text-[11px] text-emerald-400">
                  Selected: {destinationCity.displayName}
                  {formatCityIdentifiers(destinationCity)
                    ? ` · ${formatCityIdentifiers(destinationCity)}`
                    : ''}
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5 flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-indigo-400" /> Departure Date
              </label>
              <Input
                type="date"
                required
                value={departureDate}
                onChange={(e) => setDepartureDate(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5 flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-indigo-400" /> Return Date
              </label>
              <Input
                type="date"
                required
                value={returnDate}
                onChange={(e) => setReturnDate(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5 flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-indigo-400" /> Number of Travelers
              </label>
              <Input
                type="number"
                min={1}
                max={20}
                required
                value={travelers}
                onChange={(e) => setTravelers(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5 flex items-center gap-1.5">
                <DollarSign className="h-3.5 w-3.5 text-emerald-400" /> Budget Preference (USD)
              </label>
              <Input
                type="number"
                min={50}
                required
                value={budgetUsd}
                onChange={(e) => setBudgetUsd(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-2">
              Transport Preferences
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {(['flight', 'train', 'bus', 'mixed'] as TransportMode[]).map((mode) => {
                const active = preferredModes.includes(mode);
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => toggleMode(mode)}
                    className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium capitalize transition cursor-pointer ${
                      active
                        ? 'border-indigo-500 bg-indigo-600/20 text-white'
                        : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <ModeIcon mode={mode} className="h-4 w-4" />
                    {mode}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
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
