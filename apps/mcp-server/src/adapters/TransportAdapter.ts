import type { TransportMode, TransportOption } from '@trippivot/shared';

export interface TransportSearchRequest {
  origin: string;
  destination: string;
  date: string;
  returnDate?: string;
  passengers?: number;
  maxPriceUsd?: number;
}

export type ProviderStatus = 'LIVE' | 'DEMO_FIXTURE' | 'PROVIDER_NOT_CONFIGURED' | 'PROVIDER_UNAVAILABLE';

export interface TransportSearchResult {
  options: TransportOption[];
  source: string;
  isDemo: boolean;
  dataMode: 'live' | 'demo' | 'unavailable';
  status: ProviderStatus;
  demoNotice: string;
  fetchedAt: string;
  unavailableReason?: string;
  requestedOrigin?: string;
  requestedDestination?: string;
  normalizedOrigin?: string;
  normalizedDestination?: string;
}

export interface TransportProviderAdapter {
  readonly mode: Exclude<TransportMode, 'mixed'>;
  readonly providerName: string;
  readonly isDemo: boolean;
  isAvailable(): boolean;
  search(request: TransportSearchRequest): Promise<TransportSearchResult>;
}
