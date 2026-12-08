import 'reflect-metadata';
import { Inject, Injectable, ToolDecorator as Tool, Widget, z } from '@nitrostack/core';
import type { ExecutionContext } from '@nitrostack/core';
import {
  AddExpenseInputSchema,
  ExpenseCategorySchema,
  ExpenseSchema,
} from '@trippivot/shared';
import { BudgetService } from '../budget/BudgetService.js';

const BudgetReportOutputSchema = z.object({
  tripId: z.string(),
  budgetUsd: z.number(),
  plannedItineraryCostUsd: z.number(),
  spentUsd: z.number(),
  remainingUsd: z.number(),
  utilizationPercent: z.number(),
  overBudget: z.boolean(),
  byCategory: z.record(ExpenseCategorySchema, z.number()),
  expenses: z.array(ExpenseSchema),
});

const BudgetImpactOutputSchema = z.object({
  tripId: z.string(),
  currentSpentUsd: z.number(),
  netDeltaUsd: z.number(),
  projectedSpentUsd: z.number(),
  projectedRemainingUsd: z.number(),
  projectedUtilizationPercent: z.number(),
  wouldExceedBudget: z.boolean(),
});

@Injectable({ deps: [BudgetService] })
export class BudgetTools {
  constructor(@Inject(BudgetService) private readonly budgetService: BudgetService) {}

  @Tool({
    name: 'get_trip_budget',
    title: 'Get Trip Budget',
    description:
      'Retrieve total budget, planned itinerary cost, actual spent amount, remaining funds, and category breakdown for a trip.',
    inputSchema: z.object({ tripId: z.string().min(1) }),
  })
  async getTripBudget(input: { tripId: string }, ctx?: ExecutionContext) {
    ctx?.logger?.info('Tool get_trip_budget invoked', { tripId: input.tripId });
    try {
      const report = this.budgetService.getTripBudget(input.tripId);
      return BudgetReportOutputSchema.parse(report);
    } catch (err) {
      ctx?.logger?.error('get_trip_budget failed', {
        error: err instanceof Error ? err.message : String(err),
      });
      throw err;
    }
  }

  @Tool({
    name: 'add_trip_expense',
    title: 'Add Trip Expense',
    description: 'Record a new expense against a trip budget.',
    inputSchema: AddExpenseInputSchema,
  })
  async addTripExpense(input: z.infer<typeof AddExpenseInputSchema>, ctx?: ExecutionContext) {
    ctx?.logger?.info('Tool add_trip_expense invoked', input);
    try {
      const expense = this.budgetService.addTripExpense(input);
      return ExpenseSchema.parse(expense);
    } catch (err) {
      ctx?.logger?.error('add_trip_expense failed', {
        error: err instanceof Error ? err.message : String(err),
      });
      throw err;
    }
  }

  @Tool({
    name: 'calculate_budget_impact',
    title: 'Calculate Budget Impact',
    description:
      'Simulate how a proposed recovery cost and optional refund would impact the remaining trip budget.',
    inputSchema: z.object({
      tripId: z.string().min(1),
      additionalCostUsd: z.number().nonnegative(),
      refundUsd: z.number().nonnegative().optional(),
    }),
  })
  @Widget('budget-impact')
  async calculateBudgetImpact(
    input: { tripId: string; additionalCostUsd: number; refundUsd?: number },
    ctx?: ExecutionContext
  ) {
    ctx?.logger?.info('Tool calculate_budget_impact invoked', input);
    try {
      const impact = this.budgetService.calculateBudgetImpact(input);
      return BudgetImpactOutputSchema.parse(impact);
    } catch (err) {
      ctx?.logger?.error('calculate_budget_impact failed', {
        error: err instanceof Error ? err.message : String(err),
      });
      throw err;
    }
  }
}
