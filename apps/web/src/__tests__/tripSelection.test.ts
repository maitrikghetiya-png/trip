import { describe, it, expect } from 'vitest';
import { resolveActiveTrip, segmentsForTrip } from '../lib/tripSelection';
import type { Segment, Trip } from '../types/domain';

function segment(over: Partial<Segment> & { id: string; tripId: string }): Segment {
  return {
    orderIndex: 0,
    mode: 'flight',
    provider: 'Test Air',
    carrierCode: 'TA',
    origin: 'A',
    destination: 'B',
    departureTime: '2026-12-15T09:00:00Z',
    arrivalTime: '2026-12-15T11:00:00Z',
    durationMinutes: 120,
    costUsd: 100,
    status: 'scheduled',
    isDemo: false,
    ...over,
  };
}

function trip(over: Partial<Trip> & { id: string; title: string }): Trip {
  return {
    description: '',
    origin: 'Bengaluru',
    destination: 'Goa',
    startDate: '2026-12-15',
    endDate: '2026-12-16',
    budgetUsd: 1000,
    currency: 'USD',
    status: 'planned',
    isDemo: false,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    segments: [],
    ...over,
  };
}

// Bengaluru → Goa recovery trip: one recovered segment.
const goaTrip = trip({
  id: 'trip-f66b1024',
  title: 'Bengaluru to Goa Trip',
  destination: 'Goa',
  status: 'recovered',
  segments: [segment({ id: 'seg-goa-1', tripId: 'trip-f66b1024', status: 'recovered' })],
});

// Bengaluru → Surat trip: genuinely no segments.
const suratTrip = trip({
  id: 'trip-e5cd2af8',
  title: 'Bengaluru to Surat Trip',
  destination: 'Surat',
  status: 'planned',
  segments: [],
});

// A second Surat trip that has its own leg, to prove segments never mix.
const suratTripWithLeg = trip({
  id: 'trip-surat-2',
  title: 'Bengaluru to Surat Trip (with leg)',
  destination: 'Surat',
  segments: [segment({ id: 'seg-surat-1', tripId: 'trip-surat-2' })],
});

describe('trip selection resolves the correct trip and segments', () => {
  const trips = [goaTrip, suratTrip, suratTripWithLeg];

  it('resolves the explicitly selected trip', () => {
    expect(resolveActiveTrip(trips, 'trip-e5cd2af8')?.id).toBe('trip-e5cd2af8');
    expect(resolveActiveTrip(trips, 'trip-f66b1024')?.id).toBe('trip-f66b1024');
  });

  it('returns only the selected trip segments', () => {
    expect(segmentsForTrip(trips, 'trip-f66b1024').map((s) => s.id)).toEqual(['seg-goa-1']);
    expect(segmentsForTrip(trips, 'trip-e5cd2af8')).toEqual([]);
    expect(segmentsForTrip(trips, 'trip-surat-2').map((s) => s.id)).toEqual(['seg-surat-1']);
  });

  it('does NOT copy Goa recovery segments into the Surat trip', () => {
    const suratSegs = segmentsForTrip(trips, 'trip-e5cd2af8');
    expect(suratSegs).toHaveLength(0);
    expect(suratSegs.some((s) => s.id === 'seg-goa-1')).toBe(false);
  });

  it('keeps two trips isolated when switching back and forth', () => {
    // Start on Goa (1 segment), switch to Surat (0), switch back.
    const first = segmentsForTrip(trips, 'trip-f66b1024');
    const second = segmentsForTrip(trips, 'trip-e5cd2af8');
    const back = segmentsForTrip(trips, 'trip-f66b1024');

    expect(first.map((s) => s.id)).toEqual(['seg-goa-1']);
    expect(second).toEqual([]);
    expect(back.map((s) => s.id)).toEqual(['seg-goa-1']);

    // Every segment resolved belongs to the trip it was requested for.
    expect(first.every((s) => s.tripId === 'trip-f66b1024')).toBe(true);
    expect(second.every((s) => s.tripId === 'trip-e5cd2af8')).toBe(true);
  });

  it('does not leak one trip segments into another when both have legs', () => {
    const goaSegs = segmentsForTrip(trips, 'trip-f66b1024');
    const suratSegs = segmentsForTrip(trips, 'trip-surat-2');
    const goaIds = new Set(goaSegs.map((s) => s.id));
    expect(suratSegs.some((s) => goaIds.has(s.id))).toBe(false);
  });

  it('falls back to the first real trip when the selected id is stale', () => {
    expect(resolveActiveTrip(trips, 'trip-does-not-exist')?.id).toBe('trip-f66b1024');
    expect(resolveActiveTrip(trips, '')?.id).toBe('trip-f66b1024');
  });

  it('prefers a real trip over a demo trip when nothing is selected', () => {
    const demo = trip({ id: 'trip-demo', title: 'Demo', isDemo: true });
    const real = trip({ id: 'trip-real', title: 'Real' });
    expect(resolveActiveTrip([demo, real], '')?.id).toBe('trip-real');
  });

  it('handles an empty trip list', () => {
    expect(resolveActiveTrip([], 'anything')).toBeUndefined();
    expect(segmentsForTrip([], 'anything')).toEqual([]);
  });
});
