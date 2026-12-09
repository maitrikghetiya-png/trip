import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Bot,
  ChevronLeft,
  DollarSign,
  Home as HomeIcon,
  LayoutDashboard,
  Map,
  Menu,
  PlusCircle,
  Route,
  Settings,
  Sparkles,
  Users,
  X,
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
import { YastaLogo, YastaMark } from './components/brand/YastaLogo';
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

type NavItem = {
  key: TabKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  desc: string;
};

const NAV_SECTIONS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'Plan',
    items: [
      { key: 'home', label: 'Home', icon: HomeIcon, desc: 'Discover and start planning a journey' },
      { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, desc: 'Travel status and SmartRoute overview' },
      { key: 'create-trip', label: 'Create Trip', icon: PlusCircle, desc: 'Build a new multi-modal itinerary' },
      { key: 'trips', label: 'Trip Details', icon: Map, desc: 'Your journey timeline and segments' },
    ],
  },
  {
    title: 'Recover',
    items: [
      { key: 'search', label: 'SmartRoute', icon: Route, desc: 'Compare live multi-modal transport options' },
      { key: 'recovery', label: 'Recovery Center', icon: AlertTriangle, desc: 'Disruption recovery powered by MCP' },
      { key: 'coverage', label: 'Route Coverage', icon: BarChart3, desc: 'Network coverage and transport modes' },
      { key: 'assistant', label: 'AI Assistant', icon: Bot, desc: 'Ask Yasta about routes and recovery' },
    ],
  },
  {
    title: 'Manage',
    items: [
      { key: 'budget', label: 'Budget', icon: DollarSign, desc: 'Expenses and budget utilisation' },
      { key: 'collab', label: 'Group Trip', icon: Users, desc: 'Travelers, comments and group voting' },
      { key: 'settings', label: 'Settings', icon: Settings, desc: 'Workspace and integration settings' },
    ],
  },
];

const NAV_LOOKUP: Record<string, NavItem> = Object.fromEntries(
  NAV_SECTIONS.flatMap((s) => s.items.map((i) => [i.key, i]))
);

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
  const [navCollapsed, setNavCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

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
      setError(err instanceof Error ? err.message : 'Failed to connect to Yasta API');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  // Mobile drawer: lock scroll and close on Escape for a polished, accessible feel.
  useEffect(() => {
    if (!mobileNavOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileNavOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [mobileNavOpen]);

  const activeTrip = resolveActiveTrip(trips, activeTripId);

  // Keep demo/seed trips clearly separated from the user's real trips.
  const realTrips = trips.filter((t) => !t.isDemo);
  const demoTrips = trips.filter((t) => t.isDemo);

  const goto = useCallback((key: TabKey) => {
    setTab(key);
    setMobileNavOpen(false);
  }, []);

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

  const currentNav = NAV_LOOKUP[tab];

  /** Shared nav renderer for the desktop rail and the mobile drawer. */
  const renderNav = (onNavigate: (k: TabKey) => void, collapsed = false) => (
    <nav aria-label="Primary Navigation" className="flex flex-1 flex-col gap-5 overflow-y-auto px-1">
      {NAV_SECTIONS.map((section) => (
        <div key={section.title}>
          {!collapsed && (
            <div className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-white/35">
              {section.title}
            </div>
          )}
          <div className="space-y-0.5">
            {section.items.map((item) => {
              const Icon = item.icon;
              const active = tab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onNavigate(item.key)}
                  aria-current={active ? 'page' : undefined}
                  title={collapsed ? item.label : undefined}
                  className={`group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors duration-150 cursor-pointer ${
                    collapsed ? 'justify-center px-0' : ''
                  } ${
                    active
                      ? 'bg-brand-500/15 text-white'
                      : 'text-white/65 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  {active && (
                    <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-brand-400" />
                  )}
                  <Icon
                    className={`h-[18px] w-[18px] shrink-0 ${
                      active ? 'text-brand-300' : 'text-white/55 group-hover:text-white/85'
                    }`}
                  />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  // The Home tab is a full-bleed premium LIGHT page with its own navbar, so it
  // renders outside the app shell. Every other tab keeps the shared shell.
  if (tab === 'home') {
    return (
      <div className="min-h-screen bg-[#F6F7FB] text-ink-900">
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
    <div className="min-h-screen bg-[#F6F7FB] text-ink-900 flex flex-col lg:flex-row">
      {/* Desktop Sidebar — deep midnight navy rail */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:sticky lg:top-0 lg:h-screen lg:shrink-0 lg:bg-ink-950 lg:p-3.5 transition-[width] duration-200 ${
          navCollapsed ? 'lg:w-[84px]' : 'lg:w-[264px]'
        }`}
      >
        <div
          className={`flex items-center gap-2 px-1.5 pb-4 ${
            navCollapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          {navCollapsed ? (
            <YastaMark className="h-9 w-9" />
          ) : (
            <YastaLogo tone="light" markClassName="h-9 w-9" />
          )}
          {!navCollapsed && (
            <button
              type="button"
              onClick={() => setNavCollapsed(true)}
              aria-label="Collapse sidebar"
              className="rounded-lg p-1.5 text-white/50 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}
        </div>

        {navCollapsed && (
          <button
            type="button"
            onClick={() => setNavCollapsed(false)}
            aria-label="Expand sidebar"
            className="mx-auto mb-3 rounded-lg p-1.5 text-white/50 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <Menu className="h-4 w-4" />
          </button>
        )}

        {renderNav(goto, navCollapsed)}

        <div className="mt-4 space-y-2 border-t border-white/10 pt-3.5">
          {!navCollapsed && (
            <div className="rounded-xl bg-white/5 p-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-white/55">Active Trip</span>
                <span className="flex items-center gap-1.5 text-[11px] font-semibold text-white/80">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      storageStatus.connected ? 'bg-emerald-400' : 'bg-amber-400'
                    }`}
                  />
                  {storageStatus.connected ? 'PostgreSQL' : 'In-memory'}
                </span>
              </div>
              <div className="mt-1 truncate text-xs font-semibold text-white">
                {activeTrip ? `${activeTrip.origin} → ${activeTrip.destination}` : 'No trip selected'}
              </div>
              <div className="mt-1.5">
                <Badge tone={activeTrip?.isDemo ? 'amber' : 'emerald'}>
                  {activeTrip?.isDemo ? 'DEMO DATA' : 'LIVE / USER DATA'}
                </Badge>
              </div>
            </div>
          )}

          <div
            className={`flex items-center gap-2.5 rounded-xl px-2 py-1.5 ${
              navCollapsed ? 'justify-center' : ''
            }`}
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-400 to-brand-700 text-[11px] font-bold text-white">
              MC
            </span>
            {!navCollapsed && (
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-white">Maya Chen</div>
                <div className="truncate text-[10.5px] text-white/45">Trip Planner</div>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 border-b border-ink-200/70 bg-white/85 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open navigation menu"
                aria-expanded={mobileNavOpen}
                className="rounded-xl border border-ink-200 bg-white p-2 text-ink-600 transition-colors hover:bg-ink-50 lg:hidden cursor-pointer"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="flex items-center gap-2.5 lg:hidden">
                <YastaMark className="h-8 w-8" />
                <span className="text-sm font-extrabold tracking-[-0.02em] text-ink-900">Yasta</span>
              </div>

              <div className="hidden min-w-0 lg:block">
                <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-brand-600">
                  {currentNav?.label ?? 'Yasta'}
                </div>
                <div className="truncate text-sm font-semibold text-ink-800">
                  {currentNav?.desc ?? 'SmartRoute travel platform'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {trips.length > 0 && (
                <div className="w-44 sm:w-64">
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
        </header>

        {/* Page Content */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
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
                <Skeleton className="h-24 w-full" />
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <Skeleton className="h-24" />
                  <Skeleton className="h-24" />
                  <Skeleton className="h-24" />
                  <Skeleton className="h-24" />
                </div>
                <Skeleton className="h-64 w-full" />
              </div>
            ) : (
              <Suspense
                fallback={
                  <div className="space-y-4">
                    <Skeleton className="h-24 w-full" />
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                      <Skeleton className="h-24" />
                      <Skeleton className="h-24" />
                      <Skeleton className="h-24" />
                      <Skeleton className="h-24" />
                    </div>
                    <Skeleton className="h-64 w-full" />
                  </div>
                }
              >
                <div key={tab} className="yasta-rise">
                  {tab === 'dashboard' && (
                    <DashboardPage
                      trips={trips}
                      activeTrip={activeTrip}
                      mcpLogs={mcpLogs}
                      storageStatus={storageStatus}
                      onSelectTrip={(id) => setActiveTripId(id)}
                      onNavigate={goto}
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
                </div>
              </Suspense>
            )}
          </ErrorBoundary>
        </main>
      </div>

      {/* Mobile navigation drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-ink-950/55 backdrop-blur-[2px]"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="absolute left-0 top-0 flex h-full w-[84%] max-w-[320px] flex-col bg-ink-950 p-4 shadow-2xl">
            <div className="flex items-center justify-between pb-4">
              <YastaLogo tone="light" markClassName="h-9 w-9" />
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-1.5 text-white/60 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderNav(goto)}
            <div className="mt-4 border-t border-white/10 pt-3.5">
              <div className="flex items-center gap-2.5 px-1">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-400 to-brand-700 text-[11px] font-bold text-white">
                  MC
                </span>
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-white">Maya Chen</div>
                  <div className="flex items-center gap-1.5 text-[10.5px] text-white/45">
                    <Sparkles className="h-3 w-3" />
                    {storageStatus.connected ? 'PostgreSQL connected' : 'In-memory store'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}

export default App;
