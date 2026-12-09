import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Cpu,
  DollarSign,
  Plane,
  Plus,
  Route,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import type { McpToolExecutionLog, Trip } from '../types/domain';
import { Alert, Badge, Button, Card } from '../components/ui/primitives';
import { ModeIcon } from '../components/widgets/ModeIcon';
import { YastaMark } from '../components/brand/YastaLogo';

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

  const stats = [
    {
      label: 'Upcoming Trips',
      value: trips.length,
      sub: `${totalSegments} multi-modal segments`,
      icon: Plane,
      tint: 'border-brand-100 bg-brand-50 text-brand-600',
    },
    {
      label: 'Active Disruptions',
      value: disruptedTrips.length,
      sub: 'Real-time impact tracking',
      icon: AlertTriangle,
      tint: 'border-amber-100 bg-amber-50 text-amber-600',
    },
    {
      label: 'Budget Summary',
      value: `$${totalBudget.toLocaleString()}`,
      sub: `$${plannedTransport} planned transport`,
      icon: DollarSign,
      tint: 'border-emerald-100 bg-emerald-50 text-emerald-600',
    },
    {
      label: 'MCP Tool Activity',
      value: mcpLogs.length,
      sub: 'NitroStack MCP calls',
      icon: Cpu,
      tint: 'border-cyan-100 bg-cyan-50 text-cyan-600',
    },
  ];

  return (
    <div className="space-y-6">
      {/* ============================ welcome hero ============================ */}
      <div className="relative overflow-hidden rounded-3xl bg-ink-950 p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-brand-500/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 left-1/3 h-64 w-64 rounded-full bg-brand-400/10 blur-3xl"
        />
        <div className="relative grid gap-8 lg:grid-cols-[1.35fr_1fr] lg:items-center">
          <div>
            <div className="flex items-center gap-3">
              <YastaMark className="h-10 w-10" />
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="brand">NitroStack MCP powered</Badge>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[11px] font-semibold text-white/80">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      storageStatus.connected ? 'bg-emerald-400' : 'bg-amber-400'
                    }`}
                  />
                  {storageStatus.backend}
                </span>
              </div>
            </div>

            <h2 className="mt-5 text-2xl font-extrabold leading-tight tracking-[-0.02em] text-white sm:text-3xl">
              Welcome back, Maya.
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/60">
              When one route fails, find another way. Yasta monitors multi-modal journeys across flights,
              trains and buses — and rebuilds them when disruptions happen.
            </p>

            <div className="mt-6 flex flex-wrap gap-2.5">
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
                  {simulating ? 'Analyzing…' : 'Simulate Disruption'}
                </Button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('assistant')}
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/10 cursor-pointer"
              >
                AI Assistant
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* SmartRoute feature highlight */}
          <button
            type="button"
            onClick={() => onNavigate('recovery')}
            className="group relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] p-5 text-left transition-colors hover:border-brand-400/40 hover:bg-white/[0.07] cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500/20 text-brand-300">
                <Route className="h-5 w-5" />
              </span>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-brand-300">
                  Flagship feature
                </div>
                <div className="text-sm font-bold text-white">SmartRoute Recovery</div>
              </div>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-white/55">
              Analyse a disruption, compare live alternatives across modes, and rebuild the itinerary —
              human approval required before anything changes.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] font-semibold text-white/70">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" /> Approval-gated
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Cpu className="h-3.5 w-3.5 text-brand-300" /> Live MCP tools
              </span>
              <span className="ml-auto inline-flex items-center gap-1 text-brand-300 transition-transform group-hover:translate-x-0.5">
                Open <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </button>
        </div>
      </div>

      {disruptedTrips.length > 0 && (
        <Alert tone="warning" title={`${disruptedTrips.length} active disruption(s)`}>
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

      {/* ============================== KPI grid ============================== */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <Card key={s.label} interactive>
              <div className="flex items-start justify-between">
                <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink-400">
                  {s.label}
                </span>
                <span className={`flex h-8 w-8 items-center justify-center rounded-xl border ${s.tint}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-3 text-2xl font-extrabold tracking-[-0.02em] text-ink-900">{s.value}</div>
              <div className="mt-1 text-xs text-ink-500">{s.sub}</div>
            </Card>
          );
        })}
      </div>

      {/* ==================== upcoming trips + activity ==================== */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="space-y-4 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-base font-bold text-ink-900">
              <Route className="h-4 w-4 text-brand-600" />
              Upcoming Trips & Status
            </h3>
            <Button size="sm" variant="outline" onClick={() => onNavigate('trips')}>
              View Trip Details
            </Button>
          </div>

          {trips.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-ink-200 p-8 text-center">
              <div className="text-sm font-semibold text-ink-700">No trips yet</div>
              <p className="mx-auto mt-1 max-w-sm text-xs text-ink-500">
                Create your first multi-modal itinerary to start tracking segments and SmartRoute recovery.
              </p>
              <Button size="sm" className="mt-4" onClick={() => onNavigate('create-trip')}>
                <Plus className="h-3.5 w-3.5" /> Create Trip
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {trips.map((trip) => {
                const isActive = activeTrip?.id === trip.id;
                return (
                  <button
                    key={trip.id}
                    type="button"
                    onClick={() => onSelectTrip(trip.id)}
                    className={`w-full rounded-2xl border p-4 text-left transition-colors cursor-pointer ${
                      isActive
                        ? 'border-brand-300 bg-brand-50/60'
                        : 'border-ink-200/80 bg-white hover:border-brand-200 hover:bg-brand-50/30'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-ink-900">{trip.title}</span>
                          <Badge
                            tone={
                              trip.status === 'disrupted'
                                ? 'rose'
                                : trip.status === 'recovered'
                                  ? 'emerald'
                                  : 'brand'
                            }
                          >
                            {trip.status}
                          </Badge>
                          {trip.isDemo && <Badge tone="amber">DEMO</Badge>}
                          {isActive && <Badge tone="navy">ACTIVE</Badge>}
                        </div>
                        <div className="mt-1 text-xs text-ink-500">
                          <span className="font-semibold text-ink-700">
                            {trip.origin} → {trip.destination}
                          </span>{' '}
                          · {trip.startDate} to {trip.endDate} · Budget ${trip.budgetUsd}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {trip.segments.map((s) => (
                          <span
                            key={s.id}
                            title={`${s.carrierCode}: ${s.origin} → ${s.destination}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-ink-200 bg-ink-50 text-ink-600"
                          >
                            <ModeIcon mode={s.mode} className="h-3.5 w-3.5" />
                          </span>
                        ))}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-base font-bold text-ink-900">
              <Activity className="h-4 w-4 text-cyan-600" />
              Recent Activity
            </h3>
            <Badge tone="cyan">Live MCP</Badge>
          </div>
          {mcpLogs.length === 0 ? (
            <div className="py-6 text-center text-xs text-ink-500">
              Trigger a search, recovery plan, or assistant query to see live NitroStack MCP tool activity.
            </div>
          ) : (
            <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
              {mcpLogs.slice(0, 10).map((log) => (
                <div key={log.id} className="rounded-xl border border-ink-200 bg-ink-50 p-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-mono font-semibold text-brand-700">{log.toolName}</span>
                    <span className="shrink-0 text-ink-400">{log.durationMs}ms</span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <Badge tone={log.status === 'success' ? 'emerald' : 'rose'}>{log.status}</Badge>
                    {log.widgetType && <Badge tone="brand">widget: {log.widgetType}</Badge>}
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="flex items-start gap-2 rounded-xl border border-ink-200 bg-ink-50 p-3 text-[11px] text-ink-500">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>All bookings and itinerary changes require explicit user approval.</span>
          </div>
        </Card>
      </div>

      {/* ============================ insight strip ============================ */}
      <div className="grid gap-4 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => onNavigate('budget')}
          className="flex items-center gap-3 rounded-2xl border border-ink-200/80 bg-white p-4 text-left transition-colors hover:border-brand-200 hover:bg-brand-50/30 cursor-pointer"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-100 bg-emerald-50 text-emerald-600">
            <Wallet className="h-5 w-5" />
          </span>
          <div>
            <div className="text-sm font-bold text-ink-900">Budget & expenses</div>
            <div className="text-xs text-ink-500">Track spend against every trip</div>
          </div>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('search')}
          className="flex items-center gap-3 rounded-2xl border border-ink-200/80 bg-white p-4 text-left transition-colors hover:border-brand-200 hover:bg-brand-50/30 cursor-pointer"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-brand-100 bg-brand-50 text-brand-600">
            <Sparkles className="h-5 w-5" />
          </span>
          <div>
            <div className="text-sm font-bold text-ink-900">SmartRoute search</div>
            <div className="text-xs text-ink-500">Compare live multi-modal options</div>
          </div>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('collab')}
          className="flex items-center gap-3 rounded-2xl border border-ink-200/80 bg-white p-4 text-left transition-colors hover:border-brand-200 hover:bg-brand-50/30 cursor-pointer"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-100 bg-cyan-50 text-cyan-600">
            <Activity className="h-5 w-5" />
          </span>
          <div>
            <div className="text-sm font-bold text-ink-900">Group planning</div>
            <div className="text-xs text-ink-500">Travelers, comments and voting</div>
          </div>
        </button>
      </div>
    </div>
  );
}
