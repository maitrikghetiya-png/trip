import 'dotenv/config';
import { TripPivotRepository } from './repository.js';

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
