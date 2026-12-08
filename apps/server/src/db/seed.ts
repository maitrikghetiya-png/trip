import { loadEnv } from '../config/env.js';
import { TripPivotRepository } from './repository.js';

loadEnv();

async function main() {
  const repo = new TripPivotRepository();
  await repo.init();
  await repo.seedPgIfEmpty();
  const status = repo.getStorageStatus();
  console.log('Seed completed. Storage status:', status);
  console.log('Trips count:', repo.listTrips().length);
  await repo.close();
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
