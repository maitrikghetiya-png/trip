import 'reflect-metadata';
import { Inject, Injectable } from '@nitrostack/core';
import { randomUUID } from 'node:crypto';
import type { AddExpenseInput, Expense, ExpenseCategory } from '@trippivot/shared';
import { TripPivotRepository } from '../db/repository.js';

export interface BudgetReport {
  tripId: string;
  budgetUsd: number;
  plannedItineraryCostUsd: number;
  spentUsd: number;
  remainingUsd: number;
  utilizationPercent: number;
  overBudget: boolean;
  byCategory: Record<ExpenseCategory, number>;
  expenses: Expense[];
}

@Injectable({ deps: [TripPivotRepository] })
export class BudgetService {
  constructor(@Inject(TripPivotRepository) private readonly repo: TripPivotRepository) {}

  getTripBudget(tripId: string): BudgetReport {
    const trip = this.repo.getTrip(tripId);
    if (!trip) {
      throw new Error(`Trip not found: ${tripId}`);
    }
    const expenses = this.repo.listExpenses(tripId);
    const byCategory: Record<ExpenseCategory, number> = {
      transport: 0,
      lodging: 0,
      food: 0,
      activities: 0,
      recovery_fee: 0,
      other: 0,
    };

    let spentUsd = 0;
    for (const exp of expenses) {
      spentUsd += exp.amountUsd;
      byCategory[exp.category] = (byCategory[exp.category] ?? 0) + exp.amountUsd;
    }

    const plannedItineraryCostUsd = trip.items.reduce((acc, i) => acc + i.costUsd, 0);
    const remainingUsd = Math.round((trip.budgetUsd - spentUsd) * 100) / 100;
    const utilizationPercent =
      trip.budgetUsd > 0 ? Math.round((spentUsd / trip.budgetUsd) * 100) : 0;

    return {
      tripId,
      budgetUsd: trip.budgetUsd,
      plannedItineraryCostUsd,
      spentUsd: Math.round(spentUsd * 100) / 100,
      remainingUsd,
      utilizationPercent,
      overBudget: spentUsd > trip.budgetUsd,
      byCategory,
      expenses,
    };
  }

  addTripExpense(input: AddExpenseInput): Expense {
    const trip = this.repo.getTrip(input.tripId);
    if (!trip) {
      throw new Error(`Trip not found: ${input.tripId}`);
    }
    const expense: Expense = {
      id: `exp-${randomUUID().slice(0, 8)}`,
      tripId: input.tripId,
      category: input.category,
      description: input.description,
      amountUsd: Math.round(input.amountUsd * 100) / 100,
      paidBy: input.paidBy,
      createdAt: new Date().toISOString(),
    };
    return this.repo.saveExpense(expense);
  }

  calculateBudgetImpact(input: {
    tripId: string;
    additionalCostUsd: number;
    refundUsd?: number;
  }) {
    const current = this.getTripBudget(input.tripId);
    const netDeltaUsd =
      Math.round((input.additionalCostUsd - (input.refundUsd ?? 0)) * 100) / 100;
    const projectedSpentUsd = Math.round((current.spentUsd + netDeltaUsd) * 100) / 100;
    const projectedRemainingUsd = Math.round((current.budgetUsd - projectedSpentUsd) * 100) / 100;
    const projectedUtilizationPercent =
      current.budgetUsd > 0 ? Math.round((projectedSpentUsd / current.budgetUsd) * 100) : 0;

    return {
      tripId: input.tripId,
      currentSpentUsd: current.spentUsd,
      netDeltaUsd,
      projectedSpentUsd,
      projectedRemainingUsd,
      projectedUtilizationPercent,
      wouldExceedBudget: projectedSpentUsd > current.budgetUsd,
    };
  }
}
