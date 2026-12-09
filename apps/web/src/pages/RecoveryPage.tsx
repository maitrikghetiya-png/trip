import { useState } from 'react';
import { AlertTriangle, Cpu, RefreshCw, Route, ShieldCheck } from 'lucide-react';
import { api } from '../lib/api';
import type {
  DisruptionType,
  RecoveryPlanWidgetPayload,
  Trip,
} from '../types/domain';
import {
  Alert,
  Badge,
  Button,
  Card,
  Input,
  PageHeader,
  Select,
} from '../components/ui/primitives';
import { RecoveryPlanWidget } from '../components/widgets/RecoveryPlanWidget';
import { TripImpactGraph, type ImpactGraphData } from '../components/widgets/TripImpactGraph';
import { BeforeAfterComparison, type BeforeAfterData } from '../components/widgets/BeforeAfterComparison';

export function RecoveryPage({
  activeTrip,
  recoveryWidget,
  onSetRecoveryWidget,
  onTripUpdated,
}: {
  activeTrip?: Trip;
  recoveryWidget: RecoveryPlanWidgetPayload | null;
  onSetRecoveryWidget: (w: RecoveryPlanWidgetPayload | null) => void;
  onTripUpdated: () => Promise<void>;
}) {
  const [segmentId, setSegmentId] = useState<string>(
    activeTrip?.segments.find((s) => s.mode === 'flight')?.id ??
      activeTrip?.segments[0]?.id ??
      ''
  );
  const [disruptionType, setDisruptionType] = useState<DisruptionType>('flight_cancelled');
  const [delayMinutes, setDelayMinutes] = useState('240');
  const [reason, setReason] = useState('Dense fog & ATC ground stop');
  const [loading, setLoading] = useState(false);
  const [approving, setApproving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [impactGraph, setImpactGraph] = useState<ImpactGraphData | null>(null);
  const [beforeAfter, setBeforeAfter] = useState<BeforeAfterData | null>(null);
  const [mcpToolCalls, setMcpToolCalls] = useState<
    Array<{ toolName: string; status: string; durationMs: number; summary: string }>
  >([]);

  const selectedSegId =
    activeTrip?.segments.some((s) => s.id === segmentId)
      ? segmentId
      : activeTrip?.segments.find((s) => s.mode === 'flight')?.id ??
        activeTrip?.segments[0]?.id ??
        '';

  const handleAnalyzeAndRecover = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTrip || !selectedSegId) return;
    setLoading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await api.smartRouteMcpRecovery({
        tripId: activeTrip.id,
        itineraryItemId: selectedSegId,
        type: disruptionType,
        delayMinutes: Number(delayMinutes) || 180,
        reason,
      });
      setImpactGraph(res.impactGraph);
      setBeforeAfter(res.beforeAfter);
      setMcpToolCalls(res.toolCalls);
      onSetRecoveryWidget(res.plan);
      await onTripUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Disruption analysis failed');
    } finally {
      setLoading(false);
    }
  };

  const handleVote = async (planId: string, optionId: string) => {
    const res = await api.voteRecoveryOption(planId, optionId);
    if (recoveryWidget) {
      onSetRecoveryWidget({ ...recoveryWidget, options: res.plan.options });
    }
  };

  const handleApproveAndApply = async (input: {
    planId: string;
    optionId: string;
    explicitUserApproval: boolean;
    approvedBy: string;
  }) => {
    setApproving(true);
    setError(null);
    try {
      const res = await api.applyRecoveryPlan(input);
      setSuccessMsg(
        `${res.message} The approved segments were saved to your trip. No real booking was cancelled or charged.`
      );
      if (recoveryWidget) {
        onSetRecoveryWidget({ ...recoveryWidget, status: 'approved' });
      }
      await onTripUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not apply recovery plan');
    } finally {
      setApproving(false);
    }
  };

  if (!activeTrip) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="SmartRoute"
          title="Recovery Center"
          description="Analyse a disruption, compare live alternatives and rebuild your itinerary — with your approval."
          icon={Route}
        />
        <Card className="py-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-500">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <div className="mt-3 text-sm font-semibold text-ink-800">No trip selected</div>
          <p className="mx-auto mt-1 max-w-md text-xs text-ink-500">
            Select or create a trip first to use SmartRoute Disruption Recovery.
          </p>
        </Card>
      </div>
    );
  }

  const hasSegments = activeTrip.segments.length > 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="SmartRoute"
        title="Recovery Center"
        description="Executes real NitroStack MCP tools to analyse impact, build the Trip Impact Graph, and propose recovery routes for your active trip."
        icon={Route}
        actions={<Badge tone="brand"><ShieldCheck className="h-3 w-3" /> Human-in-the-loop · No auto-booking</Badge>}
      />

      {/* ------------------------- disruption console ------------------------ */}
      <Card className="space-y-5">
        <div className="flex items-start gap-3 border-b border-ink-200/70 pb-4">
          <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-rose-100 bg-rose-50 text-rose-600">
            <AlertTriangle className="h-5 w-5" />
          </span>
          <div>
            <div className="text-sm font-bold text-ink-900">Report a disruption</div>
            <p className="mt-0.5 text-xs leading-relaxed text-ink-500">
              Choose the affected leg and the nature of the disruption. SmartRoute then calls the live MCP
              tools to compute impact and alternatives.
            </p>
          </div>
        </div>

        <form onSubmit={handleAnalyzeAndRecover} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink-600">Affected segment</label>
              <Select
                value={selectedSegId}
                onChange={(e) => setSegmentId(e.target.value)}
                disabled={!hasSegments}
              >
                {activeTrip.segments.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.carrierCode}: {s.origin} → {s.destination} ({s.mode})
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink-600">Disruption type</label>
              <Select
                value={disruptionType}
                onChange={(e) => setDisruptionType(e.target.value as DisruptionType)}
              >
                <option value="flight_cancelled">Flight Cancelled</option>
                <option value="flight_delayed">Flight Delayed</option>
                <option value="missed_connection">Missed Connection</option>
                <option value="rail_strike">Rail Strike</option>
                <option value="weather_hold">Weather Hold</option>
              </Select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink-600">Delay (minutes)</label>
              <Input
                type="number"
                value={delayMinutes}
                onChange={(e) => setDelayMinutes(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[240px] flex-1">
              <label className="mb-1.5 block text-xs font-semibold text-ink-600">Disruption reason</label>
              <Input value={reason} onChange={(e) => setReason(e.target.value)} required />
            </div>
            <Button type="submit" variant="danger" disabled={loading || !selectedSegId}>
              {loading ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" /> Running MCP SmartRoute…
                </>
              ) : (
                <>
                  <AlertTriangle className="h-4 w-4" /> Analyse Impact & Generate Recovery
                </>
              )}
            </Button>
          </div>

          {!hasSegments && (
            <p className="text-xs text-ink-500">
              This trip has no transport segments yet — add one in Trip Details first.
            </p>
          )}
        </form>
      </Card>

      {error && <Alert tone="error" title="SmartRoute error">{error}</Alert>}
      {successMsg && <Alert tone="success" title="Recovery status">{successMsg}</Alert>}

      {/* ------------------------ MCP execution status ----------------------- */}
      {mcpToolCalls.length > 0 && (
        <Card className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-brand-600">
              <Cpu className="h-3.5 w-3.5" /> Live NitroStack MCP tool sequence
            </div>
            <span className="text-[11px] font-medium text-ink-400">
              {mcpToolCalls.filter((c) => c.status !== 'error').length}/{mcpToolCalls.length} succeeded
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {mcpToolCalls.map((tc, i) => (
              <Badge key={i} tone={tc.status === 'error' ? 'rose' : 'cyan'}>
                <span className="font-mono">{tc.toolName}</span> · {tc.durationMs}ms
              </Badge>
            ))}
          </div>
        </Card>
      )}

      {impactGraph && <TripImpactGraph graph={impactGraph} />}
      {beforeAfter && <BeforeAfterComparison data={beforeAfter} />}

      {recoveryWidget ? (
        <RecoveryPlanWidget
          payload={recoveryWidget}
          onVote={handleVote}
          onApproveAndApply={handleApproveAndApply}
          onReject={() => {
            onSetRecoveryWidget(null);
            setSuccessMsg('Recovery plan rejected. Original itinerary preserved without changes.');
          }}
          approving={approving}
        />
      ) : (
        <Card className="py-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-ink-100 text-ink-400">
            <Route className="h-6 w-6" />
          </div>
          <div className="mt-3 text-sm font-semibold text-ink-800">No recovery plan yet</div>
          <p className="mx-auto mt-1 max-w-md text-xs text-ink-500">
            Select a segment and click <strong className="text-ink-700">Analyse Impact &amp; Generate Recovery</strong> to
            launch the full SmartRoute Recovery workflow.
          </p>
        </Card>
      )}
    </div>
  );
}
