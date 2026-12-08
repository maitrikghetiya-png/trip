import { loadEnv } from '../config/env.js';
import { TripPivotRepository } from './repository.js';

loadEnv();

async function main() {
  const repo = new TripPivotRepository();
  await repo.init();
  const status = repo.getStorageStatus();
  console.log('Migration status:', status);
  await repo.close();
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
