import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { clsx } from 'clsx';
import { ChevronDown, MapPin } from 'lucide-react';
import {
  findIndianLocation,
  searchIndianLocations,
  INDIAN_LOCATIONS,
  type IndianLocation,
} from '@trippivot/shared';

export interface CitySuggestion {
  name: string;
  state: string;
  country: string;
  iata?: string;
  railwayCode?: string;
  displayName: string;
  aliases?: string[];
}

/**
 * Indian city/town autocomplete suggestions, sourced from the shared,
 * authoritative location dataset in `@trippivot/shared`.
 *
 * That dataset is the single source of truth for every consumer (web autocomplete
 * AND the MCP server's provider adapters), and carries the canonical name, the
 * state/union territory, the country, alternate spellings (aliases) and the
 * VERIFIED IATA airport / Indian Railways station codes for each entry — an empty
 * array when no real code is known. A CitySuggestion surfaces the primary verified
 * code of each kind so downstream live providers receive real identifiers, never
 * fabricated ones.
 */
function toCitySuggestion(loc: IndianLocation): CitySuggestion {
  return {
    name: loc.name,
    state: loc.state,
    country: loc.country,
    iata: loc.airports[0],
    railwayCode: loc.railwayStations[0],
    displayName: `${loc.name}, ${loc.state}, ${loc.country}`,
    aliases: loc.aliases.length > 0 ? loc.aliases : undefined,
  };
}

export const INDIAN_CITIES: CitySuggestion[] = INDIAN_LOCATIONS.map(toCitySuggestion);

/**
 * Offline partial-name / alias / code search across the bundled Indian city
 * dataset. Ranks exact city names and codes above prefix matches above substring
 * matches. Delegates to the shared location search so the web app and the MCP
 * server resolve cities identically.
 */
export function searchIndianCities(query: string, limit = 8): CitySuggestion[] {
  return searchIndianLocations(query, limit).map(toCitySuggestion);
}

/** Resolve a canonical city name (or alias) to its dataset entry, if known. */
export function findCityByName(value: string): CitySuggestion | undefined {
  const loc = findIndianLocation(value);
  return loc ? toCitySuggestion(loc) : undefined;
}

export function formatCityIdentifiers(city: CitySuggestion): string {
  const parts: string[] = [];
  if (city.iata) parts.push(`IATA ${city.iata}`);
  if (city.railwayCode) parts.push(`Rail ${city.railwayCode}`);
  return parts.join(' · ');
}

export function CityAutocomplete({
  value,
  onChange,
  onSelect,
  onClear,
  placeholder,
  label,
  id,
  required,
  disabled,
  autoFocus,
  variant = 'light',
}: {
  value: string;
  onChange: (value: string) => void;
  onSelect?: (city: CitySuggestion) => void;
  onClear?: () => void;
  placeholder?: string;
  label?: string;
  id?: string;
  required?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
  /** Visual theme. Defaults to the app's light theme. */
  variant?: 'dark' | 'light';
}) {
  const light = variant === 'light';
  const reactId = useId();
  const inputId = id ?? `city-autocomplete-${reactId}`;
  const listboxId = `${inputId}-listbox`;
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);

  const results = useMemo(() => searchIndianCities(value), [value]);
  const showEmpty = open && value.trim().length > 0 && results.length === 0;

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, []);

  useEffect(() => {
    setHighlight(0);
  }, [value]);

  const commit = useCallback(
    (city: CitySuggestion) => {
      onChange(city.name);
      onSelect?.(city);
      setOpen(false);
      inputRef.current?.focus();
    },
    [onChange, onSelect]
  );

  const handleChange = (next: string) => {
    onChange(next);
    onClear?.();
    setOpen(true);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      if (!open) {
        setOpen(true);
        return;
      }
      event.preventDefault();
      setHighlight((prev) => Math.min(prev + 1, Math.max(results.length - 1, 0)));
    } else if (event.key === 'ArrowUp') {
      if (!open) return;
      event.preventDefault();
      setHighlight((prev) => Math.max(prev - 1, 0));
    } else if (event.key === 'Enter') {
      if (open && results[highlight]) {
        event.preventDefault();
        commit(results[highlight]);
      }
    } else if (event.key === 'Tab') {
      if (open && results[highlight]) {
        commit(results[highlight]);
      }
    } else if (event.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div ref={wrapRef} className="relative">
      {label && (
        <label
          htmlFor={inputId}
          className={clsx('block text-xs font-medium mb-1.5', light ? 'text-[#64748B]' : 'text-slate-300')}
        >
          {label}
        </label>
      )}
      <div className="relative">
        <MapPin
          className={clsx(
            'pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2',
            light ? 'text-[#94A3B8]' : 'text-slate-500'
          )}
        />
        <input
          ref={inputRef}
          id={inputId}
          role="combobox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-autocomplete="list"
          autoComplete="off"
          required={required}
          disabled={disabled}
          autoFocus={autoFocus}
          value={value}
          placeholder={placeholder ?? 'Search a city (e.g. Bengaluru)'}
          onChange={(e) => handleChange(e.target.value)}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          className={clsx(
            'w-full rounded-xl border pl-9 pr-9 py-2.5 text-sm transition focus:outline-none focus:ring-2 disabled:opacity-50',
            light
              ? 'border-[#E2E8F0] bg-white text-[#14213D] placeholder-[#94A3B8] focus:border-indigo-500 focus:ring-indigo-500/25'
              : 'rounded-lg border-slate-700 bg-slate-950 py-2 text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500'
          )}
        />
        <ChevronDown
          className={clsx(
            'pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2',
            light ? 'text-[#94A3B8]' : 'text-slate-500'
          )}
        />
      </div>

      {open && (results.length > 0 || showEmpty) && (
        <ul
          id={listboxId}
          role="listbox"
          className={clsx(
            'absolute z-50 mt-1.5 max-h-72 w-full overflow-auto rounded-xl border py-1',
            light
              ? 'border-[#E2E8F0] bg-white shadow-[0_12px_32px_-12px_rgba(20,33,61,0.22)]'
              : 'border-slate-700 bg-slate-900 shadow-xl shadow-black/50'
          )}
        >
          {results.map((city, idx) => (
            <li
              key={`${city.name}-${city.state}`}
              role="option"
              aria-selected={idx === highlight}
              onMouseDown={(event) => {
                event.preventDefault();
                commit(city);
              }}
              onMouseEnter={() => setHighlight(idx)}
              className={clsx(
                'flex cursor-pointer items-start justify-between gap-3 px-3 py-2 text-sm',
                light
                  ? idx === highlight
                    ? 'bg-indigo-50'
                    : 'hover:bg-slate-50'
                  : idx === highlight
                    ? 'bg-indigo-600/25'
                    : 'hover:bg-slate-800/70'
              )}
            >
              <div className="min-w-0">
                <div className={clsx('font-medium', light ? 'text-[#14213D]' : 'text-slate-100')}>
                  {city.name}
                </div>
                <div className={clsx('text-xs', light ? 'text-[#64748B]' : 'text-slate-400')}>
                  {city.state}, {city.country}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1 pt-0.5">
                {city.iata && (
                  <span
                    className={clsx(
                      'rounded px-1.5 py-0.5 text-[10px] font-medium border',
                      light
                        ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                        : 'border-indigo-500/40 bg-indigo-500/15 text-indigo-300'
                    )}
                  >
                    {city.iata}
                  </span>
                )}
                {city.railwayCode && (
                  <span
                    className={clsx(
                      'rounded px-1.5 py-0.5 text-[10px] font-medium border',
                      light
                        ? 'border-[#E2E8F0] bg-slate-100 text-[#475569]'
                        : 'border-slate-600 bg-slate-800 text-slate-300'
                    )}
                  >
                    {city.railwayCode}
                  </span>
                )}
              </div>
            </li>
          ))}
          {showEmpty && (
            <li className={clsx('px-3 py-2 text-xs', light ? 'text-[#64748B]' : 'text-slate-500')}>
              No matching Indian city found. Check the spelling or try a nearby larger city.
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
