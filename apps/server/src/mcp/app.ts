import 'reflect-metadata';
import {
  buildTools,
  createLogger,
  createResource,
  createServer,
  Module,
  McpApp,
  type NitroStackServer,
  type Tool,
} from '@nitrostack/core';
import { randomUUID } from 'node:crypto';
import type { AppServices } from './container.js';
import { TripTools } from './TripTools.js';
import { TransportTools } from './TransportTools.js';
import { RecoveryTools } from './RecoveryTools.js';
import { BudgetTools } from './BudgetTools.js';
import { CollaborationTools } from './CollaborationTools.js';

export interface RegisteredMcpTool {
  name: string;
  title?: string;
  description: string;
  widgetName?: string;
  tool: Tool;
}

export interface McpRuntime {
  server: NitroStackServer;
  tools: Map<string, RegisteredMcpTool>;
  listToolCatalog(): Array<{
    name: string;
    title?: string;
    description: string;
    widgetName?: string;
  }>;
  invokeTool(
    name: string,
    args: Record<string, unknown>
  ): Promise<{
    toolName: string;
    result: unknown;
    widget?: { type: 'route-comparison' | 'recovery-plan'; payload: unknown };
    durationMs: number;
  }>;
}

@Module({
  name: 'trippivot-smartroute-module',
  description: 'TripPivot SmartRoute multi-modal travel planning and recovery MCP module',
  controllers: [TripTools, TransportTools, RecoveryTools, BudgetTools, CollaborationTools],
})
export class TripPivotModule {}

@McpApp({
  module: TripPivotModule,
  server: {
    name: 'trippivot-smartroute-mcp',
    version: '1.0.0',
  },
  logging: { level: 'info' },
})
export class TripPivotMcpApp {}

export function buildNitroStackRuntime(services: AppServices): McpRuntime {
  const logger = createLogger({ level: 'info' });
  const server = createServer({
    name: 'trippivot-smartroute-mcp',
    version: '1.0.0',
    description: 'TripPivot SmartRoute NitroStack MCP Server — When one route fails, find another way.',
  });

  const controllers = [
    new TripTools(services.tripService),
    new TransportTools(services.transportService),
    new RecoveryTools(services.recoveryService),
    new BudgetTools(services.budgetService),
    new CollaborationTools(services.collaborationService, services.recoveryService),
  ];

  const tools = new Map<string, RegisteredMcpTool>();

  for (const controller of controllers) {
    const built = buildTools(controller as unknown as Record<string, unknown>);
    for (const t of built) {
      server.registerTool(t);

      let widgetName: string | undefined;
      if (t.name === 'compare_routes') widgetName = 'route-comparison';
      if (t.name === 'generate_recovery_plan') widgetName = 'recovery-plan';

      tools.set(t.name, {
        name: t.name,
        title: t.title,
        description: t.description,
        widgetName,
        tool: t,
      });
    }
  }

  // Register MCP Resources for interactive widgets
  server.resource(
    createResource({
      uri: 'ui://widget/route-comparison',
      name: 'Route Comparison Widget',
      description: 'Interactive multi-modal route comparison widget',
      mimeType: 'text/html',
      handler: async () => ({
        type: 'text' as const,
        data: '<div>TripPivot Route Comparison Widget — rendered natively in TripPivot SmartRoute UI.</div>',
      }),
    })
  );

  server.resource(
    createResource({
      uri: 'ui://widget/recovery-plan',
      name: 'SmartRoute Recovery Plan Widget',
      description: 'Interactive disruption impact analysis and approval-gated recovery plan widget',
      mimeType: 'text/html',
      handler: async () => ({
        type: 'text' as const,
        data: '<div>TripPivot SmartRoute Recovery Plan Widget — rendered natively in TripPivot SmartRoute UI.</div>',
      }),
    })
  );

  return {
    server,
    tools,
    listToolCatalog() {
      return Array.from(tools.values()).map((t) => ({
        name: t.name,
        title: t.title,
        description: t.description,
        widgetName: t.widgetName,
      }));
    },
    async invokeTool(name: string, args: Record<string, unknown>) {
      const registered = tools.get(name);
      if (!registered) {
        throw new Error(`Unknown MCP tool: ${name}`);
      }
      const start = Date.now();
      try {
        const result = await registered.tool.execute(args ?? {}, {
          requestId: randomUUID(),
          logger,
        });
        const durationMs = Date.now() - start;

        let widget: { type: 'route-comparison' | 'recovery-plan'; payload: unknown } | undefined;
        if (registered.widgetName === 'route-comparison' || registered.widgetName === 'recovery-plan') {
          widget = {
            type: registered.widgetName,
            payload: result,
          };
        }

        services.repo.recordMcpLog({
          id: `mcp-${randomUUID().slice(0, 8)}`,
          toolName: name,
          args,
          status: 'success',
          durationMs,
          timestamp: new Date().toISOString(),
          widgetType: widget?.type,
        });

        return {
          toolName: name,
          result,
          widget,
          durationMs,
        };
      } catch (err) {
        const durationMs = Date.now() - start;
        services.repo.recordMcpLog({
          id: `mcp-${randomUUID().slice(0, 8)}`,
          toolName: name,
          args,
          status: 'error',
          durationMs,
          timestamp: new Date().toISOString(),
        });
        throw err;
      }
    },
  };
}
