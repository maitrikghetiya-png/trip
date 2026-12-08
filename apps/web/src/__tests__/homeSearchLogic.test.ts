import { describe, it, expect } from 'vitest';
import {
  findCityByName,
  searchIndianCities,
  INDIAN_CITIES,
} from '../components/ui/CityAutocomplete';

/**
 * These tests cover the pure city-resolution logic that BOTH the SmartRoute search
 * page and the new Home page search preview rely on to (a) offer Indian city
 * suggestions and (b) reject free text that is not a real city. The React
 * components themselves are exercised manually in the browser (no DOM test libs
 * are installed in this workspace).
 */

describe('Indian city autocomplete — suggestions', () => {
  it('suggests Indian cities for a partial name', () => {
    const results = searchIndianCities('Beng');
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].name).toBe('Bengaluru');
    expect(results.every((c) => c.country === 'India')).toBe(true);
  });

  it('is case-insensitive', () => {
    expect(searchIndianCities('GOA')[0].name).toBe('Goa');
    expect(searchIndianCities('mumbai')[0].name).toBe('Mumbai');
  });

  it('matches common aliases (Bangalore, Bombay, Cochin)', () => {
    expect(searchIndianCities('bangalore')[0].name).toBe('Bengaluru');
    expect(searchIndianCities('bombay')[0].name).toBe('Mumbai');
    expect(searchIndianCities('cochin')[0].name).toBe('Kochi');
    expect(searchIndianCities('vizag')[0].name).toBe('Visakhapatnam');
    expect(searchIndianCities('madras')[0].name).toBe('Chennai');
  });

  it('matches IATA and Indian Railways codes', () => {
    expect(searchIndianCities('BLR')[0].name).toBe('Bengaluru');
    expect(searchIndianCities('SBC')[0].name).toBe('Bengaluru');
    expect(searchIndianCities('BOM')[0].name).toBe('Mumbai');
  });

  it('handles ambiguous / partial matches without dropping the intended city', () => {
    // "mad" prefix matches both Madurai and (alias) Madras/Chennai — Chennai must still appear.
    const mad = searchIndianCities('mad').map((c) => c.name);
    expect(mad).toContain('Chennai');
    // A city whose canonical name and alias both exist resolves consistently.
    expect(searchIndianCities('aurangabad')[0].name).toBe('Aurangabad');
  });

  it('returns nothing for an empty query', () => {
    expect(searchIndianCities('')).toEqual([]);
    expect(searchIndianCities('   ')).toEqual([]);
  });

  it('respects the result limit', () => {
    expect(searchIndianCities('a', 3).length).toBeLessThanOrEqual(3);
  });

  it('bundles a non-trivial Indian city dataset', () => {
    expect(INDIAN_CITIES.length).toBeGreaterThan(50);
  });
});

describe('City resolution — free-text rejection (Home + SmartRoute search)', () => {
  it('resolves canonical names and aliases to a real city', () => {
    expect(findCityByName('Bengaluru')?.name).toBe('Bengaluru');
    expect(findCityByName('Bangalore')?.name).toBe('Bengaluru');
    expect(findCityByName('Bombay')?.name).toBe('Mumbai');
    expect(findCityByName('Cochin')?.name).toBe('Kochi');
  });

  it('exposes the IATA + railway identifiers live providers need', () => {
    const blr = findCityByName('Bengaluru');
    expect(blr?.iata).toBe('BLR');
    expect(blr?.railwayCode).toBe('SBC');

    const goa = findCityByName('Goa');
    expect(goa?.iata).toBe('GOI');
    expect(goa?.railwayCode).toBe('MAO');
  });

  it('REJECTS free text that is not a known city', () => {
    expect(findCityByName('Nowhereville')).toBeUndefined();
    expect(findCityByName('asdfgh')).toBeUndefined();
    expect(findCityByName('')).toBeUndefined();
  });

  it('resolves every route scenario used in the audit', () => {
    // The origin/destination pairs the audit tests must all resolve to real cities.
    const pairs: Array<[string, string]> = [
      ['Bengaluru', 'Goa'],
      ['Bengaluru', 'Surat'],
      ['Mumbai', 'Pune'],
      ['Delhi', 'Ahmedabad'],
      ['Chennai', 'Kochi'],
    ];
    for (const [from, to] of pairs) {
      expect(findCityByName(from), `origin ${from}`).toBeDefined();
      expect(findCityByName(to), `destination ${to}`).toBeDefined();
    }
  });
});

/**
 * Route coverage for ARBITRARY Indian city pairs. These are additional TEST
 * CASES (the original audit only sampled 5 routes) — they are NOT a supported
 * route allow-list. Production search has no hardcoded route list, so any valid
 * dataset city pair can be attempted from the Home page and SmartRoute.
 */
const ADDITIONAL_TEST_ROUTES: Array<[string, string]> = [
  ['Jaipur', 'Varanasi'],
  ['Indore', 'Nagpur'],
  ['Lucknow', 'Dehradun'],
  ['Guwahati', 'Shillong'],
  ['Bhubaneswar', 'Visakhapatnam'],
  ['Patna', 'Ranchi'],
  ['Amritsar', 'Shimla'],
  ['Mysuru', 'Tirupati'],
];

describe('Route coverage — arbitrary Indian city pairs (Home + SmartRoute)', () => {
  it('resolves every additional route pair to real Indian cities', () => {
    for (const [from, to] of ADDITIONAL_TEST_ROUTES) {
      const origin = findCityByName(from);
      const dest = findCityByName(to);
      expect(origin, `origin ${from}`).toBeDefined();
      expect(dest, `destination ${to}`).toBeDefined();
      expect(origin?.country).toBe('India');
      expect(dest?.country).toBe('India');
      expect(origin?.state).toBeTruthy();
      expect(dest?.state).toBeTruthy();
    }
  });

  it('exposes per-provider identifiers for the additional route cities (never fabricated)', () => {
    // Flights (IATA) + trains (station code) resolved for the same city.
    expect(findCityByName('Jaipur')?.iata).toBe('JAI');
    expect(findCityByName('Varanasi')?.iata).toBe('VNS');
    expect(findCityByName('Varanasi')?.railwayCode).toBe('BSB');
    expect(findCityByName('Amritsar')?.iata).toBe('ATQ');
    // Cities without a verified airport honestly expose no IATA code (flight search
    // is unavailable for them rather than being sent a made-up code).
    expect(findCityByName('Shimla')?.iata).toBeUndefined();
    expect(findCityByName('Shimla')?.railwayCode).toBe('SML');
    // Cities without a verified station honestly expose no railway code.
    expect(findCityByName('Shillong')?.iata).toBe('SHL');
    expect(findCityByName('Shillong')?.railwayCode).toBeUndefined();
  });

  it('suggests and resolves any additional route city — no fixed route list blocks it', () => {
    for (const [from, to] of ADDITIONAL_TEST_ROUTES) {
      const originName = findCityByName(from)?.name;
      const destName = findCityByName(to)?.name;
      expect(searchIndianCities(from).map((c) => c.name)).toContain(originName);
      expect(searchIndianCities(to).map((c) => c.name)).toContain(destName);
    }
  });
});
