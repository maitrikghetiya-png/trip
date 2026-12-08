import { randomUUID } from 'node:crypto';
import type { TripPivotRepository } from '../db/repository.js';
import type { BudgetSummary, Expense, ExpenseCategory } from '../types/domain.js';

export interface AddExpenseInput {
  tripId: string;
  category: ExpenseCategory;
  description: string;
  amountUsd: number;
  paidBy: string;
  createdAt?: string;
}

export interface UpdateExpenseInput {
  tripId: string;
  expenseId: string;
  category?: ExpenseCategory;
  description?: string;
  amountUsd?: number;
  paidBy?: string;
}

export interface ExpenseFilter {
  category?: ExpenseCategory;
  startDate?: string;
  endDate?: string;
}

export class BudgetService {
  constructor(private readonly repo: TripPivotRepository) {}

  async setTripBudget(tripId: string, budgetUsd: number) {
    const trip = this.repo.getTrip(tripId);
    if (!trip) {
      throw new Error(`Trip not found: ${tripId}`);
    }
    trip.budgetUsd = Math.round(budgetUsd * 100) / 100;
    return this.repo.saveTrip(trip);
  }

  getBudgetSummary(tripId: string, filter?: ExpenseFilter): BudgetSummary {
    const trip = this.repo.getTrip(tripId);
    if (!trip) {
      throw new Error(`Trip not found: ${tripId}`);
    }

    const allExpenses = this.repo.listExpenses(tripId);
    const filteredExpenses = allExpenses.filter((exp) => {
      if (filter?.category && exp.category !== filter.category) return false;
      const dateStr = exp.createdAt.slice(0, 10);
      if (filter?.startDate && dateStr < filter.startDate) return false;
      if (filter?.endDate && dateStr > filter.endDate) return false;
      return true;
    });

    const byCategory: Record<ExpenseCategory, number> = {
      transport: 0,
      lodging: 0,
      food: 0,
      activities: 0,
      recovery_fee: 0,
      other: 0,
    };

    let spentUsd = 0;
    for (const exp of allExpenses) {
      spentUsd += exp.amountUsd;
      byCategory[exp.category] = (byCategory[exp.category] ?? 0) + exp.amountUsd;
    }

    const plannedTransportUsd = trip.segments.reduce((acc, s) => acc + s.costUsd, 0);

    // Calculate original vs revised transport cost and disruption extra cost
    const plans = this.repo.listRecoveryPlans(tripId);
    const approvedPlan = plans.find((p) => p.status === 'approved');
    const latestPlan = approvedPlan ?? plans[0];

    let originalTransportUsd = plannedTransportUsd;
    let revisedTransportUsd = plannedTransportUsd;
    let disruptionExtraCostUsd = byCategory.recovery_fee;

    if (latestPlan) {
      const selectedOpt =
        latestPlan.options.find((o) => o.id === latestPlan.selectedOptionId) ??
        latestPlan.options.find((o) => o.recommended) ??
        latestPlan.options[0];

      if (selectedOpt) {
        if (approvedPlan) {
          // Trip segments already reflect revised cost; derive original from costDeltaUsd
          revisedTransportUsd = plannedTransportUsd;
          originalTransportUsd = Math.max(0, Math.round((plannedTransportUsd - selectedOpt.costDeltaUsd) * 100) / 100);
        } else {
          originalTransportUsd = plannedTransportUsd;
          revisedTransportUsd = Math.max(0, Math.round((plannedTransportUsd + selectedOpt.costDeltaUsd) * 100) / 100);
        }
        disruptionExtraCostUsd = Math.round(
          (revisedTransportUsd - originalTransportUsd + byCategory.recovery_fee) * 100
        ) / 100;
      }
    }

    const remainingUsd = Math.round((trip.budgetUsd - spentUsd) * 100) / 100;
    const utilizationPercent =
      trip.budgetUsd > 0 ? Math.round((spentUsd / trip.budgetUsd) * 100) : 0;

    return {
      tripId,
      budgetUsd: trip.budgetUsd,
      plannedTransportUsd,
      originalTransportUsd,
      revisedTransportUsd,
      disruptionExtraCostUsd,
      spentUsd: Math.round(spentUsd * 100) / 100,
      remainingUsd,
      utilizationPercent,
      overBudget: spentUsd > trip.budgetUsd,
      byCategory,
      expenses: filteredExpenses,
    };
  }

  async addExpense(input: AddExpenseInput): Promise<Expense> {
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
      createdAt: input.createdAt ?? new Date().toISOString(),
    };
    return this.repo.saveExpense(expense);
  }

  async updateExpense(input: UpdateExpenseInput): Promise<Expense> {
    const existing = this.repo.getExpense(input.expenseId);
    if (!existing || existing.tripId !== input.tripId) {
      throw new Error(`Expense not found: ${input.expenseId}`);
    }
    const updated: Expense = {
      ...existing,
      category: input.category ?? existing.category,
      description: input.description ?? existing.description,
      amountUsd:
        input.amountUsd !== undefined ? Math.round(input.amountUsd * 100) / 100 : existing.amountUsd,
      paidBy: input.paidBy ?? existing.paidBy,
    };
    return this.repo.updateExpense(updated);
  }
}
