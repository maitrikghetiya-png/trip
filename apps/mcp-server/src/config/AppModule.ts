import 'reflect-metadata';
import { McpApp, McpApplicationFactory, Module, type NitroStackServer } from '@nitrostack/core';
import { TripPivotRepository } from '../db/repository.js';
import {
  BusProviderAdapter,
  FlightFareProviderAdapter,
  FlightProviderAdapter,
  TrainProviderAdapter,
} from '../adapters/ProviderAdapters.js';
import { TripService } from '../services/TripService.js';
import { TransportService } from '../services/TransportService.js';
import { RecoveryEngine } from '../recovery/RecoveryEngine.js';
import { BudgetService } from '../budget/BudgetService.js';
import { TrainCatalogService } from '../catalog/TrainCatalogService.js';
import { TripTools } from '../tools/TripTools.js';
import { TransportTools } from '../tools/TransportTools.js';
import { RecoveryTools } from '../tools/RecoveryTools.js';
import { BudgetTools } from '../tools/BudgetTools.js';

@Module({
  name: 'trippivot-smartroute',
  description: 'TripPivot SmartRoute multi-modal planning, comparison, recovery, and budget module',
  providers: [
    TripPivotRepository,
    FlightProviderAdapter,
    FlightFareProviderAdapter,
    TrainProviderAdapter,
    BusProviderAdapter,
    TripService,
    TransportService,
    RecoveryEngine,
    BudgetService,
    TrainCatalogService,
  ],
  controllers: [TripTools, TransportTools, RecoveryTools, BudgetTools],
})
export class TripPivotModule {}

const transportType =
  process.env.MCP_TRANSPORT === 'http'
    ? ('http' as const)
    : process.env.MCP_TRANSPORT === 'dual'
      ? ('dual' as const)
      : ('stdio' as const);

@McpApp({
  module: TripPivotModule,
  server: {
    name: 'trippivot-smartroute-mcp',
    version: '1.0.0',
    protocolVersion: '2025-06-18',
  },
  logging: {
    level: 'info',
  },
  transport: {
    type: transportType,
    http: {
      port: Number(process.env.MCP_PORT ?? process.env.PORT ?? 4001),
      host: process.env.MCP_HOST ?? (process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1'),
    },
  },
})
export class AppModule {}

export async function createTripPivotMcpServer(): Promise<NitroStackServer> {
  return McpApplicationFactory.create(AppModule);
}
