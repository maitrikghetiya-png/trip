import type { TransportAdapter, TransportSearchQuery } from './adapters/TransportAdapter.js';
import type { RouteComparisonPayload, TransportOption } from '../types/domain.js';

export class TransportService {
  constructor(private readonly adapters: TransportAdapter[]) {}

  getActiveAdapter(): TransportAdapter {
    const available = this.adapters.find((a) => a.isAvailable());
    if (!available) {
      throw new Error('No transport provider adapter is available');
    }
    return available;
  }

  async searchTransport(query: TransportSearchQuery): Promise<{
    options: TransportOption[];
    isDemo: boolean;
    providerLabel: string;
  }> {
    const adapter = this.getActiveAdapter();
    const options = await adapter.searchRoutes(query);
    return {
      options,
      isDemo: adapter.isDemo,
      providerLabel: adapter.name,
    };
  }

  async compareRoutes(query: TransportSearchQuery): Promise<RouteComparisonPayload> {
    const { options, isDemo } = await this.searchTransport(query);
    if (options.length === 0) {
      return {
        widgetType: 'route-comparison',
        origin: query.origin,
        destination: query.destination,
        date: query.date,
        isDemo,
        demoNotice: 'DEMO DATA: Simulated schedules for hackathon demonstration. Not live inventory.',
        fastestOptionId: '',
        cheapestOptionId: '',
        lowestEmissionOptionId: '',
        recommendedOptionId: '',
        options: [],
      };
    }

    const fastest = [...options].sort((a, b) => a.totalDurationMinutes - b.totalDurationMinutes)[0];
    const cheapest = [...options].sort((a, b) => a.totalCostUsd - b.totalCostUsd)[0];
    const lowestEmission = [...options].sort((a, b) => a.co2Kg - b.co2Kg)[0];

    // Balanced score: reliability + lower cost + reasonable time
    const recommended = [...options].sort((a, b) => {
      const scoreA = a.reliabilityScore * 1.4 - a.totalCostUsd * 0.25 - a.totalDurationMinutes * 0.12;
      const scoreB = b.reliabilityScore * 1.4 - b.totalCostUsd * 0.25 - b.totalDurationMinutes * 0.12;
      return scoreB - scoreA;
    })[0];

    return {
      widgetType: 'route-comparison',
      origin: query.origin,
      destination: query.destination,
      date: query.date,
      isDemo,
      demoNotice: 'DEMO DATA: Simulated schedules & fares. Verify with carrier before real booking.',
      fastestOptionId: fastest.id,
      cheapestOptionId: cheapest.id,
      lowestEmissionOptionId: lowestEmission.id,
      recommendedOptionId: recommended.id,
      options,
    };
  }
}
