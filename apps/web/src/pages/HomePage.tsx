import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Bot,
  Bus,
  Calendar,
  CheckCircle2,
  Compass,
  Database,
  ExternalLink,
  GitBranch,
  Globe,
  Info,
  Layers,
  MapPin,
  Menu,
  Plane,
  Route,
  Search,
  ShieldCheck,
  Sparkles,
  Train,
  X,
} from 'lucide-react';
import { getDatasetCoverage } from '@trippivot/shared';
import type { Trip } from '../types/domain';
import { CityAutocomplete, findCityByName, type CitySuggestion } from '../components/ui/CityAutocomplete';
import { BhopalMap } from '../components/widgets/BhopalMap';
import bhopalUpperLake from '../assets/bhopal-upper-lake.jpg';

export interface HomeSearchPrefill {
  origin: string;
  destination: string;
  date: string;
  /** When true SmartRoute runs the live comparison immediately on arrival. */
  auto?: boolean;
}

// ---------------------------------------------------------------------------
// Light-theme design tokens (scoped to the home page only)
// ---------------------------------------------------------------------------
const INK = 'text-[#14213D]';
const MUTED = 'text-[#64748B]';
const BORDER = 'border-[#E2E8F0]';
const SURFACE_CARD =
  'rounded-2xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(20,33,61,0.04),0_16px_40px_-24px_rgba(20,33,61,0.22)]';

const NAV_LINKS: Array<{ label: string; target: string; kind: 'tab' | 'anchor' }> = [
  { label: 'Explore', target: 'explore', kind: 'anchor' },
  { label: 'SmartRoute', target: 'smartroute', kind: 'anchor' },
  { label: 'Features', target: 'features', kind: 'anchor' },
  { label: 'My Trips', target: 'trips', kind: 'tab' },
];

/** Editable examples — suggestions to try, never a supported-route allow-list. */
const EXAMPLE_ROUTES: Array<[string, string]> = [
  ['Jaipur', 'Varanasi'],
  ['Mumbai', 'Pune'],
  ['Bengaluru', 'Goa'],
  ['Guwahati', 'Shillong'],
];

const RECOVERY_STEPS: Array<{ title: string; detail: string; icon: React.ComponentType<{ className?: string }> }> = [
  { title: 'Disruption', detail: 'A planned flight, train or bus leg is delayed or cancelled.', icon: AlertTriangle },
  { title: 'Impact', detail: 'SmartRoute maps how the disruption affects the rest of your journey.', icon: GitBranch },
  { title: 'Alternatives', detail: 'Available flights, trains and buses are compared across modes.', icon: Layers },
  { title: 'User approval', detail: 'You review the recovery plan and approve it — nothing is automatic.', icon: ShieldCheck },
  { title: 'Updated itinerary', detail: 'The approved alternative is added to your selected trip.', icon: Route },
];

const RECOVERY_ALTERNATIVES: Array<{ mode: string; icon: React.ComponentType<{ className?: string }>; provider: string; note: string }> = [
  { mode: 'Flight', icon: Plane, provider: 'Aviationstack · SerpApi', note: 'Indicative fare — confirm on the airline site' },
  { mode: 'Bus', icon: Bus, provider: 'BusPlease', note: 'Live bus routes where listed' },
  { mode: 'Train', icon: Train, provider: 'RailCore · Indian Railways', note: 'Where a direct train exists' },
];

const TRANSPORT_MODES: Array<{
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  provider: string;
  note: string;
}> = [
  { title: 'Flights', icon: Plane, provider: 'Aviationstack · SerpApi', note: 'Live schedules; fares are indicative.' },
  { title: 'Trains', icon: Train, provider: 'RailCore · Indian Railways', note: 'Live train search when a station code exists.' },
  { title: 'Buses', icon: Bus, provider: 'BusPlease (MCP)', note: 'Live bus routes for listed cities.' },
  { title: 'Multi-modal journeys', icon: GitBranch, provider: 'Combined comparison', note: 'Flight + rail + road in one itinerary.' },
];

type FeatureStatus = { label: string; tone: 'green' | 'indigo' | 'amber' | 'slate' };

const FEATURES: Array<{
  key: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  target: string;
  cta: string;
  status: FeatureStatus;
  span: string;
}> = [
  {
    key: 'recovery',
    icon: AlertTriangle,
    title: 'SmartRoute disruption recovery',
    description:
      'When a leg fails, SmartRoute analyses the impact, compares live alternatives and rebuilds your itinerary — but only after you approve.',
    target: 'recovery',
    cta: 'Open Recovery Center',
    status: { label: 'Available', tone: 'green' },
    span: 'sm:col-span-2',
  },
  {
    key: 'search',
    icon: Route,
    title: 'Multi-mode transport search',
    description: 'Compare flights, trains and buses across real provider integrations.',
    target: 'search',
    cta: 'Search live transport',
    status: { label: 'Live', tone: 'green' },
    span: '',
  },
  {
    key: 'compare',
    icon: GitBranch,
    title: 'Route alternatives & comparison',
    description: 'Rank options by time and cost, and combine modes into one journey.',
    target: 'search',
    cta: 'Compare routes',
    status: { label: 'Live', tone: 'green' },
    span: '',
  },
  {
    key: 'management',
    icon: MapPin,
    title: 'Trip & itinerary management',
    description: 'Track segments, routes and status for every saved itinerary.',
    target: 'trips',
    cta: 'View trips',
    status: { label: 'Available', tone: 'green' },
    span: '',
  },
  {
    key: 'assistant',
    icon: Bot,
    title: 'AI travel assistance',
    description: 'A Gemini assistant that calls the real NitroStack MCP tools on your behalf.',
    target: 'assistant',
    cta: 'Ask the assistant',
    status: { label: 'Live', tone: 'green' },
    span: '',
  },
];

const DATA_LABELS: Array<{ label: string; tone: 'green' | 'indigo' | 'amber' | 'slate' | 'rose' | 'cyan'; text: string }> = [
  { label: 'LIVE', tone: 'green', text: 'Real provider data retrieved just now (flights, trains, buses).' },
  { label: 'INDICATIVE FARE', tone: 'cyan', text: 'Estimated fares from flight search — confirm on the provider site.' },
  { label: 'USER-APPROVED', tone: 'indigo', text: 'Itinerary changes you explicitly approved — not a booking.' },
  { label: 'DEMO', tone: 'amber', text: 'Clearly labelled example data used for demonstrations and tests.' },
  { label: 'PROVIDER UNAVAILABLE', tone: 'rose', text: 'A provider failed, is missing credentials, or has no code for the city — reported honestly.' },
  { label: 'NOT CONNECTED', tone: 'slate', text: 'No provider is linked (e.g. hotels & activities) — no fake data is shown.' },
];

/**
 * Featured destination photograph, bundled locally (src/assets) so the hero
 * never depends on a remote or temporary image URL.
 *
 * Subject: the Upper Lake (Bhojtal) in Bhopal, Madhya Pradesh.
 * Credit: "Bhopal, Madhya Pradesh, India" by Rishi Saxena, Unsplash
 * (https://unsplash.com/photos/2psNfdlCW74), free under the Unsplash License.
 */
const HERO_IMAGE = bhopalUpperLake;

/**
 * Graceful, self-contained fallback for the hero visual. Rendered only if the
 * photographic asset cannot load — a designed Indian travel scene instead of a
 * large empty gradient panel.
 */
function HeroFallbackScene() {
  return (
    <svg
      viewBox="0 0 400 240"
      preserveAspectRatio="xMidYMax slice"
      className="h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="tp-hero-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E0E7FF" />
          <stop offset="55%" stopColor="#FDF2F8" />
          <stop offset="100%" stopColor="#ECFEFF" />
        </linearGradient>
        <linearGradient id="tp-hero-far" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#A5B4FC" />
          <stop offset="100%" stopColor="#6366F1" />
        </linearGradient>
        <linearGradient id="tp-hero-near" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#5EEAD4" />
          <stop offset="100%" stopColor="#0F766E" />
        </linearGradient>
      </defs>
      <rect width="400" height="240" fill="url(#tp-hero-sky)" />
      <circle cx="312" cy="66" r="30" fill="#FDE68A" opacity="0.9" />
      <path d="M0 150 L64 104 L122 148 L188 92 L252 146 L318 106 L400 154 L400 240 L0 240 Z" fill="url(#tp-hero-far)" opacity="0.5" />
      {/* stone viaduct over the valley */}
      <path d="M28 186 H372" stroke="#0F766E" strokeWidth="3" opacity="0.55" />
      {[64, 124, 184, 244, 304].map((x) => (
        <path key={x} d={`M${x} 186 v30`} stroke="#0F766E" strokeWidth="3" opacity="0.4" />
      ))}
      {/* passenger train on the viaduct */}
      <g transform="translate(146 168)">
        <rect x="0" y="0" width="104" height="18" rx="6" fill="#14213D" />
        <rect x="6" y="5" width="14" height="8" rx="2" fill="#BAE6FD" />
        <rect x="26" y="5" width="14" height="8" rx="2" fill="#BAE6FD" />
        <rect x="46" y="5" width="14" height="8" rx="2" fill="#BAE6FD" />
        <rect x="66" y="5" width="14" height="8" rx="2" fill="#BAE6FD" />
        <rect x="88" y="3" width="10" height="12" rx="2" fill="#FDBA74" />
      </g>
      <path d="M0 196 C 66 160 150 214 232 188 C 312 162 356 208 400 184 L400 240 L0 240 Z" fill="url(#tp-hero-near)" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Small presentational helpers
// ---------------------------------------------------------------------------
function StatusPill({ status }: { status: FeatureStatus }) {
  const tones: Record<FeatureStatus['tone'], string> = {
    green: 'border-green-200 bg-green-50 text-green-700',
    indigo: 'border-indigo-200 bg-indigo-50 text-indigo-700',
    amber: 'border-amber-200 bg-amber-50 text-amber-700',
    slate: 'border-[#E2E8F0] bg-slate-100 text-[#475569]',
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${tones[status.tone]}`}>
      {status.label === 'Live' || status.label === 'Available' ? (
        <CheckCircle2 className="h-3 w-3" />
      ) : (
        <Info className="h-3 w-3" />
      )}
      {status.label}
    </span>
  );
}

function SectionHeading({
  eyebrow,
  title,
  description,
  align = 'left',
}: {
  eyebrow?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  align?: 'left' | 'center';
}) {
  return (
    <div className={align === 'center' ? 'mx-auto max-w-2xl text-center' : 'max-w-2xl'}>
      {eyebrow && (
        <div className="mb-3 flex items-center gap-2" style={{ justifyContent: align === 'center' ? 'center' : 'flex-start' }}>
          <span className="h-px w-6 bg-indigo-500/60" />
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-indigo-600">{eyebrow}</span>
        </div>
      )}
      <h2 className={`text-2xl font-extrabold tracking-tight sm:text-3xl ${INK}`}>{title}</h2>
      {description && <p className={`mt-3 text-sm leading-relaxed sm:text-base ${MUTED}`}>{description}</p>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Home page
// ---------------------------------------------------------------------------
export function HomePage({
  trips,
  onNavigate,
  onSearchLive,
}: {
  trips: Trip[];
  onNavigate: (tab: string) => void;
  onSearchLive: (prefill: HomeSearchPrefill) => void;
}) {
  const coverage = useMemo(() => getDatasetCoverage(), []);
  const realTripCount = trips.filter((t) => !t.isDemo).length;

  const [menuOpen, setMenuOpen] = useState(false);
  const [heroImgOk, setHeroImgOk] = useState(true);

  const [origin, setOrigin] = useState('Bengaluru');
  const [destination, setDestination] = useState('Goa');
  const [selectedOrigin, setSelectedOrigin] = useState<CitySuggestion | null>(findCityByName('Bengaluru') ?? null);
  const [selectedDestination, setSelectedDestination] = useState<CitySuggestion | null>(findCityByName('Goa') ?? null);
  const [date, setDate] = useState('2026-12-20');
  const [searchError, setSearchError] = useState<string | null>(null);

  const scrollToId = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleNav = (link: { target: string; kind: 'tab' | 'anchor' }) => {
    setMenuOpen(false);
    if (link.kind === 'tab') onNavigate(link.target);
    else scrollToId(link.target);
  };

  const applyExample = (from: string, to: string) => {
    setOrigin(from);
    setDestination(to);
    setSelectedOrigin(findCityByName(from) ?? null);
    setSelectedDestination(findCityByName(to) ?? null);
    setSearchError(null);
  };

  const swapCities = () => {
    setOrigin(destination);
    setDestination(origin);
    setSelectedOrigin(selectedDestination);
    setSelectedDestination(selectedOrigin);
  };

  /**
   * "Use Bhopal in trip search" — prefills the existing route search with
   * Bhopal as the destination and runs the same live SmartRoute comparison.
   */
  const useBhopalInSearch = () => {
    const currentOrigin = findCityByName(origin)?.name ?? '';
    const from = currentOrigin && currentOrigin !== 'Bhopal' ? currentOrigin : 'Delhi';
    setOrigin(from);
    setSelectedOrigin(findCityByName(from) ?? null);
    setDestination('Bhopal');
    setSelectedDestination(findCityByName('Bhopal') ?? null);
    setSearchError(null);
    onSearchLive({ origin: from, destination: 'Bhopal', date, auto: true });
  };

  const handleFindRoute = (e: React.FormEvent) => {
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

  const primaryBtn =
    'inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-[0_10px_24px_-12px_rgba(79,70,229,0.75)] transition hover:bg-indigo-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 cursor-pointer';
  const secondaryBtn =
    'inline-flex items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-5 py-3 text-sm font-semibold text-[#14213D] shadow-sm transition hover:border-indigo-200 hover:bg-indigo-50/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 cursor-pointer';

  return (
    <div className={`font-sans ${INK}`}>
      {/* ================= NAVBAR ================= */}
      <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-[#F8F9FC]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex items-center gap-2.5 cursor-pointer"
            aria-label="Yatra home"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <Compass className="h-5 w-5" />
            </span>
            <span className="text-left leading-tight">
              <span className={`block text-sm font-extrabold tracking-tight ${INK}`}>Yatra</span>
              <span className="block text-[11px] font-semibold text-indigo-600">SmartRoute</span>
            </span>
          </button>

          <nav aria-label="Home navigation" className="hidden items-center gap-1 lg:flex">
            {NAV_LINKS.map((link) => (
              <button
                key={link.label}
                type="button"
                onClick={() => handleNav(link)}
                className={`rounded-lg px-3 py-2 text-sm font-medium ${MUTED} transition hover:bg-white hover:text-[#14213D] cursor-pointer`}
              >
                {link.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('create-trip')}
              className="hidden items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 cursor-pointer sm:inline-flex"
            >
              <Sparkles className="h-4 w-4" />
              Get Started
            </button>
            <button
              type="button"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
              className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border ${BORDER} bg-white ${INK} lg:hidden cursor-pointer`}
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="border-t border-[#E2E8F0] bg-white px-4 py-3 lg:hidden">
            <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
              {NAV_LINKS.map((link) => (
                <button
                  key={link.label}
                  type="button"
                  onClick={() => handleNav(link)}
                  className={`rounded-lg px-3 py-2.5 text-left text-sm font-medium ${INK} transition hover:bg-slate-50 cursor-pointer`}
                >
                  {link.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onNavigate('create-trip');
                }}
                className="mt-1 inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white sm:hidden cursor-pointer"
              >
                <Sparkles className="h-4 w-4" />
                Get Started
              </button>
            </nav>
          </div>
        )}
      </header>

      <main>
        {/* ================= HERO ================= */}
        <section className="relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-indigo-200/40 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-32 -left-24 h-72 w-72 rounded-full bg-teal-200/40 blur-3xl"
          />

          <div className="relative mx-auto grid max-w-7xl gap-10 px-4 pt-12 pb-4 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-14 lg:pt-16">
            <div>
              <span className={`inline-flex items-center gap-2 rounded-full border ${BORDER} bg-white px-3 py-1 text-xs font-medium ${MUTED} shadow-sm`}>
                <span className="h-1.5 w-1.5 rounded-full bg-green-600" />
                When one route fails, find another way.
              </span>
              <h1 className="mt-5 text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-[3.5rem]">
                Your journey.
                <br />
                <span className="text-indigo-600">Not your limitations.</span>
              </h1>
              <p className={`mt-5 max-w-xl text-base leading-relaxed sm:text-lg ${MUTED}`}>
                Plans change. Yatra helps you find another way — comparing transport alternatives and
                rebuilding your journey when disruptions happen.
              </p>

              <div className="mt-7 flex flex-wrap gap-3">
                <button type="button" className={primaryBtn} onClick={() => onNavigate('create-trip')}>
                  Plan My Trip
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button type="button" className={secondaryBtn} onClick={() => scrollToId('smartroute')}>
                  Explore SmartRoute
                </button>
              </div>

              <p className={`mt-5 text-xs font-medium ${MUTED}`}>
                Live transport search · Multi-modal alternatives · You stay in control
              </p>
            </div>

            <div className={`relative ${SURFACE_CARD} p-2`}>
              <div className="relative h-[300px] overflow-hidden rounded-[1rem] sm:h-[400px]">
                {heroImgOk ? (
                  <img
                    src={HERO_IMAGE}
                    alt="The Upper Lake (Bhojtal) in Bhopal, Madhya Pradesh, under a bright sky"
                    className="absolute inset-0 h-full w-full object-cover object-[center_55%]"
                    loading="eager"
                    onError={() => setHeroImgOk(false)}
                  />
                ) : (
                  <HeroFallbackScene />
                )}
                {/* Readability overlay — light enough to keep the scene visible. */}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#14213D]/60 via-[#14213D]/5 to-transparent" />
                <div className="absolute inset-x-3 top-3">
                  <span className={`inline-flex max-w-full items-center gap-2 rounded-full bg-white/90 px-3 py-1.5 text-[11px] font-semibold shadow-sm backdrop-blur ${INK}`}>
                    <Compass className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
                    <span className="truncate">Plan any Indian journey</span>
                    <span className={`hidden font-medium sm:inline ${MUTED}`}>· Flights · Trains · Buses</span>
                  </span>
                </div>
                <div className="absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-between gap-2">
                  <span className={`rounded-full bg-white/95 px-3 py-1 text-[11px] font-semibold ${INK} shadow-sm`}>
                    Live transport search
                  </span>
                  <span className="rounded-full bg-[#14213D]/70 px-3 py-1 text-[11px] font-medium text-white">
                    India · flights, trains, buses
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================= ROUTE SEARCH PANEL ================= */}
        <section className="mx-auto max-w-7xl px-4 pt-4 pb-2 sm:px-6" aria-label="Route search">
          <div className={`${SURFACE_CARD} p-5 sm:p-6`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className={`flex items-center gap-2 text-lg font-bold ${INK}`}>
                  <Search className="h-5 w-5 text-indigo-600" />
                  Find your route
                </h2>
                <p className={`mt-0.5 text-xs ${MUTED}`}>
                  Any valid Indian city pair. Real provider results only — unavailable providers are labelled, never faked.
                </p>
              </div>
              <span className={`inline-flex items-center gap-1.5 rounded-full border ${BORDER} bg-slate-50 px-3 py-1 text-[11px] font-medium ${MUTED}`}>
                <BadgeCheck className="h-3.5 w-3.5 text-indigo-500" />
                NitroStack MCP · compare_transport_options
              </span>
            </div>

            <form onSubmit={handleFindRoute} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-end sm:gap-2">
                <div className="min-w-0">
                  <CityAutocomplete
                    variant="light"
                    label="From"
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
                </div>
                <button
                  type="button"
                  onClick={swapCities}
                  aria-label="Swap origin and destination"
                  className={`flex h-10 w-10 items-center justify-center justify-self-end rounded-xl border ${BORDER} bg-white ${MUTED} transition hover:border-indigo-200 hover:text-indigo-600 sm:mb-1 sm:justify-self-auto cursor-pointer`}
                >
                  <ArrowLeftRight className="h-4 w-4" />
                </button>
                <div className="min-w-0">
                  <CityAutocomplete
                    variant="light"
                    label="To"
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
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                <div className="min-w-0">
                  <label htmlFor="home-travel-date" className={`mb-1.5 block text-xs font-medium ${MUTED}`}>
                    Travel date
                  </label>
                  <div className="relative">
                    <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                    <input
                      id="home-travel-date"
                      type="date"
                      required
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className={`w-full rounded-xl border ${BORDER} bg-white py-2.5 pl-9 pr-3 text-sm ${INK} transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/25`}
                    />
                  </div>
                </div>
                <button type="submit" className={`${primaryBtn} w-full sm:w-auto`}>
                  <Search className="h-4 w-4" />
                  Find My Route
                </button>
              </div>

              {searchError && (
                <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">
                  {searchError}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <span className={`text-xs font-medium ${MUTED}`}>Try an example:</span>
                {EXAMPLE_ROUTES.map(([from, to]) => (
                  <button
                    key={`${from}-${to}`}
                    type="button"
                    onClick={() => applyExample(from, to)}
                    className={`inline-flex items-center gap-1 rounded-full border ${BORDER} bg-white px-3 py-1 text-xs font-medium ${INK} transition hover:border-indigo-200 hover:bg-indigo-50/60 cursor-pointer`}
                  >
                    {from}
                    <ArrowRight className="h-3 w-3 text-indigo-500" />
                    {to}
                  </button>
                ))}
              </div>
            </form>
          </div>
        </section>

        {/* ================= EXPLORE BHOPAL (FEATURED DESTINATION) ================= */}
        <section id="bhopal" className="mx-auto max-w-7xl scroll-mt-24 px-4 py-14 sm:px-6">
          <SectionHeading
            eyebrow="Featured destination"
            title="Explore Bhopal"
            description="Discover the city of lakes — from the calm waters of Bhojtal to the heart of Madhya Pradesh."
          />

          <div className="mt-8 grid gap-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-stretch">
            {/* Large destination photograph */}
            <div className={`relative overflow-hidden ${SURFACE_CARD} p-2`}>
              <div className="relative h-[260px] overflow-hidden rounded-[1rem] sm:h-[340px] lg:h-full lg:min-h-[420px]">
                <img
                  src={bhopalUpperLake}
                  alt="Sunlit view across the Upper Lake (Bhojtal) in Bhopal, Madhya Pradesh"
                  className="absolute inset-0 h-full w-full object-cover object-[center_58%]"
                  loading="lazy"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#14213D]/55 via-transparent to-transparent" />
                <div className="absolute inset-x-3 bottom-3 flex flex-wrap items-end justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-[11px] font-semibold text-[#14213D] shadow-sm">
                    <MapPin className="h-3.5 w-3.5 text-indigo-600" />
                    Bhopal, Madhya Pradesh
                  </span>
                  <a
                    href="https://unsplash.com/photos/2psNfdlCW74"
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-full bg-[#14213D]/65 px-3 py-1 text-[10px] font-medium text-white/90 backdrop-blur transition hover:bg-[#14213D]/80"
                  >
                    Photo: Rishi Saxena · Unsplash
                  </a>
                </div>
              </div>
            </div>

            {/* Real geographic map of Bhopal + working search call to action */}
            <div className={`flex flex-col ${SURFACE_CARD} p-6`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className={`text-sm font-bold ${INK}`}>Bhopal, Madhya Pradesh</div>
                  <div className={`text-[11px] ${MUTED}`}>City of lakes · India</div>
                </div>
                <span className={`inline-flex items-center gap-1 rounded-full border ${BORDER} bg-slate-50 px-2.5 py-1 text-[10px] font-medium ${MUTED}`}>
                  <Globe className="h-3 w-3 text-indigo-500" />
                  OpenStreetMap
                </span>
              </div>

              <div className="mt-4">
                <BhopalMap className="h-[300px] sm:h-[340px]" />
              </div>

              <p className={`mt-3 text-[11px] leading-relaxed ${MUTED}`}>
                Real OpenStreetMap coverage of Bhopal and the surrounding area — a geographic basemap
                only. It does not show transport routes, timetables or live availability.
              </p>

              <div className="mt-auto pt-5">
                <button type="button" className={`${primaryBtn} w-full`} onClick={useBhopalInSearch}>
                  <Search className="h-4 w-4" />
                  Use Bhopal in trip search
                </button>
                <p className={`mt-2 text-center text-[11px] ${MUTED}`}>
                  Opens SmartRoute with Bhopal as the destination.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ================= SMARTRoute RECOVERY ================= */}
        <section id="smartroute" className="mx-auto max-w-7xl scroll-mt-24 px-4 py-14 sm:px-6">
          <SectionHeading
            eyebrow="SmartRoute Recovery"
            title={
              <>
                Plans change.
                <br />
                Your journey doesn&apos;t have to end.
              </>
            }
            description="SmartRoute is the differentiator: when a leg fails, it analyses the impact, finds live alternatives and rebuilds your itinerary — but only after you approve."
          />

          {/* Horizontal timeline (desktop) / vertical (mobile) */}
          <div className="mt-8 grid gap-4 md:grid-cols-5">
            {RECOVERY_STEPS.map((step, i) => {
              const Icon = step.icon;
              return (
                <div key={step.title} className="relative">
                  <div className={`h-full rounded-2xl border ${BORDER} bg-white p-4`}>
                    <div className="flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className={`text-[11px] font-semibold ${MUTED}`}>Step {i + 1}</span>
                    </div>
                    <div className={`mt-3 text-sm font-semibold ${INK}`}>{step.title}</div>
                    <p className={`mt-1 text-xs leading-snug ${MUTED}`}>{step.detail}</p>
                  </div>
                  {i < RECOVERY_STEPS.length - 1 && (
                    <ArrowRight
                      aria-hidden="true"
                      className="absolute -right-3.5 top-1/2 hidden h-4 w-4 -translate-y-1/2 text-indigo-300 md:block"
                    />
                  )}
                </div>
              );
            })}
          </div>

          {/* Example recovery plan */}
          <div className={`mt-8 grid gap-6 ${SURFACE_CARD} p-6 lg:grid-cols-[1fr_1.1fr] lg:items-center`}>
            <div>
              <span className={`inline-flex items-center gap-2 rounded-full border ${BORDER} bg-slate-50 px-3 py-1 text-[11px] font-semibold ${MUTED}`}>
                <Info className="h-3.5 w-3.5 text-indigo-500" />
                Illustrative example — not a live result
              </span>
              <h3 className={`mt-4 text-xl font-bold ${INK}`}>Bengaluru → Goa, rerouted</h3>
              <p className={`mt-2 text-sm leading-relaxed ${MUTED}`}>
                A disrupted flight triggers a recovery plan. SmartRoute surfaces the alternatives that its
                connected providers actually return, then waits for your approval.
              </p>
              <div className="mt-5 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-medium text-rose-600">
                  <AlertTriangle className="h-4 w-4" />
                  Original flight delayed or cancelled
                </div>
                <div className="flex items-center gap-2 text-xs font-medium text-green-700">
                  <CheckCircle2 className="h-4 w-4" />
                  You approve a replacement plan
                </div>
                <div className={`flex items-center gap-2 text-xs ${MUTED}`}>
                  <ShieldCheck className="h-4 w-4 text-teal-600" />
                  No tickets are booked — you complete purchase on the provider site.
                </div>
              </div>
            </div>

            <div className="space-y-3">
              {RECOVERY_ALTERNATIVES.map((alt) => {
                const Icon = alt.icon;
                return (
                  <div key={alt.mode} className={`flex items-center gap-3 rounded-xl border ${BORDER} bg-white p-3`}>
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                      <Icon className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className={`text-sm font-semibold ${INK}`}>{alt.mode}</div>
                      <div className={`truncate text-[11px] ${MUTED}`}>{alt.provider}</div>
                    </div>
                    <span className={`shrink-0 rounded-full border ${BORDER} bg-slate-50 px-2.5 py-1 text-[10px] font-medium ${MUTED}`}>
                      {alt.note}
                    </span>
                  </div>
                );
              })}
              <button type="button" className={secondaryBtn + ' w-full'} onClick={() => onNavigate('recovery')}>
                Open Recovery Center
                <ArrowUpRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>

        {/* ================= TRANSPORT DISCOVERY ================= */}
        <section id="transport" className="scroll-mt-24 border-y border-[#E2E8F0] bg-white/60">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
            <SectionHeading
              eyebrow="Transport discovery"
              title={
                <>
                  One destination.
                  <br />
                  More ways to get there.
                </>
              }
              description="Flights, trains, buses and multi-modal combinations — resolved per provider, not from a single identifier."
            />

            <div className="mt-10 grid gap-6 lg:grid-cols-4">
              {TRANSPORT_MODES.map((mode, i) => {
                const Icon = mode.icon;
                return (
                  <div key={mode.title} className="relative">
                    <div className="flex items-center gap-3">
                      <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-indigo-100 bg-indigo-50 text-indigo-600">
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className={`text-3xl font-extrabold text-indigo-100`}>{String(i + 1).padStart(2, '0')}</span>
                    </div>
                    <h3 className={`mt-4 text-base font-bold ${INK}`}>{mode.title}</h3>
                    <p className={`mt-1 text-xs font-medium text-teal-700`}>{mode.provider}</p>
                    <p className={`mt-2 text-xs leading-snug ${MUTED}`}>{mode.note}</p>
                    {i < TRANSPORT_MODES.length - 1 && (
                      <svg aria-hidden="true" className="mt-5 hidden w-full lg:block" height="6" viewBox="0 0 120 6" preserveAspectRatio="none">
                        <line x1="0" y1="3" x2="120" y2="3" stroke="#C7D2FE" strokeWidth="2" className="tp-route-dash" />
                      </svg>
                    )}
                  </div>
                );
              })}
            </div>

            <p className={`mt-8 flex items-start gap-2 text-xs ${MUTED}`}>
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-500" />
              Hotels and activities providers are not connected — Yatra does not invent hotel prices or
              confirmations.
            </p>
          </div>
        </section>

        {/* ================= INDIA ROUTE COVERAGE ================= */}
        <section id="explore" className="mx-auto max-w-7xl scroll-mt-24 px-4 py-14 sm:px-6">
          <div className="grid gap-8">
            <div>
              <SectionHeading
                eyebrow="Route coverage"
                title="Explore India, city by city."
                description="Search any valid Indian city pair. Yatra checks connected providers and shows the transport options they actually return."
              />

              <div className="mt-7 grid grid-cols-2 gap-4 sm:grid-cols-4">
                {[
                  { icon: Database, value: coverage.totalCities, label: 'cities & towns' },
                  { icon: Plane, value: coverage.withVerifiedAirport, label: 'verified airports' },
                  { icon: Train, value: coverage.withVerifiedRailway, label: 'verified rail stations' },
                  { icon: Globe, value: coverage.statesCovered.length + coverage.unionTerritoriesCovered.length, label: 'states & UTs' },
                ].map((stat) => {
                  const Icon = stat.icon;
                  return (
                    <div key={stat.label} className={`rounded-2xl border ${BORDER} bg-white p-4`}>
                      <Icon className="h-4 w-4 text-indigo-500" />
                      <div className={`mt-2 text-2xl font-extrabold ${INK}`}>{stat.value}</div>
                      <div className={`mt-0.5 text-[11px] leading-tight ${MUTED}`}>{stat.label}</div>
                    </div>
                  );
                })}
              </div>

              <p className={`mt-5 max-w-3xl text-xs leading-relaxed ${MUTED}`}>
                These numbers describe the location dataset — not guaranteed provider service. Not every city has
                flights, a direct train, or buses, and no route has universal live coverage. Flight and train
                providers only receive verified codes; where none exists, they say so honestly.
              </p>

              <div className="mt-6">
                <span className={`text-xs font-medium ${MUTED}`}>Example routes (editable):</span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {EXAMPLE_ROUTES.map(([from, to]) => (
                    <button
                      key={`explore-${from}-${to}`}
                      type="button"
                      onClick={() => {
                        applyExample(from, to);
                        onSearchLive({
                          origin: findCityByName(from)?.name ?? from,
                          destination: findCityByName(to)?.name ?? to,
                          date,
                          auto: true,
                        });
                      }}
                      className={`inline-flex items-center gap-1 rounded-full border ${BORDER} bg-white px-3 py-1.5 text-xs font-medium ${INK} transition hover:border-indigo-200 hover:bg-indigo-50/60 cursor-pointer`}
                    >
                      <MapPin className="h-3 w-3 text-indigo-500" />
                      {from}
                      <ArrowRight className="h-3 w-3 text-[#94A3B8]" />
                      {to}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================= FEATURE SHOWCASE ================= */}
        <section id="features" className="scroll-mt-24 border-t border-[#E2E8F0] bg-white/60">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
            <SectionHeading
              eyebrow="Everything in Yatra"
              title="Built for journeys that don't go to plan."
              description="Each capability links to the real application. Nothing here is a mock-up."
            />

            <div className="mt-9 grid gap-4 sm:grid-cols-2">
              {FEATURES.map((f, idx) => {
                const Icon = f.icon;
                const featured = idx === 0;
                return (
                  <div
                    key={f.key}
                    className={`${f.span} ${
                      featured
                        ? 'rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50/70 to-white p-6'
                        : `rounded-2xl border ${BORDER} bg-white p-5`
                    } flex flex-col`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span
                        className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                          featured ? 'bg-indigo-600 text-white shadow-sm' : 'bg-indigo-50 text-indigo-600'
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      <StatusPill status={f.status} />
                    </div>
                    <h3 className={`mt-4 ${featured ? 'text-lg' : 'text-sm'} font-bold ${INK}`}>{f.title}</h3>
                    <p className={`mt-1.5 text-xs leading-relaxed ${MUTED}`}>{f.description}</p>
                    <button
                      type="button"
                      onClick={() => onNavigate(f.target)}
                      className={`mt-auto pt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 transition hover:text-indigo-500 cursor-pointer`}
                    >
                      {f.cta}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ================= DATA TRANSPARENCY ================= */}
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <SectionHeading
            eyebrow="Data transparency"
            title="Know exactly what you're looking at."
            description="Every result is labelled, so you always know what is live, what is yours, and what is an example."
          />

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {DATA_LABELS.map((row) => {
              const tones: Record<string, string> = {
                green: 'border-green-200 bg-green-50 text-green-700',
                indigo: 'border-indigo-200 bg-indigo-50 text-indigo-700',
                amber: 'border-amber-200 bg-amber-50 text-amber-700',
                slate: 'border-[#E2E8F0] bg-slate-100 text-[#475569]',
                rose: 'border-rose-200 bg-rose-50 text-rose-700',
                cyan: 'border-cyan-200 bg-cyan-50 text-cyan-700',
              };
              return (
                <div key={row.label} className={`rounded-2xl border ${BORDER} bg-white p-4`}>
                  <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${tones[row.tone]}`}>
                    {row.label}
                  </span>
                  <p className={`mt-2.5 text-xs leading-relaxed ${MUTED}`}>{row.text}</p>
                </div>
              );
            })}
          </div>

          <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-cyan-100 bg-cyan-50/60 p-4">
            <ExternalLink className="mt-0.5 h-4 w-4 shrink-0 text-cyan-700" />
            <p className="text-xs leading-relaxed text-cyan-900">
              Yatra does not sell tickets. Booking is completed on the external provider&apos;s website
              (airline, IRCTC, or bus operator) unless a real booking integration exists. Approving a recovery
              plan updates your itinerary — it does not confirm a ticket.
            </p>
          </div>
        </section>

        {/* ================= FINAL CTA ================= */}
        <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
          <div className="relative overflow-hidden rounded-3xl border border-[#E2E8F0] bg-[#14213D] px-6 py-12 text-center sm:px-12">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 left-1/2 h-64 w-64 -translate-x-1/2 rounded-full bg-indigo-500/20 blur-3xl"
            />
            <div className="relative mx-auto max-w-2xl">
              <h2 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                Your plans can change. Your journey can continue.
              </h2>
              <p className="mt-3 text-sm text-slate-300 sm:text-base">
                Start with a destination. Yatra will help you explore the way there.
                {realTripCount > 0 && ` You already have ${realTripCount} saved trip${realTripCount === 1 ? '' : 's'}.`}
              </p>
              <div className="mt-7 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('create-trip')}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-[#14213D] shadow-sm transition hover:bg-slate-100 cursor-pointer"
                >
                  <Sparkles className="h-4 w-4" />
                  Plan your trip
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ================= FOOTER ================= */}
      <footer className="border-t border-[#E2E8F0] bg-white">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
                <Compass className="h-5 w-5" />
              </span>
              <span className="text-sm font-extrabold tracking-tight text-[#14213D]">Yatra</span>
            </div>
            <p className={`mt-3 max-w-sm text-xs leading-relaxed ${MUTED}`}>
              Travel smarter. Adapt faster. Keep moving. Live transport search across India with human-in-the-loop
              recovery — you stay in control.
            </p>
          </div>

          <div>
            <h3 className={`text-xs font-semibold uppercase tracking-wider ${INK}`}>Product</h3>
            <ul className="mt-3 space-y-2 text-xs">
              {([
                ['SmartRoute', 'search'],
                ['Create a Trip', 'create-trip'],
                ['My Trips', 'trips'],
                ['Route Coverage', 'coverage'],
                ['Recovery Center', 'recovery'],
              ] as Array<[string, string]>).map(([label, tab]) => (
                <li key={tab}>
                  <button type="button" onClick={() => onNavigate(tab)} className={`${MUTED} transition hover:text-indigo-600 cursor-pointer`}>
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className={`text-xs font-semibold uppercase tracking-wider ${INK}`}>Tools</h3>
            <ul className="mt-3 space-y-2 text-xs">
              {([
                ['AI Assistant', 'assistant'],
                ['Budget Planner', 'budget'],
                ['Group Travel', 'collab'],
                ['Settings', 'settings'],
              ] as Array<[string, string]>).map(([label, tab]) => (
                <li key={tab}>
                  <button type="button" onClick={() => onNavigate(tab)} className={`${MUTED} transition hover:text-indigo-600 cursor-pointer`}>
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="border-t border-[#E2E8F0]">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-[11px] sm:px-6">
            <span className={MUTED}>When one route fails, find another way.</span>
            <span className={MUTED}>Yatra does not sell tickets · Prices shown by providers are indicative.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
