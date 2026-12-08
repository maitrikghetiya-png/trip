import type { TransportMode, TransportOption } from '../../types/domain.js';

export interface TransportSearchQuery {
  origin: string;
  destination: string;
  date: string;
  modes?: TransportMode[];
  maxBudgetUsd?: number;
}

export interface TransportAdapter {
  readonly name: string;
  readonly isDemo: boolean;
  isAvailable(): boolean;
  searchRoutes(query: TransportSearchQuery): Promise<TransportOption[]>;
}
