import { useState } from 'react';
import { AlertTriangle, Cpu, RefreshCw } from 'lucide-react';
import { api } from '../lib/api';
import type {
  DisruptionType,
  RecoveryPlanWidgetPayload,
  Trip,
} from '../types/domain';
import { Alert, Badge, Button, Card, Input, Select } from '../components/ui/primitives';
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
      <Card className="text-center py-10 text-[#64748B]">
        Select or create a trip first to use SmartRoute Disruption Recovery.
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-[#14213D]">SmartRoute Recovery Center</h2>
          <p className="text-xs text-[#64748B]">
            Executes real NitroStack MCP tools to analyze impact, build the Trip Impact Graph, and propose recovery routes.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="indigo">Human-in-the-loop · No auto-booking</Badge>
        </div>
      </div>

      <Card>
        <form onSubmit={handleAnalyzeAndRecover} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs text-[#64748B] mb-1">Affected Segment</label>
              <Select
                value={selectedSegId}
                onChange={(e) => setSegmentId(e.target.value)}
                disabled={activeTrip.segments.length === 0}
              >
                {activeTrip.segments.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.carrierCode}: {s.origin} → {s.destination} ({s.mode})
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="block text-xs text-[#64748B] mb-1">Disruption Type</label>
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
              <label className="block text-xs text-[#64748B] mb-1">Delay (minutes)</label>
              <Input
                type="number"
                value={delayMinutes}
                onChange={(e) => setDelayMinutes(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[240px]">
              <label className="block text-xs text-[#64748B] mb-1">Disruption Reason</label>
              <Input value={reason} onChange={(e) => setReason(e.target.value)} required />
            </div>
            <Button type="submit" variant="danger" disabled={loading || !selectedSegId}>
              {loading ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" /> Running MCP SmartRoute...
                </>
              ) : (
                <>
                  <AlertTriangle className="h-4 w-4" /> Analyze Impact & Generate Recovery
                </>
              )}
            </Button>
          </div>
        </form>
      </Card>

      {error && <Alert tone="error" title="SmartRoute Error">{error}</Alert>}
      {successMsg && <Alert tone="success" title="Recovery Status">{successMsg}</Alert>}

      {mcpToolCalls.length > 0 && (
        <Card className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-indigo-600 flex items-center gap-1.5">
            <Cpu className="h-3.5 w-3.5" /> Live NitroStack MCP Tool Sequence ({mcpToolCalls.length} calls)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {mcpToolCalls.map((tc, i) => (
              <Badge key={i} tone={tc.status === 'error' ? 'rose' : 'cyan'}>
                {tc.toolName} ({tc.durationMs}ms)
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
        <Card className="text-center py-10 text-sm text-[#64748B]">
          Select a segment and click <strong>Analyze Impact & Generate Recovery</strong> to launch
          the full SmartRoute Recovery workflow.
        </Card>
      )}
    </div>
  );
}
