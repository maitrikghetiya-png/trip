import type { TransportAdapter, TransportSearchQuery } from './TransportAdapter.js';
import type { TransportMode, TransportOption } from '../../types/domain.js';

function normalizeCity(input: string): string {
  return input.trim().toLowerCase();
}

function hashPair(a: string, b: string): number {
  const s = `${a}->${b}`;
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (h * 31 + s.charCodeAt(i)) % 10000;
  }
  return h;
}

export class DemoTransportAdapter implements TransportAdapter {
  readonly name = 'Demo Schedule Provider (Simulated)';
  readonly isDemo = true;

  isAvailable(): boolean {
    return true;
  }

  async searchRoutes(query: TransportSearchQuery): Promise<TransportOption[]> {
    const origin = query.origin.trim() || 'Paris';
    const destination = query.destination.trim() || 'Amsterdam';
    const date = query.date || '2026-12-11';
    const oNorm = normalizeCity(origin);
    const dNorm = normalizeCity(destination);

    let options: TransportOption[] = [];

    if (
      (oNorm.includes('paris') && dNorm.includes('amsterdam')) ||
      (oNorm.includes('cdg') && dNorm.includes('ams'))
    ) {
      options = this.parisToAmsterdam(origin, destination, date);
    } else if (oNorm.includes('london') && dNorm.includes('paris')) {
      options = this.londonToParis(origin, destination, date);
    } else if (
      (oNorm.includes('san francisco') || oNorm.includes('sfo')) &&
      (dNorm.includes('los angeles') || dNorm.includes('lax'))
    ) {
      options = this.sfToLa(origin, destination, date);
    } else {
      options = this.genericCorridor(origin, destination, date);
    }

    if (query.modes && query.modes.length > 0) {
      options = options.filter((opt) => query.modes!.includes(opt.mode));
    }

    if (typeof query.maxBudgetUsd === 'number' && query.maxBudgetUsd > 0) {
      options = options.filter((opt) => opt.totalCostUsd <= query.maxBudgetUsd!);
    }

    return options;
  }

  private parisToAmsterdam(origin: string, destination: string, date: string): TransportOption[] {
    return [
      {
        id: 'opt-par-ams-eurostar',
        mode: 'train',
        title: 'Eurostar High-Speed Direct (Demo)',
        origin,
        destination,
        departureTime: `${date}T10:25:00Z`,
        arrivalTime: `${date}T13:45:00Z`,
        totalDurationMinutes: 200,
        totalCostUsd: 129,
        transfers: 0,
        co2Kg: 8.4,
        reliabilityScore: 95,
        isDemo: true,
        providerLabel: this.name,
        highlights: ['City-center to city-center', 'No airport security queue', 'Lowest CO2'],
        legs: [
          {
            mode: 'train',
            provider: 'Eurostar (Demo)',
            carrierCode: 'ES-9321',
            origin: 'Paris Gare du Nord',
            destination: 'Amsterdam Centraal',
            departureTime: `${date}T10:25:00Z`,
            arrivalTime: `${date}T13:45:00Z`,
            durationMinutes: 200,
          },
        ],
      },
      {
        id: 'opt-par-ams-flight-kl',
        mode: 'flight',
        title: 'KLM Regional Hop (Demo)',
        origin,
        destination,
        departureTime: `${date}T12:15:00Z`,
        arrivalTime: `${date}T13:35:00Z`,
        totalDurationMinutes: 80,
        totalCostUsd: 245,
        transfers: 0,
        co2Kg: 94.0,
        reliabilityScore: 84,
        isDemo: true,
        providerLabel: this.name,
        highlights: ['Fastest air time', 'Frequent departures'],
        legs: [
          {
            mode: 'flight',
            provider: 'KLM (Demo)',
            carrierCode: 'KL-1234',
            origin: 'Paris CDG',
            destination: 'Amsterdam AMS',
            departureTime: `${date}T12:15:00Z`,
            arrivalTime: `${date}T13:35:00Z`,
            durationMinutes: 80,
          },
        ],
      },
      {
        id: 'opt-par-ams-mixed',
        mode: 'mixed',
        title: 'TGV to Brussels + Intercity Rail (Demo)',
        origin,
        destination,
        departureTime: `${date}T09:50:00Z`,
        arrivalTime: `${date}T14:10:00Z`,
        totalDurationMinutes: 260,
        totalCostUsd: 96,
        transfers: 1,
        co2Kg: 11.2,
        reliabilityScore: 91,
        isDemo: true,
        providerLabel: this.name,
        highlights: ['SmartRoute backup', 'High seat availability', 'Easy 22-min Brussels transfer'],
        legs: [
          {
            mode: 'train',
            provider: 'SNCF TGV (Demo)',
            carrierCode: 'TGV-9812',
            origin: 'Paris CDG TGV',
            destination: 'Brussels Midi',
            departureTime: `${date}T09:50:00Z`,
            arrivalTime: `${date}T11:25:00Z`,
            durationMinutes: 95,
          },
          {
            mode: 'train',
            provider: 'NS International (Demo)',
            carrierCode: 'IC-9227',
            origin: 'Brussels Midi',
            destination: 'Amsterdam Centraal',
            departureTime: `${date}T11:47:00Z`,
            arrivalTime: `${date}T14:10:00Z`,
            durationMinutes: 143,
          },
        ],
      },
      {
        id: 'opt-par-ams-bus',
        mode: 'bus',
        title: 'FlixBus Express Coach (Demo)',
        origin,
        destination,
        departureTime: `${date}T08:00:00Z`,
        arrivalTime: `${date}T15:15:00Z`,
        totalDurationMinutes: 435,
        totalCostUsd: 42,
        transfers: 0,
        co2Kg: 18.5,
        reliabilityScore: 80,
        isDemo: true,
        providerLabel: this.name,
        highlights: ['Cheapest fare', 'Direct coach with Wi-Fi'],
        legs: [
          {
            mode: 'bus',
            provider: 'FlixBus (Demo)',
            carrierCode: 'FX-812',
            origin: 'Paris Bercy Seine',
            destination: 'Amsterdam Sloterdijk',
            departureTime: `${date}T08:00:00Z`,
            arrivalTime: `${date}T15:15:00Z`,
            durationMinutes: 435,
          },
        ],
      },
    ];
  }

  private londonToParis(origin: string, destination: string, date: string): TransportOption[] {
    return [
      {
        id: 'opt-lon-par-eurostar',
        mode: 'train',
        title: 'Eurostar Direct (Demo)',
        origin,
        destination,
        departureTime: `${date}T09:31:00Z`,
        arrivalTime: `${date}T12:47:00Z`,
        totalDurationMinutes: 136,
        totalCostUsd: 158,
        transfers: 0,
        co2Kg: 6.2,
        reliabilityScore: 96,
        isDemo: true,
        providerLabel: this.name,
        highlights: ['Fastest door-to-door', 'Lowest emissions'],
        legs: [
          {
            mode: 'train',
            provider: 'Eurostar (Demo)',
            carrierCode: 'ES-9018',
            origin: 'London St Pancras',
            destination: 'Paris Gare du Nord',
            departureTime: `${date}T09:31:00Z`,
            arrivalTime: `${date}T12:47:00Z`,
            durationMinutes: 136,
          },
        ],
      },
      {
        id: 'opt-lon-par-flight',
        mode: 'flight',
        title: 'British Airways LHR → CDG (Demo)',
        origin,
        destination,
        departureTime: `${date}T10:10:00Z`,
        arrivalTime: `${date}T12:30:00Z`,
        totalDurationMinutes: 80,
        totalCostUsd: 195,
        transfers: 0,
        co2Kg: 88.0,
        reliabilityScore: 83,
        isDemo: true,
        providerLabel: this.name,
        highlights: ['Short flight time', 'Terminal 5 departure'],
        legs: [
          {
            mode: 'flight',
            provider: 'British Airways (Demo)',
            carrierCode: 'BA-308',
            origin: 'London LHR',
            destination: 'Paris CDG',
            departureTime: `${date}T10:10:00Z`,
            arrivalTime: `${date}T12:30:00Z`,
            durationMinutes: 80,
          },
        ],
      },
      {
        id: 'opt-lon-par-bus',
        mode: 'bus',
        title: 'BlaBlaCar Bus via Channel Tunnel (Demo)',
        origin,
        destination,
        departureTime: `${date}T07:30:00Z`,
        arrivalTime: `${date}T16:15:00Z`,
        totalDurationMinutes: 465,
        totalCostUsd: 48,
        transfers: 0,
        co2Kg: 19.0,
        reliabilityScore: 79,
        isDemo: true,
        providerLabel: this.name,
        highlights: ['Budget-friendly', 'Includes luggage'],
        legs: [
          {
            mode: 'bus',
            provider: 'BlaBlaCar Bus (Demo)',
            carrierCode: 'BB-441',
            origin: 'London Victoria Coach',
            destination: 'Paris Bercy',
            departureTime: `${date}T07:30:00Z`,
            arrivalTime: `${date}T16:15:00Z`,
            durationMinutes: 465,
          },
        ],
      },
    ];
  }

  private sfToLa(origin: string, destination: string, date: string): TransportOption[] {
    return [
      {
        id: 'opt-sfo-lax-flight',
        mode: 'flight',
        title: 'Alaska Airlines SFO → LAX (Demo)',
        origin,
        destination,
        departureTime: `${date}T09:15:00Z`,
        arrivalTime: `${date}T10:45:00Z`,
        totalDurationMinutes: 90,
        totalCostUsd: 139,
        transfers: 0,
        co2Kg: 105.0,
        reliabilityScore: 86,
        isDemo: true,
        providerLabel: this.name,
        highlights: ['Fastest option', 'Hourly departures'],
        legs: [
          {
            mode: 'flight',
            provider: 'Alaska Airlines (Demo)',
            carrierCode: 'AS-3310',
            origin: 'San Francisco SFO',
            destination: 'Los Angeles LAX',
            departureTime: `${date}T09:15:00Z`,
            arrivalTime: `${date}T10:45:00Z`,
            durationMinutes: 90,
          },
        ],
      },
      {
        id: 'opt-sfo-lax-mixed',
        mode: 'mixed',
        title: 'Amtrak San Joaquins + Thruway Coach (Demo)',
        origin,
        destination,
        departureTime: `${date}T07:45:00Z`,
        arrivalTime: `${date}T15:30:00Z`,
        totalDurationMinutes: 465,
        totalCostUsd: 68,
        transfers: 1,
        co2Kg: 24.0,
        reliabilityScore: 92,
        isDemo: true,
        providerLabel: this.name,
        highlights: ['Guaranteed rail-to-bus transfer', 'No TSA lines'],
        legs: [
          {
            mode: 'train',
            provider: 'Amtrak (Demo)',
            carrierCode: 'SJ-712',
            origin: 'Emeryville / SF',
            destination: 'Bakersfield Station',
            departureTime: `${date}T07:45:00Z`,
            arrivalTime: `${date}T13:15:00Z`,
            durationMinutes: 330,
          },
          {
            mode: 'bus',
            provider: 'Amtrak Thruway (Demo)',
            carrierCode: 'TW-5712',
            origin: 'Bakersfield Station',
            destination: 'LA Union Station',
            departureTime: `${date}T13:30:00Z`,
            arrivalTime: `${date}T15:30:00Z`,
            durationMinutes: 120,
          },
        ],
      },
      {
        id: 'opt-sfo-lax-bus',
        mode: 'bus',
        title: 'FlixBus I-5 Express (Demo)',
        origin,
        destination,
        departureTime: `${date}T08:00:00Z`,
        arrivalTime: `${date}T15:20:00Z`,
        totalDurationMinutes: 440,
        totalCostUsd: 39,
        transfers: 0,
        co2Kg: 21.0,
        reliabilityScore: 81,
        isDemo: true,
        providerLabel: this.name,
        highlights: ['Lowest fare', 'Direct to Downtown LA'],
        legs: [
          {
            mode: 'bus',
            provider: 'FlixBus (Demo)',
            carrierCode: 'FX-2710',
            origin: 'SF Transbay',
            destination: 'LA Union Station',
            departureTime: `${date}T08:00:00Z`,
            arrivalTime: `${date}T15:20:00Z`,
            durationMinutes: 440,
          },
        ],
      },
    ];
  }

  private genericCorridor(origin: string, destination: string, date: string): TransportOption[] {
    const seed = hashPair(origin, destination);
    const flightCost = 140 + (seed % 120);
    const trainCost = 75 + (seed % 65);
    const busCost = 32 + (seed % 30);
    const mixedCost = 62 + (seed % 45);

    const options: TransportOption[] = [
      {
        id: `opt-flight-${seed}`,
        mode: 'flight',
        title: `${origin} → ${destination} Regional Flight (Demo)`,
        origin,
        destination,
        departureTime: `${date}T09:30:00Z`,
        arrivalTime: `${date}T11:15:00Z`,
        totalDurationMinutes: 105,
        totalCostUsd: flightCost,
        transfers: 0,
        co2Kg: 96,
        reliabilityScore: 84,
        isDemo: true,
        providerLabel: this.name,
        highlights: ['Fastest air transit', 'Demo schedule'],
        legs: [
          {
            mode: 'flight',
            provider: 'SkyLink Regional (Demo)',
            carrierCode: `SL-${100 + (seed % 800)}`,
            origin: `${origin} Airport`,
            destination: `${destination} Airport`,
            departureTime: `${date}T09:30:00Z`,
            arrivalTime: `${date}T11:15:00Z`,
            durationMinutes: 105,
          },
        ],
      },
      {
        id: `opt-train-${seed}`,
        mode: 'train',
        title: `${origin} → ${destination} Express Rail (Demo)`,
        origin,
        destination,
        departureTime: `${date}T08:45:00Z`,
        arrivalTime: `${date}T12:25:00Z`,
        totalDurationMinutes: 220,
        totalCostUsd: trainCost,
        transfers: 0,
        co2Kg: 12,
        reliabilityScore: 94,
        isDemo: true,
        providerLabel: this.name,
        highlights: ['High reliability', 'Lowest carbon footprint'],
        legs: [
          {
            mode: 'train',
            provider: 'InterCity Rail (Demo)',
            carrierCode: `IC-${200 + (seed % 700)}`,
            origin: `${origin} Central`,
            destination: `${destination} Central`,
            departureTime: `${date}T08:45:00Z`,
            arrivalTime: `${date}T12:25:00Z`,
            durationMinutes: 220,
          },
        ],
      },
      {
        id: `opt-mixed-${seed}`,
        mode: 'mixed',
        title: `${origin} → ${destination} Rail + Express Coach (Demo)`,
        origin,
        destination,
        departureTime: `${date}T08:15:00Z`,
        arrivalTime: `${date}T13:05:00Z`,
        totalDurationMinutes: 290,
        totalCostUsd: mixedCost,
        transfers: 1,
        co2Kg: 16,
        reliabilityScore: 90,
        isDemo: true,
        providerLabel: this.name,
        highlights: ['Multi-modal resilience', 'Balanced cost & speed'],
        legs: [
          {
            mode: 'train',
            provider: 'Regional Rail (Demo)',
            carrierCode: `RR-${300 + (seed % 500)}`,
            origin: `${origin} Central`,
            destination: 'Midway Hub',
            departureTime: `${date}T08:15:00Z`,
            arrivalTime: `${date}T10:45:00Z`,
            durationMinutes: 150,
          },
          {
            mode: 'bus',
            provider: 'MetroLink Coach (Demo)',
            carrierCode: `ML-${40 + (seed % 50)}`,
            origin: 'Midway Hub',
            destination: `${destination} Terminal`,
            departureTime: `${date}T11:05:00Z`,
            arrivalTime: `${date}T13:05:00Z`,
            durationMinutes: 120,
          },
        ],
      },
      {
        id: `opt-bus-${seed}`,
        mode: 'bus',
        title: `${origin} → ${destination} Direct Coach (Demo)`,
        origin,
        destination,
        departureTime: `${date}T07:30:00Z`,
        arrivalTime: `${date}T14:00:00Z`,
        totalDurationMinutes: 390,
        totalCostUsd: busCost,
        transfers: 0,
        co2Kg: 22,
        reliabilityScore: 81,
        isDemo: true,
        providerLabel: this.name,
        highlights: ['Lowest cost', 'No transfers'],
        legs: [
          {
            mode: 'bus',
            provider: 'ExpressCoach (Demo)',
            carrierCode: `EC-${500 + (seed % 400)}`,
            origin: `${origin} Coach Station`,
            destination: `${destination} Coach Station`,
            departureTime: `${date}T07:30:00Z`,
            arrivalTime: `${date}T14:00:00Z`,
            durationMinutes: 390,
          },
        ],
      },
    ];

    return options;
  }
}
