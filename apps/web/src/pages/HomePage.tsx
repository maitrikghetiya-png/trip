import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  Building2,
  Bus,
  CheckCircle2,
  Compass,
  DollarSign,
  FileText,
  GitBranch,
  Map,
  Plane,
  Route,
  Search,
  ShieldCheck,
  Sparkles,
  Train,
  Users,
} from 'lucide-react';
import type { Trip } from '../types/domain';
import { Alert, Badge, Button, Card, Input } from '../components/ui/primitives';
import { CityAutocomplete, findCityByName, type CitySuggestion } from '../components/ui/CityAutocomplete';

export interface HomeSearchPrefill {
  origin: string;
  destination: string;
  date: string;
  /** When true SmartRoute runs the live comparison immediately on arrival. */
  auto?: boolean;
}

const RECOVERY_FLOW: Array<{ title: string; detail: string }> = [
  { title: 'Disruption detected', detail: 'A flight, train or bus leg is delayed or cancelled.' },
  { title: 'Trip impact analyzed', detail: 'NitroStack MCP tools map every downstream connection.' },
  { title: 'Alternative routes compared', detail: 'Live flights, trains and buses are ranked.' },
  { title: 'You approve', detail: 'Nothing changes until you explicitly approve a plan.' },
  { title: 'Itinerary updated', detail: 'The recovered segments are saved back to your trip.' },
];

const FEATURE_CARDS: Array<{
  key: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  target?: string;
  status: { label: string; tone: 'emerald' | 'indigo' | 'amber' | 'slate' };
  cta: string;
}> = [
  {
    key: 'recovery',
    icon: AlertTriangle,
    title: 'SmartRoute Recovery',
    description: 'Impact analysis, alternative routes and approval-gated itinerary rebuilds.',
    target: 'recovery',
    status: { label: 'Available', tone: 'emerald' },
    cta: 'Open Recovery Center',
  },
  {
    key: 'search',
    icon: Route,
    title: 'Live Transport Search',
    description: 'Compare flights, trains and buses across real provider integrations.',
    target: 'search',
    status: { label: 'Live', tone: 'emerald' },
    cta: 'Search live transport',
  },
  {
    key: 'planning',
    icon: Compass,
    title: 'Multi-Modal Trip Planning',
    description: 'Build itineraries that mix flights, rail and road in one journey.',
    target: 'create-trip',
    status: { label: 'Available', tone: 'emerald' },
    cta: 'Plan a trip',
  },
  {
    key: 'management',
    icon: Map,
    title: 'Trip Management',
    description: 'Track segments, routes and status for every saved itinerary.',
    target: 'trips',
    status: { label: 'Available', tone: 'emerald' },
    cta: 'View trip details',
  },
  {
    key: 'budget',
    icon: DollarSign,
    title: 'Budget Tracking',
    description: 'Set trip budgets and log expenses with recovery cost awareness.',
    target: 'budget',
    status: { label: 'Available', tone: 'emerald' },
    cta: 'Open budget',
  },
  {
    key: 'assistant',
    icon: Bot,
    title: 'AI Travel Assistant',
    description: 'Gemini assistant that calls the real NitroStack MCP tools on your behalf.',
    target: 'assistant',
    status: { label: 'Live', tone: 'emerald' },
    cta: 'Ask the assistant',
  },
  {
    key: 'group',
    icon: Users,
    title: 'Group Travel',
    description: 'Collaborative trip planning with participant voting on alternatives.',
    target: 'collab',
    status: { label: 'Beta', tone: 'amber' },
    cta: 'Open group trip',
  },
  {
    key: 'documents',
    icon: FileText,
    title: 'Travel Documents',
    description: 'Per-segment e-ticket passes inside Trip Details. Uploads are not implemented yet.',
    target: 'trips',
    status: { label: 'Limited', tone: 'slate' },
    cta: 'View in Trip Details',
  },
];

export function HomePage({
  trips,
  onNavigate,
  onSearchLive,
}: {
  trips: Trip[];
  onNavigate: (tab: string) => void;
  onSearchLive: (prefill: HomeSearchPrefill) => void;
}) {
  const [origin, setOrigin] = useState('Bengaluru');
  const [destination, setDestination] = useState('Goa');
  const [selectedOrigin, setSelectedOrigin] = useState<CitySuggestion | null>(
    findCityByName('Bengaluru') ?? null
  );
  const [selectedDestination, setSelectedDestination] = useState<CitySuggestion | null>(
    findCityByName('Goa') ?? null
  );
  const [date, setDate] = useState('2026-12-20');
  const [searchError, setSearchError] = useState<string | null>(null);

  const realTripCount = trips.filter((t) => !t.isDemo).length;

  const handlePreviewSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const from = selectedOrigin ?? findCityByName(origin);
    const to = selectedDestination ?? findCityByName(destination);
    if (!from || !to) {
      setSearchError('Pick both origin and destination from the city suggestions to search live transport.');
      return;
    }
    setSearchError(null);
    onSearchLive({ origin: from.name, destination: to.name, date, auto: true });
  };

  return (
    <div className="space-y-8">
      {/* ============ 1. HERO ============ */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-800 bg-[#0B1226]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 -right-24 h-80 w-80 rounded-full bg-indigo-600/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-40 -left-24 h-80 w-80 rounded-full bg-purple-600/10 blur-3xl"
        />
        <div className="relative grid gap-8 p-6 sm:p-10 lg:grid-cols-2 lg:items-center">
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-lg shadow-indigo-950/50">
                <Compass className="h-6 w-6" />
              </div>
              <div>
                <div className="text-lg font-bold tracking-tight text-white">TripPivot SmartRoute</div>
                <div className="text-[11px] text-indigo-300/80">When one route fails, find another way.</div>
              </div>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold leading-tight text-white">
              Your Journey. <span className="text-indigo-400">Reimagined.</span>
            </h1>
            <p className="text-base sm:text-lg text-slate-300 max-w-xl">
              Compare flights, trains and buses. When plans change, SmartRoute helps you find another
              way — with live transport data, AI assistance and approval-gated recovery.
            </p>

            <div className="flex flex-wrap gap-2.5">
              <Button size="lg" variant="primary" onClick={() => onNavigate('create-trip')}>
                <Sparkles className="h-4 w-4" />
                Plan My Trip
              </Button>
              <Button size="lg" variant="outline" onClick={() => onNavigate('search')}>
                Explore SmartRoute
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> Live flights, trains &amp; buses
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" /> No auto-booking
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Bot className="h-3.5 w-3.5 text-indigo-400" /> Gemini AI assistant
              </span>
            </div>
          </div>

          {/* Route/route-map visual */}
          <div className="relative">
            <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-5 shadow-xl">
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
                  Multi-modal journey
                </span>
                <Badge tone="emerald">LIVE PROVIDERS</Badge>
              </div>
              <div className="space-y-3">
                {[
                  { icon: Plane, mode: 'Flight', label: 'Bengaluru (BLR) → Goa (GOI)', meta: 'Aviationstack · schedules' },
                  { icon: Train, mode: 'Train', label: 'Goa (MAO) → Mumbai (CSMT)', meta: 'RailCore · Indian Railways' },
                  { icon: Bus, mode: 'Bus', label: 'Mumbai → Pune', meta: 'BusPlease · live routes' },
                ].map((leg, i) => {
                  const Icon = leg.icon;
                  return (
                    <div
                      key={i}
                      className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-3"
                    >
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600/20 text-indigo-300 border border-indigo-500/30">
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-white truncate">{leg.label}</div>
                        <div className="text-[11px] text-slate-400">{leg.meta}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-4 flex items-center gap-2 text-[11px] text-slate-400">
                <GitBranch className="h-3.5 w-3.5 text-indigo-400" />
                Disruption on any leg triggers SmartRoute recovery.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============ 2. LIVE ROUTE SEARCH PREVIEW ============ */}
      <section>
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Search className="h-5 w-5 text-indigo-400" />
                Search live transport
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Real provider results only — unavailable providers are labelled, never filled with fake data.
              </p>
            </div>
            <Badge tone="indigo">NitroStack MCP · compare_transport_options</Badge>
          </div>

          <form onSubmit={handlePreviewSearch} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <CityAutocomplete
                label="Origin"
                required
                value={origin}
                onChange={(v) => {
                  setOrigin(v);
                  setSelectedOrigin(null);
                }}
                onSelect={(city) => setSelectedOrigin(city)}
                onClear={() => setSelectedOrigin(null)}
                placeholder="e.g. Bengaluru"
              />
              <CityAutocomplete
                label="Destination"
                required
                value={destination}
                onChange={(v) => {
                  setDestination(v);
                  setSelectedDestination(null);
                }}
                onSelect={(city) => setSelectedDestination(city)}
                onClear={() => setSelectedDestination(null)}
                placeholder="e.g. Goa"
              />
              <div>
                <label className="block text-xs text-slate-400 mb-1">Travel Date</label>
                <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
              </div>
            </div>

            {searchError && <Alert tone="error">{searchError}</Alert>}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                <span className="font-medium text-slate-300">Connected providers:</span>
                <Badge tone="emerald">Aviationstack</Badge>
                <Badge tone="emerald">SerpApi Flights</Badge>
                <Badge tone="emerald">RailCore</Badge>
                <Badge tone="emerald">BusPlease</Badge>
              </div>
              <Button type="submit" variant="primary">
                <Search className="h-4 w-4" />
                Search live transport
              </Button>
            </div>
          </form>
        </Card>
      </section>

      {/* ============ 3. SMARTRoute RECOVERY HIGHLIGHT ============ */}
      <section>
        <Card className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-amber-400" />
                SmartRoute Recovery — our differentiator
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Human-in-the-loop recovery powered by real NitroStack MCP tools. You stay in control.
              </p>
            </div>
            <Badge tone="indigo">No auto-booking</Badge>
          </div>

          <ol className="grid gap-3 sm:grid-cols-5">
            {RECOVERY_FLOW.map((step, i) => (
              <li
                key={step.title}
                className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 space-y-1"
              >
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-[11px] font-bold text-white">
                    {i + 1}
                  </span>
                  <span className="text-xs font-semibold text-white">{step.title}</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-snug">{step.detail}</p>
              </li>
            ))}
          </ol>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-400 flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              Itinerary changes only apply after you explicitly approve a plan.
            </p>
            <Button variant="danger" onClick={() => onNavigate('recovery')}>
              <AlertTriangle className="h-4 w-4" />
              Open Recovery Center
            </Button>
          </div>
        </Card>
      </section>

      {/* ============ 4. TRANSPORT COMPARISON ============ */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <Route className="h-5 w-5 text-indigo-400" />
          Multi-modal transport comparison
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Plane, title: 'Flights', provider: 'Aviationstack · SerpApi', status: 'LIVE', tone: 'emerald' as const, note: 'Schedules live; fares indicative.' },
            { icon: Train, title: 'Trains', provider: 'RailCore · Indian Railways', status: 'LIVE', tone: 'emerald' as const, note: 'Live train search.' },
            { icon: Bus, title: 'Buses', provider: 'BusPlease (MCP)', status: 'LIVE', tone: 'emerald' as const, note: 'Live bus routes.' },
            { icon: GitBranch, title: 'Multi-modal', provider: 'Combined comparison', status: 'LIVE', tone: 'indigo' as const, note: 'Mix flights, rail and road.' },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <Card key={t.title} className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600/20 text-indigo-300 border border-indigo-500/30">
                    <Icon className="h-4 w-4" />
                  </span>
                  <Badge tone={t.tone}>{t.status}</Badge>
                </div>
                <div className="text-sm font-semibold text-white">{t.title}</div>
                <div className="text-[11px] text-slate-400">{t.provider}</div>
                <div className="text-[11px] text-slate-500">{t.note}</div>
              </Card>
            );
          })}
          <Card className="space-y-2 sm:col-span-2 lg:col-span-4">
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
              <Badge tone="slate">NOT CONNECTED</Badge>
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5" /> Hotels &amp; Activities providers are not connected —
                TripPivot does not invent hotel prices or confirmations.
              </span>
            </div>
          </Card>
        </div>
      </section>

      {/* ============ 5. FEATURE CARDS ============ */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-indigo-400" />
          Everything in TripPivot
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURE_CARDS.map((f) => {
            const Icon = f.icon;
            return (
              <Card key={f.key} className="flex flex-col gap-3">
                <div className="flex items-start justify-between">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600/20 text-indigo-300 border border-indigo-500/30">
                    <Icon className="h-4 w-4" />
                  </span>
                  <Badge tone={f.status.tone}>{f.status.label}</Badge>
                </div>
                <div>
                  <div className="text-sm font-semibold text-white">{f.title}</div>
                  <p className="text-xs text-slate-400 mt-1 leading-snug">{f.description}</p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-auto"
                  disabled={!f.target}
                  onClick={() => f.target && onNavigate(f.target)}
                >
                  {f.cta}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Card>
            );
          })}
        </div>
      </section>

      {/* ============ 6. TRUST & DATA TRANSPARENCY ============ */}
      <section>
        <Card className="space-y-4">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-emerald-400" />
              How TripPivot labels its data
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Every result is labelled so you always know what is real, what is yours and what is an example.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { tone: 'emerald' as const, label: 'LIVE', text: 'Real provider data retrieved just now (flights, trains, buses).' },
              { tone: 'cyan' as const, label: 'INDICATIVE FARE', text: 'Estimated fares from flight search — confirm on the provider site.' },
              { tone: 'indigo' as const, label: 'USER DATA', text: 'Your own saved trips, segments and budgets.' },
              { tone: 'amber' as const, label: 'DEMO', text: 'Clearly labelled example trips and data for demonstrations.' },
              { tone: 'slate' as const, label: 'NOT CONNECTED', text: 'No provider is linked (e.g. hotels & activities) — no fake data shown.' },
              { tone: 'rose' as const, label: 'PROVIDER UNAVAILABLE', text: 'A provider failed or is missing credentials — reported honestly.' },
            ].map((row) => (
              <div
                key={row.label}
                className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 space-y-1.5"
              >
                <Badge tone={row.tone}>{row.label}</Badge>
                <p className="text-[11px] text-slate-400 leading-snug">{row.text}</p>
              </div>
            ))}
          </div>
          <Alert tone="info">
            TripPivot does not sell tickets. Booking is completed on the external provider&apos;s website
            (airline, IRCTC, or bus operator) unless a real booking integration exists.
          </Alert>
        </Card>
      </section>

      {/* ============ 7. FINAL CTA ============ */}
      <section>
        <div className="relative overflow-hidden rounded-2xl border border-indigo-500/30 bg-gradient-to-br from-indigo-950/60 to-[#0B1226] p-6 sm:p-10 text-center">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/2 h-64 w-64 -translate-x-1/2 rounded-full bg-indigo-600/20 blur-3xl"
          />
          <div className="relative space-y-4">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white">Ready for a smarter journey?</h2>
            <p className="text-sm text-slate-300 max-w-xl mx-auto">
              Plan smarter. Travel confidently. Recover instantly.
              {realTripCount > 0 && ` You already have ${realTripCount} saved trip${realTripCount === 1 ? '' : 's'}.`}
            </p>
            <div className="flex flex-wrap justify-center gap-2.5">
              <Button size="lg" variant="primary" onClick={() => onNavigate('create-trip')}>
                <Sparkles className="h-4 w-4" />
                Create Your Trip
              </Button>
              <Button size="lg" variant="outline" onClick={() => onNavigate('dashboard')}>
                Go to Dashboard
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
