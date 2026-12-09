import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import { loadEnv } from './config/env.js';
import { createServices } from './mcp/container.js';
import { buildNitroStackRuntime } from './mcp/app.js';
import { McpClientService } from './services/McpClientService.js';
import { McpAgentService } from './services/McpAgentService.js';
import { GeminiAssistantService } from './services/GeminiAssistantService.js';
import { createApiRouter } from './api/router.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Environment configuration is resolved from the monorepo root `.env` (single
// source of truth) plus an optional package-local `apps/server/.env` fallback.
// The real process environment always wins. See ./config/env.ts for precedence.
loadEnv();

// TEMPORARY, SAFE DIAGNOSTIC (removable). Logs ONLY whether each provider
// environment variable is present and non-empty — never the value. Compare
// this parent-process output with the mcp-server child log to see whether keys
// are missing in NitroCloud or merely not inherited by the stdio child.
function logProviderEnvPresence(label: string): void {
  const keys = [
    'FLIGHT_PROVIDER_ENABLED',
    'FLIGHT_FARE_PROVIDER_ENABLED',
    'TRAIN_PROVIDER_ENABLED',
    'BUS_PROVIDER_ENABLED',
    'AVIATIONSTACK_API_KEY',
    'SERPAPI_API_KEY',
    'RAIL_API_KEY',
    'BUS_MCP_URL',
  ] as const;
  const presence: Record<string, boolean> = {};
  for (const key of keys) {
    const value = process.env[key];
    presence[key] = typeof value === 'string' && value.trim().length > 0;
  }
  console.log(
    JSON.stringify({
      level: 'info',
      timestamp: new Date().toISOString(),
      message: '[diagnostic] provider env var presence (values never logged)',
      label,
      pid: process.pid,
      presence,
    })
  );
}
logProviderEnvPresence('api-server');

function parseCorsOrigins(): string[] | boolean {
  const raw = process.env.CORS_ORIGIN?.trim();
  if (!raw || raw === '*') return true;
  return raw.split(',').map((o) => o.trim()).filter(Boolean);
}

async function bootstrap() {
  const services = createServices();
  await services.repo.init();

  const mcp = buildNitroStackRuntime(services);
  const mcpClient = new McpClientService();
  const assistant = new McpAgentService(mcpClient);
  const geminiAssistant = new GeminiAssistantService(mcpClient, services.tripService);

  const app = express();
  app.use(
    cors({
      origin: parseCorsOrigins(),
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  // Top-level health check for load balancers / PaaS probes
  app.get('/healthz', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'trippivot-smartroute-api',
      uptimeSeconds: Math.round(process.uptime()),
      storage: services.repo.getStorageStatus(),
    });
  });

  // Optional API Bearer Token authentication guard when API_AUTH_TOKEN is set
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    if (req.path === '/health') return next();
    const expectedToken = process.env.API_AUTH_TOKEN?.trim();
    if (!expectedToken) return next();

    const authHeader = req.headers.authorization;
    const provided = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (provided !== expectedToken) {
      res.status(401).json({ error: 'Unauthorized: invalid or missing Bearer token.' });
      return;
    }
    next();
  });

  app.use('/api', createApiRouter(services, mcp, assistant, geminiAssistant));

  // Single-service static frontend serving (enabled whenever apps/web/dist exists unless disabled)
  const webDist = path.resolve(__dirname, '../../web/dist');
  if (process.env.SERVE_STATIC_WEB !== 'false' && fs.existsSync(webDist)) {
    app.use(express.static(webDist));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(webDist, 'index.html'));
    });
  }

  // Structured error logging middleware
  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    console.error(
      JSON.stringify({
        level: 'error',
        timestamp: new Date().toISOString(),
        method: req.method,
        path: req.path,
        error: err instanceof Error ? err.message : String(err),
      })
    );
    res.status(500).json({ error: 'Internal server error' });
  });

  const port = Number(process.env.PORT ?? 3000);
  const host = process.env.HOST ?? '0.0.0.0';
  app.listen(port, host, () => {
    const storage = services.repo.getStorageStatus();
    console.log(
      JSON.stringify({
        level: 'info',
        timestamp: new Date().toISOString(),
        message: `Yatra API listening on http://${host}:${port}`,
        storage: storage.backend,
        storageConnected: storage.connected,
        mcpToolsCount: mcp.listToolCatalog().length,
      })
    );
    if (storage.backend !== 'postgresql') {
      console.warn(
        JSON.stringify({
          level: 'warn',
          timestamp: new Date().toISOString(),
          message: 'Running WITHOUT PostgreSQL persistence',
          storage: storage.backend,
          reason: storage.note,
        })
      );
    }
  });
}

process.on('unhandledRejection', (reason) => {
  console.error(
    JSON.stringify({
      level: 'error',
      timestamp: new Date().toISOString(),
      type: 'unhandledRejection',
      error: reason instanceof Error ? reason.message : String(reason),
    })
  );
});

bootstrap().catch((err) => {
  console.error('Server bootstrap failed:', err);
  process.exit(1);
});
