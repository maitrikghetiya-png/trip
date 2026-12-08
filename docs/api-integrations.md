# API Integrations & Transport Provider Configuration

## Architecture

All flight, train, and bus searches implement `TransportProviderAdapter` (`apps/mcp-server/src/adapters/TransportAdapter.ts`) and return the shared `TransportOption` type from `@trippivot/shared`.

Each `TransportSearchResult` includes:
- `source`: Provider name
- `fetchedAt`: ISO-8601 retrieval timestamp
- `isDemo`: Boolean distinguishing simulated data from live API data
- `dataMode`: `'live' | 'demo' | 'unavailable'`
- `unavailableReason`: Present when a provider is disabled or missing credentials without demo fallback

## Provider Configuration (Environment Variables)

All credentials live in server-side `.env` only and are **never** exposed to `apps/web`.

### Global Controls
- `PROVIDER_FALLBACK_TO_DEMO` (`true` | `false`, default `true`): When `true`, missing credentials fall back to clearly labeled `DEMO DATA`. When `false`, returns `dataMode: 'unavailable'` with `MISSING_CREDENTIALS`.
- `PROVIDER_TIMEOUT_MS` (default `5000`): Request timeout in milliseconds enforced via `AbortController`.
- `PROVIDER_RATE_LIMIT_PER_MIN` (default `30`): Per-provider sliding-window rate limit.

### 1. Flight Provider (`FlightProviderAdapter`)
- `FLIGHT_PROVIDER_ENABLED`: `true` | `false`
- `AMADEUS_API_URL`: Official JSON endpoint (default `https://test.api.amadeus.com/v2/shopping/flight-offers`)
- `AMADEUS_CLIENT_ID` & `AMADEUS_CLIENT_SECRET`: OAuth/API credentials

### 2. Train Provider (`TrainProviderAdapter`)
- `TRAIN_PROVIDER_ENABLED`: `true` | `false`
- `RAIL_API_URL` & `RAIL_API_KEY`: Official rail partner JSON API endpoint and key

### 3. Bus Provider (`BusProviderAdapter`)
- `BUS_PROVIDER_ENABLED`: `true` | `false`
- `BUS_API_URL` & `BUS_API_KEY`: Official coach partner JSON API endpoint and key

## Compliance & Safety
- Never scrapes websites that prohibit automated access.
- Never fabricates live ticket availability (`isDemo: false` is only set when a real API responds).
