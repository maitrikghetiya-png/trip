import { useEffect, useState } from 'react';
import {
  Calculator,
  DollarSign,
  Edit3,
  Filter,
  PiggyBank,
  Plus,
  Receipt,
  Wallet,
} from 'lucide-react';
import { api } from '../lib/api';
import type { BudgetSummary, Expense, ExpenseCategory, Trip } from '../types/domain';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  ProgressBar,
  Select,
  Skeleton,
} from '../components/ui/primitives';

export function BudgetPage({ activeTrip }: { activeTrip?: Trip }) {
  const [summary, setSummary] = useState<BudgetSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Set Total Budget
  const [budgetInput, setBudgetInput] = useState('');
  const [savingBudget, setSavingBudget] = useState(false);

  // Filters
  const [filterCategory, setFilterCategory] = useState<ExpenseCategory | ''>('');
  const [filterStart, setFilterStart] = useState('');
  const [filterEnd, setFilterEnd] = useState('');

  // Add Expense
  const [category, setCategory] = useState<ExpenseCategory>('transport');
  const [description, setDescription] = useState('');
  const [amountUsd, setAmountUsd] = useState('');
  const [paidBy, setPaidBy] = useState('Maya Chen');
  const [saving, setSaving] = useState(false);

  // Edit Expense Modal
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [editDesc, setEditDesc] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editCategory, setEditCategory] = useState<ExpenseCategory>('transport');

  // Recovery Cost Impact Simulator
  const [recoveryNewCost, setRecoveryNewCost] = useState('129');
  const [recoveryRefund, setRecoveryRefund] = useState('210');

  const loadBudget = async (tripId: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getBudget(tripId, {
        category: filterCategory || undefined,
        startDate: filterStart || undefined,
        endDate: filterEnd || undefined,
      });
      setSummary(data);
      setBudgetInput(String(data.budgetUsd));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load budget');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeTrip) {
      loadBudget(activeTrip.id);
    }
  }, [activeTrip?.id, filterCategory, filterStart, filterEnd]);

  const handleUpdateBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTrip) return;
    setSavingBudget(true);
    setError(null);
    try {
      const res = await api.setTripBudget(activeTrip.id, Number(budgetInput) || 0);
      setSummary(res.summary);
      setStatusMsg(`Total trip budget updated to $${res.summary.budgetUsd}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update budget');
    } finally {
      setSavingBudget(false);
    }
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTrip || !description.trim() || !amountUsd) return;
    setSaving(true);
    setError(null);
    try {
      await api.addExpense(activeTrip.id, {
        category,
        description: description.trim(),
        amountUsd: Number(amountUsd),
        paidBy: paidBy.trim() || 'Maya Chen',
      });
      setDescription('');
      setAmountUsd('');
      await loadBudget(activeTrip.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add expense');
    } finally {
      setSaving(false);
    }
  };

  const openEditModal = (exp: Expense) => {
    setEditingExpense(exp);
    setEditDesc(exp.description);
    setEditAmount(String(exp.amountUsd));
    setEditCategory(exp.category);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTrip || !editingExpense) return;
    setSaving(true);
    try {
      await api.updateExpense(activeTrip.id, editingExpense.id, {
        description: editDesc.trim(),
        amountUsd: Number(editAmount),
        category: editCategory,
      });
      setEditingExpense(null);
      await loadBudget(activeTrip.id);
    } finally {
      setSaving(false);
    }
  };

  if (!activeTrip) {
    return <Card className="py-10 text-center text-ink-500">Select a trip to view budget.</Card>;
  }

  const netRecoveryDelta = (Number(recoveryNewCost) || 0) - (Number(recoveryRefund) || 0);
  const projectedRemaining = summary
    ? Math.round((summary.remainingUsd - netRecoveryDelta) * 100) / 100
    : 0;

  const utilizationTone: 'brand' | 'amber' | 'rose' = summary?.overBudget
    ? 'rose'
    : (summary?.utilizationPercent ?? 0) > 75
      ? 'amber'
      : 'brand';

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Trip finance"
        title="Budget & Expense Tracker"
        description={`Manage total trip budget, categorize & filter expenses, and inspect disruption cost impact for ${activeTrip.title}.`}
        icon={Wallet}
        actions={<Badge tone="amber">DEMO EXPENSES</Badge>}
      />

      {error && (
        <Alert tone="error" title="Something went wrong">
          {error}
        </Alert>
      )}
      {statusMsg && <Alert tone="success">{statusMsg}</Alert>}
      {loading && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i}>
              <Skeleton className="h-16 w-full" />
            </Card>
          ))}
        </div>
      )}

      {!loading && summary && (
        <>
          {summary.overBudget && (
            <Alert tone="warning" title="Over Budget Warning">
              Total recorded expenses (${summary.spentUsd}) exceed the trip budget of ${summary.budgetUsd}.
            </Alert>
          )}

          {/* Set Total Budget + KPIs */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="space-y-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-brand-100 bg-brand-50 text-brand-600">
                  <Wallet className="h-4 w-4" />
                </span>
                <span className="text-xs font-medium uppercase tracking-wide text-ink-500">
                  Total Trip Budget
                </span>
              </div>
              <form onSubmit={handleUpdateBudget} className="flex gap-2">
                <Input
                  type="number"
                  min={0}
                  value={budgetInput}
                  onChange={(e) => setBudgetInput(e.target.value)}
                  aria-label="Total trip budget USD"
                />
                <Button type="submit" size="sm" disabled={savingBudget}>
                  {savingBudget ? '...' : 'Set'}
                </Button>
              </form>
            </Card>

            <Card className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium uppercase tracking-wide text-ink-500">
                  Actual Expenses
                </span>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-brand-100 bg-brand-50 text-brand-600">
                  <Receipt className="h-4 w-4" />
                </span>
              </div>
              <div>
                <div className="text-3xl font-extrabold tracking-[-0.02em] text-ink-900">
                  ${summary.spentUsd}
                </div>
                <div className="mt-1 text-xs text-ink-500">
                  {summary.utilizationPercent}% of budget used
                </div>
              </div>
            </Card>

            <Card className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium uppercase tracking-wide text-ink-500">
                  Remaining Budget
                </span>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-brand-100 bg-brand-50 text-brand-600">
                  <PiggyBank className="h-4 w-4" />
                </span>
              </div>
              <div>
                <div
                  className={`text-3xl font-extrabold tracking-[-0.02em] ${
                    summary.remainingUsd < 0 ? 'text-rose-600' : 'text-emerald-600'
                  }`}
                >
                  ${summary.remainingUsd}
                </div>
                <ProgressBar
                  value={summary.utilizationPercent}
                  tone={utilizationTone}
                  className="mt-2.5"
                />
                <div className="mt-1.5 text-xs text-ink-500">
                  {summary.overBudget
                    ? 'Over budget — reduce spend to recover'
                    : `${summary.utilizationPercent}% utilised`}
                </div>
              </div>
            </Card>

            <Card className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium uppercase tracking-wide text-ink-500">
                  Disruption Extra Cost
                </span>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-100 bg-amber-50 text-amber-600">
                  <Calculator className="h-4 w-4" />
                </span>
              </div>
              <div>
                <div
                  className={`text-3xl font-extrabold tracking-[-0.02em] ${
                    summary.disruptionExtraCostUsd > 0 ? 'text-amber-600' : 'text-emerald-600'
                  }`}
                >
                  {summary.disruptionExtraCostUsd >= 0
                    ? `+$${summary.disruptionExtraCostUsd}`
                    : `-$${Math.abs(summary.disruptionExtraCostUsd)}`}
                </div>
                <div className="mt-1 text-xs text-ink-500">
                  Orig ${summary.originalTransportUsd} → Rev ${summary.revisedTransportUsd}
                </div>
              </div>
            </Card>
          </div>

          {/* Category Breakdown */}
          <Card className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-ink-900">Budget Utilization</h3>
              <span
                className={`text-sm font-semibold ${
                  summary.overBudget ? 'text-rose-600' : 'text-ink-600'
                }`}
              >
                {summary.utilizationPercent}% used
              </span>
            </div>
            <ProgressBar value={summary.utilizationPercent} tone={utilizationTone} />

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
              {Object.entries(summary.byCategory).map(([cat, val]) => (
                <div key={cat} className="rounded-xl border border-ink-200 bg-ink-50 p-2.5">
                  <div className="text-[11px] capitalize text-ink-500">
                    {cat === 'lodging' ? 'Hotel / Lodging' : cat.replace('_', ' ')}
                  </div>
                  <div className="mt-0.5 text-sm font-semibold text-ink-900">${val}</div>
                </div>
              ))}
            </div>
          </Card>

          {/* Recovery Cost Impact Simulator */}
          <Card className="space-y-4 border-brand-200">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-base font-semibold text-ink-900">
                <Calculator className="h-4 w-4 text-cyan-600" /> Recovery Cost Impact Simulator
              </h3>
              <Badge tone="cyan">What-If Analysis</Badge>
            </div>
            <div className="grid items-end gap-4 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs text-ink-500">Replacement Fare (USD)</label>
                <Input
                  type="number"
                  value={recoveryNewCost}
                  onChange={(e) => setRecoveryNewCost(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-ink-500">Expected Refund (USD)</label>
                <Input
                  type="number"
                  value={recoveryRefund}
                  onChange={(e) => setRecoveryRefund(e.target.value)}
                />
              </div>
              <div className="rounded-xl border border-ink-200 bg-ink-50 p-3">
                <div className="text-[11px] text-ink-500">Net Recovery Delta</div>
                <div
                  className={`text-base font-bold ${
                    netRecoveryDelta <= 0 ? 'text-emerald-600' : 'text-amber-600'
                  }`}
                >
                  {netRecoveryDelta <= 0 ? `-$${Math.abs(netRecoveryDelta)}` : `+$${netRecoveryDelta}`}
                </div>
              </div>
              <div className="rounded-xl border border-ink-200 bg-ink-50 p-3">
                <div className="text-[11px] text-ink-500">Projected Remaining</div>
                <div
                  className={`text-base font-bold ${
                    projectedRemaining < 0 ? 'text-rose-600' : 'text-emerald-600'
                  }`}
                >
                  ${projectedRemaining}
                </div>
              </div>
            </div>
          </Card>

          {/* Add Expense + Filterable Expense Ledger */}
          <div className="grid gap-6 lg:grid-cols-3">
            <Card>
              <h3 className="mb-3 flex items-center gap-2 text-base font-semibold text-ink-900">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                  <Plus className="h-4 w-4" />
                </span>
                Add Expense
              </h3>
              <form onSubmit={handleAddExpense} className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs text-ink-500">Category</label>
                  <Select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                  >
                    <option value="transport">Transport</option>
                    <option value="lodging">Hotel / Lodging</option>
                    <option value="food">Food</option>
                    <option value="activities">Activities</option>
                    <option value="recovery_fee">Recovery Fee</option>
                    <option value="other">Other</option>
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-ink-500">Description</label>
                  <Input
                    required
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="e.g. Eurostar seat upgrade"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-xs text-ink-500">Amount (USD)</label>
                    <Input
                      type="number"
                      step="0.01"
                      required
                      value={amountUsd}
                      onChange={(e) => setAmountUsd(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-ink-500">Paid By</label>
                    <Input required value={paidBy} onChange={(e) => setPaidBy(e.target.value)} />
                  </div>
                </div>
                <Button type="submit" className="w-full" disabled={saving}>
                  <DollarSign className="h-4 w-4" />
                  {saving ? 'Recording...' : 'Record Expense'}
                </Button>
              </form>
            </Card>

            <Card className="space-y-4 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-base font-semibold text-ink-900">Expense Ledger</h3>
                <div className="flex flex-wrap items-center gap-2">
                  <Filter className="h-3.5 w-3.5 text-ink-400" />
                  <Select
                    className="w-36"
                    value={filterCategory}
                    onChange={(e) => setFilterCategory(e.target.value as ExpenseCategory | '')}
                    aria-label="Filter by category"
                  >
                    <option value="">All Categories</option>
                    <option value="transport">Transport</option>
                    <option value="lodging">Hotel / Lodging</option>
                    <option value="food">Food</option>
                    <option value="activities">Activities</option>
                    <option value="recovery_fee">Recovery Fee</option>
                    <option value="other">Other</option>
                  </Select>
                  <Input
                    type="date"
                    className="w-36"
                    value={filterStart}
                    onChange={(e) => setFilterStart(e.target.value)}
                    aria-label="Filter start date"
                  />
                  <Input
                    type="date"
                    className="w-36"
                    value={filterEnd}
                    onChange={(e) => setFilterEnd(e.target.value)}
                    aria-label="Filter end date"
                  />
                </div>
              </div>

              {summary.expenses.length === 0 ? (
                <EmptyState
                  icon={Receipt}
                  title="No expenses to show"
                  description="No expenses match the selected filters. Record a new expense or clear the filters to see your ledger."
                />
              ) : (
                <div className="space-y-2">
                  {summary.expenses.map((exp) => (
                    <div
                      key={exp.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ink-200 bg-ink-50 px-3.5 py-2.5 transition-colors hover:border-brand-200 hover:bg-brand-50/40"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-ink-900">{exp.description}</div>
                        <div className="text-xs text-ink-500">
                          <span className="capitalize">
                            {exp.category === 'lodging' ? 'Hotel / Lodging' : exp.category.replace('_', ' ')}
                          </span>{' '}
                          · Paid by {exp.paidBy} · {exp.createdAt.slice(0, 10)}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-semibold text-emerald-600">${exp.amountUsd}</span>
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label="Edit expense"
                          onClick={() => openEditModal(exp)}
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </>
      )}

      {/* Edit Expense Modal */}
      <Modal
        open={Boolean(editingExpense)}
        onOpenChange={(open) => !open && setEditingExpense(null)}
        title="Edit Expense"
      >
        <form onSubmit={handleSaveEdit} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs text-ink-500">Category</label>
            <Select
              value={editCategory}
              onChange={(e) => setEditCategory(e.target.value as ExpenseCategory)}
            >
              <option value="transport">Transport</option>
              <option value="lodging">Hotel / Lodging</option>
              <option value="food">Food</option>
              <option value="activities">Activities</option>
              <option value="recovery_fee">Recovery Fee</option>
              <option value="other">Other</option>
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-xs text-ink-500">Description</label>
            <Input required value={editDesc} onChange={(e) => setEditDesc(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs text-ink-500">Amount (USD)</label>
            <Input
              type="number"
              step="0.01"
              required
              value={editAmount}
              onChange={(e) => setEditAmount(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setEditingExpense(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
