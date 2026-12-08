import { describe, it, expect } from 'vitest';
import { formatDuration } from '../components/widgets/ModeIcon';
import { dataStatusBadge } from '../pages/TripsPage';

describe('TripPivot Web Utilities', () => {
  it('formats durations cleanly', () => {
    expect(formatDuration(45)).toBe('45m');
    expect(formatDuration(136)).toBe('2h 16m');
    expect(formatDuration(200)).toBe('3h 20m');
  });

  it('dataStatusBadge returns LIVE for non-demo segments', () => {
    const live = dataStatusBadge({ isDemo: false, status: 'scheduled' });
    expect(live.label).toBe('LIVE');
    expect(live.tone).toBe('emerald');
  });

  it('dataStatusBadge returns DEMO DATA for demo segments', () => {
    const demo = dataStatusBadge({ isDemo: true, status: 'scheduled' });
    expect(demo.label).toBe('DEMO DATA');
    expect(demo.tone).toBe('amber');
  });
});
