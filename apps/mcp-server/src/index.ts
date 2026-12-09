import 'reflect-metadata';
import dotenv from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createTripPivotMcpServer } from './config/AppModule.js';
import { logProviderEnvPresence } from './adapters/ProviderConfig.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: resolve(__dirname, '../../../.env') });
dotenv.config();

// TEMPORARY diagnostic: logs presence (never values) of the provider env vars
// this process actually sees. Remove once PROVIDER_NOT_CONFIGURED is resolved.
logProviderEnvPresence(process.env, 'mcp-server');

async function main() {
  const server = await createTripPivotMcpServer();
  await server.start();
}

main().catch((err) => {
  console.error('Failed to start Yatra NitroStack MCP server:', err);
  process.exit(1);
});
