import { TripPivotRepository } from '../db/repository.js';
import { DemoTransportAdapter } from '../services/adapters/DemoTransportAdapter.js';
import { TripService } from '../services/TripService.js';
import { TransportService } from '../services/TransportService.js';
import { RecoveryService } from '../services/RecoveryService.js';
import { BudgetService } from '../services/BudgetService.js';
import { CollaborationService } from '../services/CollaborationService.js';

export interface AppServices {
  repo: TripPivotRepository;
  tripService: TripService;
  transportService: TransportService;
  recoveryService: RecoveryService;
  budgetService: BudgetService;
  collaborationService: CollaborationService;
}

export function createServices(): AppServices {
  const repo = new TripPivotRepository();
  const demoAdapter = new DemoTransportAdapter();
  const tripService = new TripService(repo);
  const transportService = new TransportService([demoAdapter]);
  const recoveryService = new RecoveryService(repo, transportService);
  const budgetService = new BudgetService(repo);
  const collaborationService = new CollaborationService(repo);

  return {
    repo,
    tripService,
    transportService,
    recoveryService,
    budgetService,
    collaborationService,
  };
}
