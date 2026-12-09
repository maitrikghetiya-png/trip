import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CloudOff,
  ExternalLink,
  Leaf,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  ThumbsUp,
  Timer,
} from 'lucide-react';
import { buildExternalBookingUrl } from '@trippivot/shared';
import type { RecoveryOption, RecoveryPlanWidgetPayload } from '../../types/domain';
import { Badge, Button, Card, Input } from '../ui/primitives';
import { ModeIcon, formatDuration } from './ModeIcon';

/* Severity → restrained accent treatment used by the impact banner. */
function severityStyle(severity: string) {
  const s = severity.toLowerCase();
  if (s === 'critical' || s === 'high') {
    return { tone: 'rose' as const, bar: 'bg-rose-500', chip: 'border-rose-200 bg-rose-50 text-rose-700' };
  }
  if (s === 'medium') {
    return { tone: 'amber' as const, bar: 'bg-amber-500', chip: 'border-amber-200 bg-amber-50 text-amber-700' };
  }
  return { tone: 'emerald' as const, bar: 'bg-emerald-500', chip: 'border-emerald-200 bg-emerald-50 text-emerald-700' };
}

export function RecoveryPlanWidget({
  payload,
  onVote,
  onApproveAndApply,
  onReject,
  approving,
}: {
  payload: RecoveryPlanWidgetPayload;
  onVote?: (planId: string, optionId: string) => Promise<void>;
  onApproveAndApply?: (input: {
    planId: string;
    optionId: string;
    explicitUserApproval: boolean;
    approvedBy: string;
  }) => Promise<void>;
  onReject?: (planId: string) => void;
  approving?: boolean;
}) {
  const recommended =
    payload.options.find((o) => o.recommended) ?? payload.options[0];
  const [selectedOptionId, setSelectedOptionId] = useState<string>(recommended?.id ?? '');
  const [explicitApprovalChecked, setExplicitApprovalChecked] = useState(false);
  const [approvedBy, setApprovedBy] = useState('Maya Chen');
  const [votingId, setVotingId] = useState<string | null>(null);

  const selectedOption: RecoveryOption | undefined = payload.options.find(
    (o) => o.id === selectedOptionId
  );

  const severity = severityStyle(payload.impactAnalysis.severity);
  const isApproved = payload.status === 'approved';
  const hasLiveProviders = payload.options.some((o) => !o.isDemo);

  const handleVote = async (optionId: string) => {
    if (!onVote) return;
    setVotingId(optionId);
    try {
      await onVote(payload.planId, optionId);
    } finally {
      setVotingId(null);
    }
  };

  return (
    <Card className="space-y-5 yasta-rise">
      {/* ------------------------------ header ------------------------------ */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ink-200/70 pb-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="brand">MCP Widget · recovery-plan</Badge>
            <Badge tone={hasLiveProviders ? 'emerald' : 'amber'}>
              {hasLiveProviders ? 'LIVE PROVIDERS' : 'TEST / DEMO'}
            </Badge>
            <Badge tone={isApproved ? 'emerald' : 'rose'}>
              {isApproved ? 'Approved & Applied' : 'Pending User Approval'}
            </Badge>
          </div>
          <h3 className="mt-2 text-lg font-extrabold tracking-[-0.01em] text-ink-900">
            SmartRoute Recovery — {payload.tripTitle}
          </h3>
          <p className="mt-0.5 text-xs leading-relaxed text-ink-500">
            {payload.impactAnalysis.summary}
          </p>
        </div>
      </div>

      {/* -------------------------- impact analysis ------------------------- */}
      <div className="overflow-hidden rounded-2xl border border-ink-200/80 bg-ink-50/60">
        <div className="flex items-center gap-2.5 border-b border-ink-200/70 bg-white px-4 py-3">
          <span className={`h-8 w-1 rounded-full ${severity.bar}`} />
          <AlertTriangle className="h-4 w-4 text-rose-500" />
          <span className="text-sm font-semibold text-ink-900">Trip Impact Analysis</span>
          <span
            className={`ml-auto inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.06em] ${severity.chip}`}
          >
            {payload.impactAnalysis.severity} severity
          </span>
        </div>
        <div className="grid gap-3 p-4 sm:grid-cols-3">
          <div className="rounded-xl border border-ink-200/70 bg-white p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-400">
              <Timer className="h-3.5 w-3.5" /> Estimated delay
            </div>
            <div className="mt-1.5 text-lg font-extrabold text-ink-900">
              +{formatDuration(payload.impactAnalysis.estimatedDelayMinutes)}
            </div>
          </div>
          <div className="rounded-xl border border-ink-200/70 bg-white p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-400">
              <CloudOff className="h-3.5 w-3.5" /> Missed connections
            </div>
            <div className="mt-1.5 text-lg font-extrabold text-rose-600">
              {payload.impactAnalysis.missedConnectionsCount}{' '}
              <span className="text-xs font-semibold text-ink-400">downstream leg(s)</span>
            </div>
          </div>
          <div className="rounded-xl border border-ink-200/70 bg-white p-3">
            <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-400">
              Disruption reason
            </div>
            <div className="mt-1.5 truncate text-sm font-semibold text-ink-800" title={payload.impactAnalysis.disruption.reason}>
              {payload.impactAnalysis.disruption.reason}
            </div>
          </div>
        </div>
      </div>

      {/* -------------------------- recovery options ------------------------ */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-400">
            Select a recovery route
          </div>
          <span className="text-[11px] font-medium text-ink-400">
            {payload.options.length} option{payload.options.length === 1 ? '' : 's'} compared
          </span>
        </div>

        {payload.options.map((opt) => {
          const isSelected = opt.id === selectedOptionId;
          const primaryMode =
            opt.replacementSegments?.[0]?.mode ??
            (opt as unknown as { replacementItems?: Array<{ mode?: 'flight' | 'train' | 'bus' | 'mixed' | 'ferry' }> })
              .replacementItems?.[0]?.mode ??
            'mixed';
          return (
            <div
              key={opt.id}
              role="button"
              tabIndex={0}
              aria-pressed={isSelected}
              onClick={() => setSelectedOptionId(opt.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedOptionId(opt.id);
                }
              }}
              className={`group relative overflow-hidden rounded-2xl border p-4 transition-[border-color,box-shadow,background-color] duration-150 cursor-pointer focus-visible:outline-none ${
                isSelected
                  ? 'border-brand-400 bg-brand-50/50 ring-1 ring-brand-300/70'
                  : 'border-ink-200/80 bg-white hover:border-brand-200 hover:bg-brand-50/30'
              }`}
            >
              {/* recommended accent bar */}
              {opt.recommended && (
                <span className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-brand-400 to-brand-600" />
              )}

              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-[220px] flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex h-8 w-8 items-center justify-center rounded-xl ${
                        opt.recommended ? 'bg-brand-600 text-white' : 'bg-ink-100 text-brand-600'
                      }`}
                    >
                      <ModeIcon mode={primaryMode} className="h-4 w-4" />
                    </span>
                    <span className="font-bold text-ink-900">{opt.label}</span>
                    {opt.recommended && (
                      <Badge tone="brand">
                        <Sparkles className="h-3 w-3" /> SmartRoute Pick
                      </Badge>
                    )}
                    <Badge tone="cyan">
                      <ShieldCheck className="h-3 w-3" /> {opt.reliabilityScore}% reliable
                    </Badge>
                  </div>

                  <p className="text-xs leading-relaxed text-ink-500">{opt.rationale}</p>

                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {opt.tradeoffs.map((t, idx) => (
                      <span
                        key={idx}
                        className="rounded-md border border-ink-200/70 bg-ink-50 px-2 py-0.5 text-[11px] font-medium text-ink-500"
                      >
                        {t}
                      </span>
                    ))}
                    {opt.co2SavedKg > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                        <Leaf className="h-3 w-3" /> Saves {opt.co2SavedKg} kg CO2
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-col items-end gap-2.5">
                  <div className="text-right">
                    {opt.fareType === 'unavailable' ? (
                      <div className="text-xs font-semibold text-amber-600">
                        Fare unavailable (schedule only)
                      </div>
                    ) : (
                      <div className="text-xl font-extrabold tracking-[-0.01em] text-ink-900">
                        {opt.fareInr ? `₹${opt.fareInr.toLocaleString('en-IN')}` : `$${opt.totalNewCostUsd}`}
                        <span className="ml-1.5 align-middle text-[10px] font-bold uppercase text-cyan-600">
                          ({opt.fareType ?? (opt.isDemo ? 'indicative' : 'confirmed')})
                        </span>
                      </div>
                    )}
                    <div className="mt-0.5 text-[11px] font-medium text-ink-400">
                      {opt.dataStatus ?? (opt.isDemo ? 'TEST' : 'LIVE')} · {opt.providerLabel}
                    </div>
                    {opt.fetchedAt && (
                      <div className="text-[10px] text-ink-400">
                        Retrieved {new Date(opt.fetchedAt).toLocaleTimeString()}
                      </div>
                    )}
                    <div
                      className={`mt-1 text-xs font-semibold ${
                        opt.costDeltaUsd <= 0 ? 'text-emerald-600' : 'text-amber-600'
                      }`}
                    >
                      {opt.costDeltaUsd <= 0
                        ? `-$${Math.abs(opt.costDeltaUsd)} savings`
                        : `+$${opt.costDeltaUsd} delta`}
                    </div>
                  </div>

                  <div className="flex flex-wrap justify-end gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        const seg = opt.replacementSegments?.[0];
                        const url =
                          opt.bookingUrl ||
                          buildExternalBookingUrl({
                            transportType: primaryMode,
                            originCity: seg?.origin || 'Bengaluru',
                            destinationCity: seg?.destination || 'Goa',
                            travelDate: seg?.departureTime?.slice(0, 10) || '2026-12-08',
                            journeyType: 'one-way',
                          }).searchUrl;
                        window.open(url, '_blank', 'noopener,noreferrer');
                      }}
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Booking Link
                    </Button>
                    {onVote && (
                      <Button
                        size="sm"
                        variant={opt.votes > 0 ? 'secondary' : 'outline'}
                        type="button"
                        disabled={votingId === opt.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleVote(opt.id);
                        }}
                      >
                        <ThumbsUp className="h-3.5 w-3.5" />
                        Vote ({opt.votes})
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant={isSelected ? 'primary' : 'secondary'}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedOptionId(opt.id);
                      }}
                    >
                      {isSelected ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" /> Selected
                        </>
                      ) : (
                        <>
                          Select <ArrowRight className="h-3.5 w-3.5" />
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* ------------------------- approval safety gate --------------------- */}
      {!isApproved && onApproveAndApply && selectedOption && (
        <div className="space-y-4 rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <ShieldAlert className="h-4 w-4" />
            </span>
            <div className="text-xs leading-relaxed text-amber-900">
              <div className="text-sm font-bold text-amber-900">Human-in-the-loop safety gate</div>
              <div className="mt-0.5">
                Yasta never books, cancels, or modifies your itinerary without explicit approval.
                Selected option: <span className="font-semibold underline">{selectedOption.label}</span>.
              </div>
            </div>
          </div>

          <div className="grid items-center gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink-600">
                Approving traveler
              </label>
              <Input
                value={approvedBy}
                onChange={(e) => setApprovedBy(e.target.value)}
                placeholder="Your name"
              />
            </div>

            <label className="flex items-start gap-2.5 pt-1 text-xs leading-relaxed text-ink-800 sm:pt-6 cursor-pointer">
              <input
                type="checkbox"
                checked={explicitApprovalChecked}
                onChange={(e) => setExplicitApprovalChecked(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-ink-300 bg-white accent-brand-600"
              />
              <span>
                I explicitly approve replacing the disrupted segment with{' '}
                <strong className="text-ink-900">{selectedOption.label}</strong>
                {payload.isDemo ? ' (Demo Simulation).' : ' (no automatic booking).'}
              </span>
            </label>
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            {onReject && (
              <Button
                type="button"
                variant="outline"
                disabled={approving}
                onClick={() => onReject(payload.planId)}
              >
                Reject Plan
              </Button>
            )}
            <Button
              variant="primary"
              disabled={!explicitApprovalChecked || !approvedBy.trim() || approving}
              onClick={() =>
                onApproveAndApply({
                  planId: payload.planId,
                  optionId: selectedOption.id,
                  explicitUserApproval: explicitApprovalChecked,
                  approvedBy: approvedBy.trim(),
                })
              }
            >
              <CheckCircle2 className="h-4 w-4" />
              {approving ? 'Applying Recovery Plan…' : 'Approve & Apply Recovery Plan'}
            </Button>
          </div>
        </div>
      )}

      {/* ---------------------------- success state ------------------------- */}
      {isApproved && (
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="h-5 w-5" />
          </span>
          <div>
            <div className="text-sm font-bold text-emerald-900">Recovery plan approved & applied</div>
            <div className="mt-0.5 text-xs leading-relaxed text-emerald-800">
              Your trip itinerary has been updated with the approved SmartRoute recovery option. No real
              booking was cancelled or charged.
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
