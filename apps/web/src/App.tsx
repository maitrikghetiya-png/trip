import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Bot,
  Compass,
  DollarSign,
  Home as HomeIcon,
  LayoutDashboard,
  Map,
  PlusCircle,
  Route,
  Settings,
  Users,
} from 'lucide-react';
import { api } from './lib/api';
import { resolveActiveTrip } from './lib/tripSelection';
import type {
  McpToolExecutionLog,
  RecoveryPlanWidgetPayload,
  TransportOption,
  Trip,
} from './types/domain';
import { Alert, Badge, Select, Skeleton } from './components/ui/primitives';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { ToastContainer, type ToastItem } from './components/ui/Toast';
// The public Home page is the entry point, so it is bundled eagerly. Every
// internal page is loaded on demand with a route-level split — this keeps the
// first paint (homepage) bundle small without changing any behaviour.
import { HomePage, type HomeSearchPrefill } from './pages/HomePage';

const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const CreateTripPage = lazy(() => import('./pages/CreateTripPage').then((m) => ({ default: m.CreateTripPage })));
const TripsPage = lazy(() => import('./pages/TripsPage').then((m) => ({ default: m.TripsPage })));
const SearchComparePage = lazy(() => import('./pages/SearchComparePage').then((m) => ({ default: m.SearchComparePage })));
const RecoveryPage = lazy(() => import('./pages/RecoveryPage').then((m) => ({ default: m.RecoveryPage })));
const AssistantPage = lazy(() => import('./pages/AssistantPage').then((m) => ({ default: m.AssistantPage })));
const BudgetPage = lazy(() => import('./pages/BudgetPage').then((m) => ({ default: m.BudgetPage })));
const CollaborationPage = lazy(() => import('./pages/CollaborationPage').then((m) => ({ default: m.CollaborationPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const CoveragePage = lazy(() => import('./pages/CoveragePage').then((m) => ({ default: m.CoveragePage })));

type TabKey =
  | 'home'
  | 'dashboard'
  | 'create-trip'
  | 'trips'
  | 'search'
  | 'coverage'
  | 'recovery'
  | 'assistant'
  | 'budget'
  | 'collab'
  | 'settings';

const NAV_ITEMS: Array<{
  key: TabKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: 'home', label: 'Home', icon: HomeIcon },
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'create-trip', label: 'Create Trip', icon: PlusCircle },
  { key: 'trips', label: 'Trip Details', icon: Map },
  { key: 'search', label: 'SmartRoute', icon: Route },
  { key: 'coverage', label: 'Route Coverage', icon: BarChart3 },
  { key: 'recovery', label: 'Recovery Center', icon: AlertTriangle },
  { key: 'assistant', label: 'AI Assistant', icon: Bot },
  { key: 'budget', label: 'Budget', icon: DollarSign },
  { key: 'collab', label: 'Group Trip', icon: Users },
  { key: 'settings', label: 'Settings', icon: Settings },
];

export function App() {
  const [tab, setTab] = useState<TabKey>('home');
  const [trips, setTrips] = useState<Trip[]>([]);
  const [activeTripId, setActiveTripId] = useState<string>('');
  const [mcpLogs, setMcpLogs] = useState<McpToolExecutionLog[]>([]);
  const [storageStatus, setStorageStatus] = useState({
    backend: 'memory',
    connected: false,
    note: 'Loading...',
  });
  const [recoveryWidget, setRecoveryWidget] = useState<RecoveryPlanWidgetPayload | null>(null);
  const [searchPrefill, setSearchPrefill] = useState<HomeSearchPrefill | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [simulating, setSimulating] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback((tone: ToastItem['tone'], title: string, description?: string) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, tone, title, description }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const refreshAll = useCallback(async () => {
    try {
      const [tripsRes, healthRes, mcpRes] = await Promise.all([
        api.listTrips(),
        api.health(),
        api.mcpTools(),
      ]);
      setTrips(tripsRes.trips);
      setStorageStatus(healthRes.storage);
      setMcpLogs(mcpRes.logs);
      setActiveTripId((prev) => {
        // Keep the user's current selection across refreshes; otherwise prefer a
        // real user trip over a seeded demo trip so Trip Details never auto-opens
        // onto DEMO DATA.
        if (prev && tripsRes.trips.some((t) => t.id === prev)) return prev;
        const firstRealTrip = tripsRes.trips.find((t) => !t.isDemo);
        return firstRealTrip?.id ?? tripsRes.trips[0]?.id ?? '';
      });
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to connect to Yatra API');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const activeTrip = resolveActiveTrip(trips, activeTripId);

  // Keep demo/seed trips clearly separated from the user's real trips.
  const realTrips = trips.filter((t) => !t.isDemo);
  const demoTrips = trips.filter((t) => t.isDemo);

  // Jump to SmartRoute, pre-filled with the selected trip's own origin,
  // destination and dates so we search live transport for THIS trip.
  const handleSearchLiveTransport = useCallback(() => {
    if (!activeTrip) return;
    setSearchPrefill({
      origin: activeTrip.origin,
      destination: activeTrip.destination,
      date: activeTrip.startDate,
    });
    setTab('search');
  }, [activeTrip]);

  // From the Home page hero search: jump to SmartRoute and run the live comparison
  // automatically for the origin/destination the user picked.
  const handleHomeSearchLive = useCallback((prefill: HomeSearchPrefill) => {
    setSearchPrefill(prefill);
    setTab('search');
  }, []);

  const handleQuickSimulateDisruption = async (trip: Trip) => {
    const targetSeg = trip.segments.find((s) => s.mode === 'flight') ?? trip.segments[0];
    if (!targetSeg) return;
    setSimulating(true);
    try {
      const res = await api.reportDisruption({
        tripId: trip.id,
        segmentId: targetSeg.id,
        type: targetSeg.mode === 'flight' ? 'flight_cancelled' : 'rail_strike',
        delayMinutes: 240,
        reason: `Simulated disruption on ${targetSeg.carrierCode} (${targetSeg.origin} → ${targetSeg.destination})`,
      });
      setRecoveryWidget(res.plan);
      await refreshAll();
      setTab('recovery');
    } finally {
      setSimulating(false);
    }
  };

  const handleSimulateSegmentDisruption = async (tripId: string, segmentId: string) => {
    setSimulating(true);
    try {
      const res = await api.reportDisruption({
        tripId,
        segmentId,
        type: 'flight_cancelled',
        delayMinutes: 240,
        reason: 'Simulated carrier cancellation for SmartRoute Recovery',
      });
      setRecoveryWidget(res.plan);
      await refreshAll();
      setTab('recovery');
    } finally {
      setSimulating(false);
    }
  };

  const handleAddOptionToTrip = async (option: TransportOption) => {
    if (!activeTrip) return;
    const firstLeg = option.legs[0];
    await api.addSegment(activeTrip.id, {
      mode: option.mode,
      provider: firstLeg?.provider ?? option.providerLabel,
      carrierCode: firstLeg?.carrierCode ?? option.id.slice(0, 8).toUpperCase(),
      origin: option.origin,
      destination: option.destination,
      departureTime: option.departureTime,
      arrivalTime: option.arrivalTime,
      durationMinutes: option.totalDurationMinutes,
      costUsd: option.totalCostUsd,
      notes: option.title,
    });
    await refreshAll();
    pushToast('success', 'Segment Added', `Added "${option.title}" to ${activeTrip.title}.`);
  };

  // The Home tab is a full-bleed premium LIGHT page with its own navbar, so it
  // renders outside the app shell. Every other tab keeps the shared
  // light sidebar/header layout.
  if (tab === 'home') {
    return (
      <div className="min-h-screen bg-[#F8F9FC] text-[#14213D]">
        {error && (
          <div className="mx-auto max-w-7xl px-4 pt-4 sm:px-6">
            <Alert tone="error" title="Backend Connection Error">
              {error}
            </Alert>
          </div>
        )}
        <ErrorBoundary>
          <HomePage
            trips={trips}
            onNavigate={(t) => setTab(t as TabKey)}
            onSearchLive={handleHomeSearchLive}
          />
        </ErrorBoundary>
        <ToastContainer
          toasts={toasts}
          placement="top-right"
          onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FC] text-[#14213D] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-[#E2E8F0] lg:bg-white lg:p-4 lg:sticky lg:top-0 lg:h-screen">
        <div className="flex items-center gap-3 px-2 pb-5 border-b border-[#E2E8F0]">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
            <Compass className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight text-[#14213D]">Yatra</h1>
            <p className="text-[11px] font-semibold text-indigo-600">Find another way.</p>
          </div>
        </div>

        <nav aria-label="Primary Navigation" className="mt-5 flex-1 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-[#475569] hover:bg-slate-100 hover:text-[#14213D]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="pt-4 border-t border-[#E2E8F0] space-y-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] text-[#64748B]">Active Trip Data</span>
            <Badge tone={activeTrip?.isDemo ? 'amber' : 'emerald'}>
              {activeTrip?.isDemo ? 'DEMO DATA' : 'LIVE / USER DATA'}
            </Badge>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/90 backdrop-blur-md">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 lg:hidden">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
                <Compass className="h-4 w-4" />
              </div>
              <span className="font-bold text-sm text-[#14213D]">Yatra</span>
              {activeTrip?.isDemo && <Badge tone="amber">DEMO</Badge>}
            </div>

            <div className="hidden lg:flex items-center gap-2 text-xs text-[#64748B]">
              <span>Active Workspace:</span>
              <span className="font-medium text-[#334155]">
                {activeTrip ? `${activeTrip.origin} → ${activeTrip.destination}` : 'No trip selected'}
              </span>
            </div>

            <div className="flex items-center gap-3">
              {trips.length > 0 && (
                <div className="w-56 sm:w-64">
                  <Select
                    aria-label="Active Trip"
                    value={activeTrip?.id ?? ''}
                    onChange={(e) => setActiveTripId(e.target.value)}
                  >
                    {realTrips.length > 0 && (
                      <optgroup label="My Trips">
                        {realTrips.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.title}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {demoTrips.length > 0 && (
                      <optgroup label="Demo / Example Trips">
                        {demoTrips.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.title}
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </Select>
                </div>
              )}
            </div>
          </div>

          {/* Mobile Horizontal Nav */}
          <nav className="lg:hidden px-4 flex flex-wrap gap-1 pb-2.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setTab(item.key)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                    active ? 'bg-indigo-600 text-white' : 'text-[#475569] hover:text-[#14213D]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </header>

        {/* Page Content */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 py-6">
          <ErrorBoundary>
          {error && (
            <div className="mb-5">
              <Alert tone="error" title="Backend Connection Error">
                {error}
              </Alert>
            </div>
          )}

          {loading ? (
            <div className="space-y-4">
              <Skeleton className="h-36 w-full" />
              <div className="grid gap-4 sm:grid-cols-4">
                <Skeleton className="h-24" />
                <Skeleton className="h-24" />
                <Skeleton className="h-24" />
                <Skeleton className="h-24" />
              </div>
            </div>
          ) : (
            <Suspense
              fallback={
                <div className="space-y-4">
                  <Skeleton className="h-36 w-full" />
                  <div className="grid gap-4 sm:grid-cols-4">
                    <Skeleton className="h-24" />
                    <Skeleton className="h-24" />
                    <Skeleton className="h-24" />
                    <Skeleton className="h-24" />
                  </div>
                </div>
              }
            >
            <>
              {tab === 'dashboard' && (
                <DashboardPage
                  trips={trips}
                  activeTrip={activeTrip}
                  mcpLogs={mcpLogs}
                  storageStatus={storageStatus}
                  onSelectTrip={(id) => setActiveTripId(id)}
                  onNavigate={setTab}
                  onQuickSimulateDisruption={handleQuickSimulateDisruption}
                  simulating={simulating}
                />
              )}

              {tab === 'create-trip' && (
                <CreateTripPage
                  onCreateTrip={async (input) => {
                    const res = await api.createTrip(input);
                    await refreshAll();
                    setActiveTripId(res.trip.id);
                    setTab('trips');
                    pushToast('success', 'Trip Created', `"${res.trip.title}" is ready.`);
                  }}
                  onCancel={() => setTab('dashboard')}
                />
              )}

              {tab === 'trips' && (
                <TripsPage
                  trips={trips}
                  activeTrip={activeTrip}
                  onSelectTrip={(id) => setActiveTripId(id)}
                  onOpenCreateTrip={() => setTab('create-trip')}
                  onSearchLiveTransport={handleSearchLiveTransport}
                  onAddSegment={async (tripId, input) => {
                    await api.addSegment(tripId, input);
                    await refreshAll();
                  }}
                  onRemoveSegment={async (tripId, segId) => {
                    await api.removeSegment(tripId, segId);
                    await refreshAll();
                  }}
                  onSimulateSegmentDisruption={handleSimulateSegmentDisruption}
                />
              )}

              {tab === 'search' && (
                <SearchComparePage
                  activeTrip={activeTrip}
                  prefill={searchPrefill}
                  onAddOptionToTrip={handleAddOptionToTrip}
                />
              )}

              {tab === 'coverage' && (
                <CoveragePage onOpenSmartRoute={() => setTab('search')} />
              )}

              {tab === 'recovery' && (
                <RecoveryPage
                  activeTrip={activeTrip}
                  recoveryWidget={recoveryWidget}
                  onSetRecoveryWidget={setRecoveryWidget}
                  onTripUpdated={refreshAll}
                />
              )}

              {tab === 'assistant' && (
                <AssistantPage
                  activeTrip={activeTrip}
                  onAddOptionToTrip={handleAddOptionToTrip}
                  onTripUpdated={refreshAll}
                />
              )}

              {tab === 'budget' && <BudgetPage activeTrip={activeTrip} />}

              {tab === 'collab' && (
                <CollaborationPage
                  activeTrip={activeTrip}
                  recoveryWidget={recoveryWidget}
                  onSetRecoveryWidget={(w) => setRecoveryWidget(w)}
                />
              )}

              {tab === 'settings' && <SettingsPage />}
            </>
            </Suspense>
          )}
          </ErrorBoundary>
        </main>
      </div>
      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}

export default App;
