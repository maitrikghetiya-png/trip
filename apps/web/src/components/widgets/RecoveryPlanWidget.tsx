import { useState } from 'react';
import { AlertTriangle, CheckCircle2, ExternalLink, ShieldAlert, ThumbsUp, Sparkles } from 'lucide-react';
import { buildExternalBookingUrl } from '@trippivot/shared';
import type { RecoveryOption, RecoveryPlanWidgetPayload } from '../../types/domain';
import { Alert, Badge, Button, Card, Input } from '../ui/primitives';
import { ModeIcon, formatDuration } from './ModeIcon';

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
    <Card className="border-amber-200 bg-white space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E2E8F0] pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="indigo">MCP Widget · recovery-plan</Badge>
            <Badge tone={payload.options.some((o) => !o.isDemo) ? 'emerald' : 'amber'}>
              {payload.options.some((o) => !o.isDemo) ? 'LIVE PROVIDERS' : 'TEST / DEMO'}
            </Badge>
            <Badge tone={payload.status === 'approved' ? 'emerald' : 'rose'}>
              {payload.status === 'approved' ? 'Approved & Applied' : 'Pending User Approval'}
            </Badge>
          </div>
          <h3 className="text-lg font-semibold text-[#14213D] mt-1.5">
            SmartRoute Recovery — {payload.tripTitle}
          </h3>
          <p className="text-xs text-[#64748B] mt-0.5">{payload.impactAnalysis.summary}</p>
        </div>
      </div>

      {/* Impact Analysis Summary */}
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5">
        <div className="flex items-center gap-2 text-rose-600 font-medium text-sm mb-2">
          <AlertTriangle className="h-4 w-4" />
          Trip Impact Analysis ({payload.impactAnalysis.severity.toUpperCase()})
        </div>
        <div className="grid gap-2 sm:grid-cols-3 text-xs">
          <div className="rounded-lg bg-slate-50 p-2.5 border border-[#E2E8F0]">
            <div className="text-[#64748B]">Estimated Delay</div>
            <div className="text-base font-semibold text-[#14213D]">
              +{formatDuration(payload.impactAnalysis.estimatedDelayMinutes)}
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 p-2.5 border border-[#E2E8F0]">
            <div className="text-[#64748B]">Missed Connections</div>
            <div className="text-base font-semibold text-rose-600">
              {payload.impactAnalysis.missedConnectionsCount} downstream leg(s)
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 p-2.5 border border-[#E2E8F0]">
            <div className="text-[#64748B]">Disruption Reason</div>
            <div className="text-xs font-medium text-[#14213D] truncate">
              {payload.impactAnalysis.disruption.reason}
            </div>
          </div>
        </div>
      </div>

      {/* Proposed Multi-Modal Recovery Options */}
      <div className="space-y-2.5">
        <div className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
          Select a Recovery Route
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
              onClick={() => setSelectedOptionId(opt.id)}
              className={`rounded-xl border p-4 transition cursor-pointer ${
                isSelected
                  ? 'border-indigo-400 bg-indigo-50 ring-1 ring-indigo-200'
                  : 'border-[#E2E8F0] bg-slate-50 hover:border-slate-300'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 flex-1 min-w-[220px]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-indigo-600">
                      <ModeIcon mode={primaryMode} />
                    </span>
                    <span className="font-semibold text-[#14213D]">{opt.label}</span>
                    {opt.recommended && (
                      <Badge tone="indigo">
                        <Sparkles className="h-3 w-3" /> SmartRoute Pick
                      </Badge>
                    )}
                    <Badge tone="cyan">{opt.reliabilityScore}% reliable</Badge>
                  </div>
                  <p className="text-xs text-[#64748B] pt-1">{opt.rationale}</p>
                  <div className="flex flex-wrap gap-1.5 pt-1.5">
                    {opt.tradeoffs.map((t, idx) => (
                      <span
                        key={idx}
                        className="rounded bg-slate-100 px-2 py-0.5 text-[11px] text-[#64748B]"
                      >
                        {t}
                      </span>
                    ))}
                    {opt.co2SavedKg > 0 && (
                      <span className="rounded bg-green-50 px-2 py-0.5 text-[11px] text-green-600">
                        Saves {opt.co2SavedKg} kg CO2
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-col items-end gap-2">
                  <div className="text-right">
                    {opt.fareType === 'unavailable' ? (
                      <div className="text-xs font-semibold text-amber-600">
                        Fare unavailable (schedule only)
                      </div>
                    ) : (
                      <div className="text-lg font-bold text-[#14213D]">
                        {opt.fareInr ? `₹${opt.fareInr.toLocaleString('en-IN')}` : `$${opt.totalNewCostUsd}`}
                        <span className="ml-1.5 text-[10px] font-medium text-cyan-600 uppercase">
                          ({opt.fareType ?? (opt.isDemo ? 'indicative' : 'confirmed')})
                        </span>
                      </div>
                    )}
                    <div className="text-[11px] text-[#64748B]">
                      {opt.dataStatus ?? (opt.isDemo ? 'TEST' : 'LIVE')} · {opt.providerLabel}
                    </div>
                    {opt.fetchedAt && (
                      <div className="text-[10px] text-[#94A3B8]">
                        Retrieved {new Date(opt.fetchedAt).toLocaleTimeString()}
                      </div>
                    )}
                    <div
                      className={`text-xs font-medium ${
                        opt.costDeltaUsd <= 0 ? 'text-green-600' : 'text-amber-600'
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
                        variant="outline"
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
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Explicit User Approval Gate */}
      {payload.status !== 'approved' && onApproveAndApply && selectedOption && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-3">
          <div className="flex items-start gap-2 text-amber-700 text-xs">
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
            <div>
              <strong>Human-in-the-Loop Safety Gate:</strong> Yatra never books, cancels, or modifies
              your itinerary without explicit approval. Selected option:{' '}
              <span className="underline">{selectedOption.label}</span>.
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 items-center">
            <div>
              <label className="block text-xs text-[#64748B] mb-1">Approving Traveler</label>
              <Input
                value={approvedBy}
                onChange={(e) => setApprovedBy(e.target.value)}
                placeholder="Your name"
              />
            </div>

            <label className="flex items-start gap-2.5 text-xs text-[#14213D] cursor-pointer pt-4 sm:pt-5">
              <input
                type="checkbox"
                checked={explicitApprovalChecked}
                onChange={(e) => setExplicitApprovalChecked(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 bg-white text-indigo-600"
              />
              <span>
                I explicitly approve replacing the disrupted segment with{' '}
                <strong>{selectedOption.label}</strong>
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
              {approving ? 'Applying Recovery Plan...' : 'Approve & Apply Recovery Plan'}
            </Button>
          </div>
        </div>
      )}

      {payload.status === 'approved' && (
        <Alert tone="success" title="Recovery Plan Approved & Applied">
          Your trip itinerary has been updated with the approved SmartRoute recovery option.
        </Alert>
      )}
    </Card>
  );
}
