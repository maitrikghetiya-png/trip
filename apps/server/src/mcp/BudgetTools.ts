import 'reflect-metadata';
import { ToolDecorator as Tool, z } from '@nitrostack/core';
import type { ExecutionContext } from '@nitrostack/core';
import type { BudgetService } from '../services/BudgetService.js';
import { ExpenseCategorySchema } from '../types/domain.js';

export class BudgetTools {
  constructor(private readonly budgetService: BudgetService) {}

  @Tool({
    name: 'get_budget_summary',
    title: 'Get Trip Budget Summary',
    description: 'Calculate total budget, spent amount, remaining funds, and category breakdown for a trip.',
    inputSchema: z.object({
      tripId: z.string().min(1),
    }),
  })
  async getBudgetSummary(input: { tripId: string }, _ctx?: ExecutionContext) {
    return this.budgetService.getBudgetSummary(input.tripId);
  }

  @Tool({
    name: 'add_expense',
    title: 'Add Trip Expense',
    description: 'Record a new expense against a trip budget.',
    inputSchema: z.object({
      tripId: z.string().min(1),
      category: ExpenseCategorySchema,
      description: z.string().min(2),
      amountUsd: z.number().positive(),
      paidBy: z.string().min(1),
    }),
  })
  async addExpense(
    input: {
      tripId: string;
      category: 'transport' | 'lodging' | 'food' | 'activities' | 'recovery_fee' | 'other';
      description: string;
      amountUsd: number;
      paidBy: string;
    },
    _ctx?: ExecutionContext
  ) {
    return this.budgetService.addExpense(input);
  }
}
