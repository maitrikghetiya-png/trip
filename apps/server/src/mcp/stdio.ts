import { loadEnv } from '../config/env.js';
import { createServices } from './container.js';
import { buildNitroStackRuntime } from './app.js';

loadEnv();

async function main() {
  const services = createServices();
  await services.repo.init();
  const runtime = buildNitroStackRuntime(services);
  await runtime.server.start();
}

main().catch((err) => {
  console.error('Failed to start NitroStack MCP stdio server:', err);
  process.exit(1);
});
