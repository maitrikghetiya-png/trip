import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Compass,
  Cpu,
  DollarSign,
  Plus,
  Route,
  ShieldCheck,
} from 'lucide-react';
import type { McpToolExecutionLog, Trip } from '../types/domain';
import { Alert, Badge, Button, Card } from '../components/ui/primitives';
import { ModeIcon } from '../components/widgets/ModeIcon';

export function DashboardPage({
  trips,
  activeTrip,
  mcpLogs,
  storageStatus,
  onSelectTrip,
  onNavigate,
  onQuickSimulateDisruption,
  simulating,
}: {
  trips: Trip[];
  activeTrip?: Trip;
  mcpLogs: McpToolExecutionLog[];
  storageStatus: { backend: string; connected: boolean; note: string };
  onSelectTrip: (tripId: string) => void;
  onNavigate: (
    tab: 'create-trip' | 'trips' | 'search' | 'recovery' | 'budget' | 'collab' | 'assistant'
  ) => void;
  onQuickSimulateDisruption: (trip: Trip) => Promise<void>;
  simulating: boolean;
}) {
  const disruptedTrips = trips.filter((t) => t.status === 'disrupted');
  const totalSegments = trips.reduce((acc, t) => acc + t.segments.length, 0);
  const totalBudget = trips.reduce((acc, t) => acc + t.budgetUsd, 0);
  const plannedTransport = trips.reduce(
    (acc, t) => acc + t.segments.reduce((sAcc, s) => sAcc + s.costUsd, 0),
    0
  );

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="rounded-2xl border border-slate-800 bg-[#0B1226] p-6 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="indigo">NitroStack MCP Powered</Badge>
              <Badge tone={storageStatus.connected ? 'emerald' : 'cyan'}>
                Storage: {storageStatus.backend}
              </Badge>
            </div>
            <h2 className="text-2xl font-bold text-white">
              When one route fails, find another way.
            </h2>
            <p className="text-sm text-slate-300">
              TripPivot SmartRoute monitors multi-modal journeys across flights, trains, and buses.
              Simulate a disruption or ask the AI Travel Assistant to generate an approval-gated recovery plan.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Button variant="primary" onClick={() => onNavigate('create-trip')}>
              <Plus className="h-4 w-4" />
              Create Trip
            </Button>
            {activeTrip && (
              <Button
                variant="danger"
                disabled={simulating || activeTrip.segments.length === 0}
                onClick={() => onQuickSimulateDisruption(activeTrip)}
              >
                <AlertTriangle className="h-4 w-4" />
                {simulating ? 'Analyzing...' : 'Simulate Disruption'}
              </Button>
            )}
            <Button variant="secondary" onClick={() => onNavigate('assistant')}>
              AI Assistant
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {disruptedTrips.length > 0 && (
        <Alert tone="warning" title={`${disruptedTrips.length} Active Disruption(s)`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              SmartRoute Recovery has impact analysis ready for{' '}
              <strong>{disruptedTrips.map((t) => t.title).join(', ')}</strong>.
            </span>
            <Button size="sm" variant="primary" onClick={() => onNavigate('recovery')}>
              Open Recovery Center
            </Button>
          </div>
        </Alert>
      )}

      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Upcoming Trips</span>
            <Compass className="h-4 w-4 text-indigo-400" />
          </div>
          <div className="text-2xl font-bold text-white mt-2">{trips.length}</div>
          <div className="text-xs text-slate-400 mt-1">{totalSegments} multi-modal segments</div>
        </Card>
        <Card>
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Active Disruptions</span>
            <AlertTriangle className="h-4 w-4 text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-white mt-2">{disruptedTrips.length}</div>
          <div className="text-xs text-slate-400 mt-1">Real-time impact tracking</div>
        </Card>
        <Card>
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Budget Summary</span>
            <DollarSign className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-white mt-2">${totalBudget.toLocaleString()}</div>
          <div className="text-xs text-slate-400 mt-1">${plannedTransport} planned transport</div>
        </Card>
        <Card>
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>MCP Tool Activity</span>
            <Cpu className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="text-2xl font-bold text-white mt-2">{mcpLogs.length}</div>
          <div className="text-xs text-slate-400 mt-1">NitroStack MCP calls</div>
        </Card>
      </div>

      {/* Upcoming Trips + Recent Activity */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <Route className="h-4 w-4 text-indigo-400" />
              Upcoming Trips & Status
            </h3>
            <Button size="sm" variant="outline" onClick={() => onNavigate('trips')}>
              View Trip Details
            </Button>
          </div>

          <div className="space-y-3">
            {trips.map((trip) => (
              <div
                key={trip.id}
                onClick={() => onSelectTrip(trip.id)}
                className={`rounded-xl border p-4 transition cursor-pointer ${
                  activeTrip?.id === trip.id
                    ? 'border-indigo-500/60 bg-indigo-950/20'
                    : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-white">{trip.title}</span>
                      <Badge
                        tone={
                          trip.status === 'disrupted'
                            ? 'rose'
                            : trip.status === 'recovered'
                              ? 'emerald'
                              : 'indigo'
                        }
                      >
                        {trip.status}
                      </Badge>
                      {trip.isDemo && <Badge tone="amber">DEMO</Badge>}
                    </div>
                    <div className="text-xs text-slate-400 mt-1">
                      {trip.origin} → {trip.destination} · {trip.startDate} to {trip.endDate} · Budget $
                      {trip.budgetUsd}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {trip.segments.map((s) => (
                      <span
                        key={s.id}
                        title={`${s.carrierCode}: ${s.origin} → ${s.destination}`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-slate-800 text-slate-200 border border-slate-700"
                      >
                        <ModeIcon mode={s.mode} className="h-3.5 w-3.5" />
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <Activity className="h-4 w-4 text-cyan-400" />
              Recent Activity
            </h3>
            <Badge tone="cyan">Live MCP</Badge>
          </div>
          {mcpLogs.length === 0 ? (
            <div className="text-xs text-slate-400 py-6 text-center">
              Trigger a search, recovery plan, or assistant query to see live NitroStack MCP tool activity.
            </div>
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {mcpLogs.slice(0, 10).map((log) => (
                <div
                  key={log.id}
                  className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold text-indigo-300">{log.toolName}</span>
                    <span className="text-slate-500">{log.durationMs}ms</span>
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <Badge tone={log.status === 'success' ? 'emerald' : 'rose'}>
                      {log.status}
                    </Badge>
                    {log.widgetType && <Badge tone="indigo">widget: {log.widgetType}</Badge>}
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-3 text-[11px] text-slate-400 flex items-start gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>All bookings and itinerary changes require explicit user approval.</span>
          </div>
        </Card>
      </div>
    </div>
  );
}
