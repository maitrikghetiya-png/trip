import { useEffect, useState } from 'react';
import { Calculator, DollarSign, Edit3, Filter, Plus } from 'lucide-react';
import { api } from '../lib/api';
import type { BudgetSummary, Expense, ExpenseCategory, Trip } from '../types/domain';
import {
  Alert,
  Badge,
  Button,
  Card,
  Input,
  Modal,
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
    return <Card className="text-center py-10 text-slate-400">Select a trip to view budget.</Card>;
  }

  const netRecoveryDelta = (Number(recoveryNewCost) || 0) - (Number(recoveryRefund) || 0);
  const projectedRemaining = summary
    ? Math.round((summary.remainingUsd - netRecoveryDelta) * 100) / 100
    : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-2xl font-bold text-white">Budget & Expense Tracker</h2>
          <p className="text-xs text-slate-400">
            Manage total trip budget, categorize & filter expenses, and inspect disruption cost impact for{' '}
            <strong>{activeTrip.title}</strong>.
          </p>
        </div>
        <Badge tone="amber">DEMO EXPENSES</Badge>
      </div>

      {error && <Alert tone="error">{error}</Alert>}
      {statusMsg && <Alert tone="success">{statusMsg}</Alert>}
      {loading && <Skeleton className="h-36 w-full" />}

      {!loading && summary && (
        <>
          {summary.overBudget && (
            <Alert tone="warning" title="Over Budget Warning">
              Total recorded expenses (${summary.spentUsd}) exceed the trip budget of ${summary.budgetUsd}.
            </Alert>
          )}

          {/* Set Total Budget + KPIs */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="space-y-2">
              <div className="text-xs text-slate-400">Total Trip Budget</div>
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
            <Card>
              <div className="text-xs text-slate-400">Actual Expenses</div>
              <div className="text-2xl font-bold text-indigo-300 mt-1">${summary.spentUsd}</div>
              <div className="text-xs text-slate-400 mt-1">{summary.utilizationPercent}% used</div>
            </Card>
            <Card>
              <div className="text-xs text-slate-400">Remaining Budget</div>
              <div
                className={`text-2xl font-bold mt-1 ${
                  summary.remainingUsd < 0 ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                ${summary.remainingUsd}
              </div>
            </Card>
            <Card>
              <div className="text-xs text-slate-400">Disruption Extra Cost</div>
              <div
                className={`text-2xl font-bold mt-1 ${
                  summary.disruptionExtraCostUsd > 0 ? 'text-amber-300' : 'text-emerald-300'
                }`}
              >
                {summary.disruptionExtraCostUsd >= 0
                  ? `+$${summary.disruptionExtraCostUsd}`
                  : `-$${Math.abs(summary.disruptionExtraCostUsd)}`}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                Orig ${summary.originalTransportUsd} → Rev ${summary.revisedTransportUsd}
              </div>
            </Card>
          </div>

          {/* Category Breakdown */}
          <Card>
            <div className="flex justify-between text-xs text-slate-400 mb-2">
              <span>Budget Utilization</span>
              <span>{summary.utilizationPercent}% used</span>
            </div>
            <div className="h-3 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all ${
                  summary.overBudget ? 'bg-rose-500' : 'bg-indigo-500'
                }`}
                style={{ width: `${Math.min(100, summary.utilizationPercent)}%` }}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 mt-4">
              {Object.entries(summary.byCategory).map(([cat, val]) => (
                <div key={cat} className="rounded-lg border border-slate-800 bg-slate-950/60 p-2.5">
                  <div className="text-[11px] text-slate-400 capitalize">
                    {cat === 'lodging' ? 'Hotel / Lodging' : cat.replace('_', ' ')}
                  </div>
                  <div className="text-sm font-semibold text-white mt-0.5">${val}</div>
                </div>
              ))}
            </div>
          </Card>

          {/* Recovery Cost Impact Simulator */}
          <Card className="border-indigo-500/30 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-white flex items-center gap-2">
                <Calculator className="h-4 w-4 text-cyan-400" /> Recovery Cost Impact Simulator
              </h3>
              <Badge tone="cyan">What-If Analysis</Badge>
            </div>
            <div className="grid gap-4 sm:grid-cols-4 items-end">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Replacement Fare (USD)</label>
                <Input
                  type="number"
                  value={recoveryNewCost}
                  onChange={(e) => setRecoveryNewCost(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Expected Refund (USD)</label>
                <Input
                  type="number"
                  value={recoveryRefund}
                  onChange={(e) => setRecoveryRefund(e.target.value)}
                />
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                <div className="text-[11px] text-slate-400">Net Recovery Delta</div>
                <div
                  className={`text-base font-bold ${
                    netRecoveryDelta <= 0 ? 'text-emerald-400' : 'text-amber-300'
                  }`}
                >
                  {netRecoveryDelta <= 0 ? `-$${Math.abs(netRecoveryDelta)}` : `+$${netRecoveryDelta}`}
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                <div className="text-[11px] text-slate-400">Projected Remaining</div>
                <div
                  className={`text-base font-bold ${
                    projectedRemaining < 0 ? 'text-rose-400' : 'text-emerald-300'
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
              <h3 className="text-base font-semibold text-white mb-3 flex items-center gap-2">
                <Plus className="h-4 w-4 text-indigo-400" /> Add Expense
              </h3>
              <form onSubmit={handleAddExpense} className="space-y-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Category</label>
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
                  <label className="block text-xs text-slate-400 mb-1">Description</label>
                  <Input
                    required
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="e.g. Eurostar seat upgrade"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Amount (USD)</label>
                    <Input
                      type="number"
                      step="0.01"
                      required
                      value={amountUsd}
                      onChange={(e) => setAmountUsd(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Paid By</label>
                    <Input required value={paidBy} onChange={(e) => setPaidBy(e.target.value)} />
                  </div>
                </div>
                <Button type="submit" className="w-full" disabled={saving}>
                  <DollarSign className="h-4 w-4" />
                  {saving ? 'Recording...' : 'Record Expense'}
                </Button>
              </form>
            </Card>

            <Card className="lg:col-span-2 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-base font-semibold text-white">Expense Ledger</h3>
                <div className="flex flex-wrap items-center gap-2">
                  <Filter className="h-3.5 w-3.5 text-slate-400" />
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
                <div className="text-sm text-slate-400 py-8 text-center">
                  No expenses match the selected filters.
                </div>
              ) : (
                <div className="space-y-2">
                  {summary.expenses.map((exp) => (
                    <div
                      key={exp.id}
                      className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/60 px-3.5 py-2.5"
                    >
                      <div>
                        <div className="text-sm font-medium text-white">{exp.description}</div>
                        <div className="text-xs text-slate-400">
                          <span className="capitalize">
                            {exp.category === 'lodging' ? 'Hotel / Lodging' : exp.category.replace('_', ' ')}
                          </span>{' '}
                          · Paid by {exp.paidBy} · {exp.createdAt.slice(0, 10)}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-semibold text-emerald-300">${exp.amountUsd}</span>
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
            <label className="block text-xs text-slate-400 mb-1">Category</label>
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
            <label className="block text-xs text-slate-400 mb-1">Description</label>
            <Input required value={editDesc} onChange={(e) => setEditDesc(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Amount (USD)</label>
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
