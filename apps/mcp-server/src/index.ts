import 'reflect-metadata';
import dotenv from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createTripPivotMcpServer } from './config/AppModule.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: resolve(__dirname, '../../../.env') });
dotenv.config();

async function main() {
  const server = await createTripPivotMcpServer();
  await server.start();
}

main().catch((err) => {
  console.error('Failed to start TripPivot NitroStack MCP server:', err);
  process.exit(1);
});
