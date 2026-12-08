import type { Trip } from '../types/domain';

/**
 * Resolve the active trip from the full trip list using the user's selected id.
 *
 * This is the single source of truth for "which trip's itinerary is shown".
 * Trip Details, the Recovery Center and the SmartRoute search all read from
 * here, so segments from one trip can never leak into another when the user
 * switches trips.
 *
 * Fallback order when the selected id is missing/stale:
 *   1. the explicitly selected trip, if it still exists
 *   2. the first real (non-demo) user trip
 *   3. the first trip of any kind
 */
export function resolveActiveTrip(trips: Trip[], activeTripId: string): Trip | undefined {
  if (activeTripId) {
    const selected = trips.find((t) => t.id === activeTripId);
    if (selected) return selected;
  }
  return trips.find((t) => !t.isDemo) ?? trips[0];
}

/**
 * Segments for the currently selected trip only. Never returns another trip's
 * legs — an empty result is the honest empty state for a trip with no legs.
 */
export function segmentsForTrip(trips: Trip[], activeTripId: string): Trip['segments'] {
  return resolveActiveTrip(trips, activeTripId)?.segments ?? [];
}
