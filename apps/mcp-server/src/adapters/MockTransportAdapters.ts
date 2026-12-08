import 'reflect-metadata';
import { Injectable } from '@nitrostack/core';
import type {
  TransportProviderAdapter,
  TransportSearchRequest,
  TransportSearchResult,
} from './TransportAdapter.js';
import type { TransportOption } from '@trippivot/shared';

function hashRoute(origin: string, destination: string): number {
  const key = `${origin.trim().toLowerCase()}->${destination.trim().toLowerCase()}`;
  let h = 0;
  for (let i = 0; i < key.length; i++) {
    h = (h * 31 + key.charCodeAt(i)) % 10000;
  }
  return h;
}

const DEMO_NOTICE =
  'DEMO DATA: Simulated mock transport schedules & fares. Not real carrier inventory or booking confirmations.';

@Injectable()
export class MockFlightAdapter implements TransportProviderAdapter {
  readonly mode = 'flight' as const;
  readonly providerName = 'Mock Flight Provider (DEMO DATA)';
  readonly isDemo = true;

  isAvailable(): boolean {
    return true;
  }

  async search(req: TransportSearchRequest): Promise<TransportSearchResult> {
    const seed = hashRoute(req.origin, req.destination);
    const basePrice = 165 + (seed % 110);
    const raw: TransportOption[] = [
      {
        id: `demo-flt-1-${seed}`,
        mode: 'flight',
        title: `${req.origin} -> ${req.destination} Morning Nonstop (DEMO DATA)`,
        origin: req.origin,
        destination: req.destination,
        departureTime: `${req.date}T09:15:00Z`,
        arrivalTime: `${req.date}T10:45:00Z`,
        totalDurationMinutes: 90,
        totalCostUsd: basePrice,
        transfers: 0,
        co2Kg: 92,
        reliabilityScore: 84,
        isDemo: true,
        providerLabel: this.providerName,
        highlights: ['DEMO DATA', 'Nonstop flight', 'Fastest air option'],
        legs: [
          {
            mode: 'flight' as const,
            provider: 'SkyDemo Air (DEMO DATA)',
            carrierCode: `SD-${100 + (seed % 800)}`,
            origin: `${req.origin} Airport`,
            destination: `${req.destination} Airport`,
            departureTime: `${req.date}T09:15:00Z`,
            arrivalTime: `${req.date}T10:45:00Z`,
            durationMinutes: 90,
          },
        ],
      },
      {
        id: `demo-flt-2-${seed}`,
        mode: 'flight',
        title: `${req.origin} -> ${req.destination} Afternoon 1-Stop (DEMO DATA)`,
        origin: req.origin,
        destination: req.destination,
        departureTime: `${req.date}T13:30:00Z`,
        arrivalTime: `${req.date}T16:40:00Z`,
        totalDurationMinutes: 190,
        totalCostUsd: Math.max(95, basePrice - 45),
        transfers: 1,
        co2Kg: 118,
        reliabilityScore: 79,
        isDemo: true,
        providerLabel: this.providerName,
        highlights: ['DEMO DATA', '1 connection', 'Lower airfare'],
        legs: [
          {
            mode: 'flight' as const,
            provider: 'SkyDemo Air (DEMO DATA)',
            carrierCode: `SD-${200 + (seed % 700)}`,
            origin: `${req.origin} Airport`,
            destination: 'Regional Hub',
            departureTime: `${req.date}T13:30:00Z`,
            arrivalTime: `${req.date}T14:50:00Z`,
            durationMinutes: 80,
          },
          {
            mode: 'flight' as const,
            provider: 'SkyDemo Air (DEMO DATA)',
            carrierCode: `SD-${300 + (seed % 600)}`,
            origin: 'Regional Hub',
            destination: `${req.destination} Airport`,
            departureTime: `${req.date}T15:30:00Z`,
            arrivalTime: `${req.date}T16:40:00Z`,
            durationMinutes: 70,
          },
        ],
      },
    ];
    const options = raw.filter((o) => (req.maxPriceUsd ? o.totalCostUsd <= req.maxPriceUsd : true));

    return {
      options,
      source: this.providerName,
      isDemo: true,
      dataMode: 'demo' as const,
      status: 'DEMO_FIXTURE' as const,
      demoNotice: DEMO_NOTICE,
      fetchedAt: new Date().toISOString(),
    };
  }
}

@Injectable()
export class MockTrainAdapter implements TransportProviderAdapter {
  readonly mode = 'train' as const;
  readonly providerName = 'Mock Rail Provider (DEMO DATA)';
  readonly isDemo = true;

  isAvailable(): boolean {
    return true;
  }

  async search(req: TransportSearchRequest): Promise<TransportSearchResult> {
    const seed = hashRoute(req.origin, req.destination);
    const basePrice = 85 + (seed % 60);
    const raw: TransportOption[] = [
      {
        id: `demo-trn-1-${seed}`,
        mode: 'train',
        title: `${req.origin} -> ${req.destination} High-Speed Direct Rail (DEMO DATA)`,
        origin: req.origin,
        destination: req.destination,
        departureTime: `${req.date}T10:25:00Z`,
        arrivalTime: `${req.date}T13:45:00Z`,
        totalDurationMinutes: 200,
        totalCostUsd: basePrice,
        transfers: 0,
        co2Kg: 9,
        reliabilityScore: 95,
        isDemo: true,
        providerLabel: this.providerName,
        highlights: ['DEMO DATA', 'City-center to city-center', 'Lowest CO2'],
        legs: [
          {
            mode: 'train' as const,
            provider: 'EuroDemo Rail (DEMO DATA)',
            carrierCode: `ER-${900 + (seed % 99)}`,
            origin: `${req.origin} Central`,
            destination: `${req.destination} Central`,
            departureTime: `${req.date}T10:25:00Z`,
            arrivalTime: `${req.date}T13:45:00Z`,
            durationMinutes: 200,
          },
        ],
      },
      {
        id: `demo-trn-2-${seed}`,
        mode: 'train',
        title: `${req.origin} -> ${req.destination} Intercity 1-Transfer Rail (DEMO DATA)`,
        origin: req.origin,
        destination: req.destination,
        departureTime: `${req.date}T11:45:00Z`,
        arrivalTime: `${req.date}T16:05:00Z`,
        totalDurationMinutes: 260,
        totalCostUsd: Math.max(55, basePrice - 25),
        transfers: 1,
        co2Kg: 11,
        reliabilityScore: 91,
        isDemo: true,
        providerLabel: this.providerName,
        highlights: ['DEMO DATA', 'Backup rail corridor', 'High reliability'],
        legs: [
          {
            mode: 'train' as const,
            provider: 'EuroDemo Rail (DEMO DATA)',
            carrierCode: `ER-${400 + (seed % 99)}`,
            origin: `${req.origin} Central`,
            destination: 'Midway Junction',
            departureTime: `${req.date}T11:45:00Z`,
            arrivalTime: `${req.date}T13:35:00Z`,
            durationMinutes: 110,
          },
          {
            mode: 'train' as const,
            provider: 'EuroDemo Rail (DEMO DATA)',
            carrierCode: `ER-${500 + (seed % 99)}`,
            origin: 'Midway Junction',
            destination: `${req.destination} Central`,
            departureTime: `${req.date}T14:00:00Z`,
            arrivalTime: `${req.date}T16:05:00Z`,
            durationMinutes: 125,
          },
        ],
      },
    ];
    const options = raw.filter((o) => (req.maxPriceUsd ? o.totalCostUsd <= req.maxPriceUsd : true));

    return {
      options,
      source: this.providerName,
      isDemo: true,
      dataMode: 'demo' as const,
      status: 'DEMO_FIXTURE' as const,
      demoNotice: DEMO_NOTICE,
      fetchedAt: new Date().toISOString(),
    };
  }
}

@Injectable()
export class MockBusAdapter implements TransportProviderAdapter {
  readonly mode = 'bus' as const;
  readonly providerName = 'Mock Express Coach Provider (DEMO DATA)';
  readonly isDemo = true;

  isAvailable(): boolean {
    return true;
  }

  async search(req: TransportSearchRequest): Promise<TransportSearchResult> {
    const seed = hashRoute(req.origin, req.destination);
    const basePrice = 34 + (seed % 28);
    const raw: TransportOption[] = [
      {
        id: `demo-bus-1-${seed}`,
        mode: 'bus',
        title: `${req.origin} -> ${req.destination} Express Coach (DEMO DATA)`,
        origin: req.origin,
        destination: req.destination,
        departureTime: `${req.date}T08:00:00Z`,
        arrivalTime: `${req.date}T15:10:00Z`,
        totalDurationMinutes: 430,
        totalCostUsd: basePrice,
        transfers: 0,
        co2Kg: 19,
        reliabilityScore: 81,
        isDemo: true,
        providerLabel: this.providerName,
        highlights: ['DEMO DATA', 'Cheapest fare', 'Direct terminal-to-terminal'],
        legs: [
          {
            mode: 'bus' as const,
            provider: 'CoachDemo Express (DEMO DATA)',
            carrierCode: `CD-${700 + (seed % 99)}`,
            origin: `${req.origin} Coach Terminal`,
            destination: `${req.destination} Coach Terminal`,
            departureTime: `${req.date}T08:00:00Z`,
            arrivalTime: `${req.date}T15:10:00Z`,
            durationMinutes: 430,
          },
        ],
      },
    ];
    const options = raw.filter((o) => (req.maxPriceUsd ? o.totalCostUsd <= req.maxPriceUsd : true));

    return {
      options,
      source: this.providerName,
      isDemo: true,
      dataMode: 'demo' as const,
      status: 'DEMO_FIXTURE' as const,
      demoNotice: DEMO_NOTICE,
      fetchedAt: new Date().toISOString(),
    };
  }
}
