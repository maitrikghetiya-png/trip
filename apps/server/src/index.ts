import fs from 'node:fs';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import { createServices } from './mcp/container.js';
import { buildNitroStackRuntime } from './mcp/app.js';
import { McpClientService } from './services/McpClientService.js';
import { McpAgentService } from './services/McpAgentService.js';
import { GeminiAssistantService } from './services/GeminiAssistantService.js';
import { createApiRouter } from './api/router.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Environment loading order:
//   1. apps/server/.env (cwd) wins whenever it defines a non-empty value.
//   2. The monorepo root .env then fills ONLY the keys this package left empty or
//      unset, so one root config keeps all workspaces in sync without duplicating
//      secrets into this package. Without step 2 an empty `GEMINI_API_KEY=` here
//      would permanently shadow the working key in the root .env.
dotenv.config();
const rootEnvPath = path.resolve(__dirname, '../../../.env');
if (fs.existsSync(rootEnvPath)) {
  const rootEnv = dotenv.parse(fs.readFileSync(rootEnvPath));
  for (const [key, value] of Object.entries(rootEnv)) {
    const current = process.env[key];
    if (current === undefined || current === '') {
      process.env[key] = value;
    }
  }
}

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

  // Optional single-service static frontend serving
  if (process.env.SERVE_STATIC_WEB === 'true') {
    const webDist = path.resolve(__dirname, '../../web/dist');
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

  const port = Number(process.env.PORT ?? 4000);
  const host = process.env.HOST ?? '0.0.0.0';
  app.listen(port, host, () => {
    const storage = services.repo.getStorageStatus();
    console.log(
      JSON.stringify({
        level: 'info',
        timestamp: new Date().toISOString(),
        message: `TripPivot SmartRoute API listening on http://${host}:${port}`,
        storage: storage.backend,
        mcpToolsCount: mcp.listToolCatalog().length,
      })
    );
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
