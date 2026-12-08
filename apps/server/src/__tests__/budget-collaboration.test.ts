import { describe, it, expect, beforeEach } from 'vitest';
import { TripPivotRepository } from '../db/repository.js';
import { BudgetService } from '../services/BudgetService.js';
import { CollaborationService } from '../services/CollaborationService.js';

describe('TripPivot Budget & Group Trip Features', () => {
  let repo: TripPivotRepository;
  let budget: BudgetService;
  let collab: CollaborationService;

  beforeEach(() => {
    repo = new TripPivotRepository();
    budget = new BudgetService(repo);
    collab = new CollaborationService(repo);
  });

  it('sets total trip budget, adds/edits expenses, and filters by category and date', async () => {
    await budget.setTripBudget('trip-euro-summit', 3000);
    const added = await budget.addExpense({
      tripId: 'trip-euro-summit',
      category: 'activities',
      description: 'Museum pass (DEMO)',
      amountUsd: 40,
      paidBy: 'Maya Chen',
      createdAt: '2026-12-10T12:00:00.000Z',
    });

    await budget.updateExpense({
      tripId: 'trip-euro-summit',
      expenseId: added.id,
      amountUsd: 55,
      description: 'Museum + Audio Tour (DEMO)',
    });

    const all = budget.getBudgetSummary('trip-euro-summit');
    expect(all.budgetUsd).toBe(3000);
    expect(all.byCategory.activities).toBe(55);
    expect(all.remainingUsd).toBe(3000 - all.spentUsd);

    const filteredByCat = budget.getBudgetSummary('trip-euro-summit', {
      category: 'activities',
    });
    expect(filteredByCat.expenses.length).toBe(1);
    expect(filteredByCat.expenses[0].amountUsd).toBe(55);

    const filteredByDate = budget.getBudgetSummary('trip-euro-summit', {
      startDate: '2026-12-10',
      endDate: '2026-12-10',
    });
    expect(filteredByDate.expenses.length).toBe(1);
    expect(filteredByDate.expenses[0].id).toBe(added.id);
  });

  it('tracks disruption extra cost and original vs revised transport costs', async () => {
    await budget.addExpense({
      tripId: 'trip-euro-summit',
      category: 'recovery_fee',
      description: 'Seat change fee (DEMO)',
      amountUsd: 30,
      paidBy: 'Maya Chen',
    });

    const summary = budget.getBudgetSummary('trip-euro-summit');
    expect(summary.originalTransportUsd).toBe(summary.plannedTransportUsd);
    expect(summary.disruptionExtraCostUsd).toBe(30);
  });

  it('adds members with preferences, prevents duplicate votes per voter, and enforces owner approval', async () => {
    const member = await collab.addCollaborator({
      tripId: 'trip-euro-summit',
      name: 'Noah Kim',
      email: 'noah@trippivot.demo',
      role: 'traveler',
      preferences: 'Window seat · Rail preferred',
    });
    expect(member.preferences).toContain('Rail preferred');

    // Cast vote for Noah Kim
    const afterFirstVote = collab.castGroupVote({
      tripId: 'trip-euro-summit',
      optionId: 'grp-opt-eurostar',
      voterName: 'Noah Kim',
    });
    const eurostar = afterFirstVote.find((o) => o.id === 'grp-opt-eurostar')!;
    expect(eurostar.votes).toBe(3);

    // Duplicate vote by same voter should not inflate total
    const afterDupVote = collab.castGroupVote({
      tripId: 'trip-euro-summit',
      optionId: 'grp-opt-eurostar',
      voterName: 'Noah Kim',
    });
    expect(afterDupVote.find((o) => o.id === 'grp-opt-eurostar')!.votes).toBe(3);

    // Non-owner cannot approve final group plan
    expect(() =>
      collab.approveFinalGroupPlan({
        tripId: 'trip-euro-summit',
        optionId: 'grp-opt-eurostar',
        approverName: 'Noah Kim',
      })
    ).toThrow(/OWNER_REQUIRED/);

    // Organizer / Owner can approve final group plan
    const approval = collab.approveFinalGroupPlan({
      tripId: 'trip-euro-summit',
      optionId: 'grp-opt-eurostar',
      approverName: 'Maya Chen',
    });
    expect(approval.approvedBy).toBe('Maya Chen');
    expect(approval.optionId).toBe('grp-opt-eurostar');
  });
});
