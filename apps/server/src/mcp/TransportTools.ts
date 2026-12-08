import 'reflect-metadata';
import { ToolDecorator as Tool, Widget, z } from '@nitrostack/core';
import type { ExecutionContext } from '@nitrostack/core';
import type { TransportService } from '../services/TransportService.js';
import { TransportModeSchema } from '../types/domain.js';

export class TransportTools {
  constructor(private readonly transportService: TransportService) {}

  @Tool({
    name: 'search_transport',
    title: 'Search Multi-Modal Transport',
    description: 'Search flights, trains, buses, and mixed transport options between two cities (Demo Data).',
    inputSchema: z.object({
      origin: z.string().min(2),
      destination: z.string().min(2),
      date: z.string().min(8),
      modes: z.array(TransportModeSchema).optional(),
      maxBudgetUsd: z.number().positive().optional(),
    }),
  })
  async searchTransport(
    input: {
      origin: string;
      destination: string;
      date: string;
      modes?: ('flight' | 'train' | 'bus' | 'mixed' | 'ferry')[];
      maxBudgetUsd?: number;
    },
    _ctx?: ExecutionContext
  ) {
    return this.transportService.searchTransport(input);
  }

  @Tool({
    name: 'compare_routes',
    title: 'Compare Multi-Modal Routes',
    description:
      'Compare flights, trains, buses, and mixed routes on duration, cost, transfers, CO2, and reliability. Renders the Route Comparison MCP Widget.',
    inputSchema: z.object({
      origin: z.string().min(2),
      destination: z.string().min(2),
      date: z.string().min(8),
      modes: z.array(TransportModeSchema).optional(),
      maxBudgetUsd: z.number().positive().optional(),
    }),
  })
  async compareRoutes(
    input: {
      origin: string;
      destination: string;
      date: string;
      modes?: ('flight' | 'train' | 'bus' | 'mixed' | 'ferry')[];
      maxBudgetUsd?: number;
    },
    _ctx?: ExecutionContext
  ) {
    return this.transportService.compareRoutes(input);
  }
}
