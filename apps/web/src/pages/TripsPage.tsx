import { useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calendar,
  Clock,
  ExternalLink,
  FileText,
  Map as MapIcon,
  Plus,
  Search,
  Ticket,
  Trash2,
} from 'lucide-react';
import { buildExternalBookingUrl } from '@trippivot/shared';
import type { TransportMode, Trip } from '../types/domain';
import { Badge, Button, Card, EmptyState, Input, Modal, PageHeader, Select } from '../components/ui/primitives';
import { ModeIcon, formatDuration } from '../components/widgets/ModeIcon';
import { RouteMap } from '../components/widgets/RouteMap';

export function dataStatusBadge(seg: { isDemo?: boolean; status?: string }) {
  if (seg.isDemo) {
    return { tone: 'amber' as const, label: 'DEMO DATA' };
  }
  return { tone: 'emerald' as const, label: 'LIVE' };
}

function statusBadgeTone(status: string) {
  if (status === 'cancelled' || status === 'missed_connection') return 'rose' as const;
  if (status === 'recovered') return 'emerald' as const;
  return 'slate' as const;
}

export function TripsPage({
  trips,
  activeTrip,
  onSelectTrip,
  onOpenCreateTrip,
  onSearchLiveTransport,
  onAddSegment,
  onRemoveSegment,
  onSimulateSegmentDisruption,
}: {
  trips: Trip[];
  activeTrip?: Trip;
  onSelectTrip: (id: string) => void;
  onOpenCreateTrip: () => void;
  onSearchLiveTransport: () => void;
  onAddSegment: (
    tripId: string,
    input: {
      mode: TransportMode;
      provider: string;
      carrierCode: string;
      origin: string;
      destination: string;
      departureTime: string;
      arrivalTime: string;
      durationMinutes: number;
      costUsd: number;
    }
  ) => Promise<void>;
  onRemoveSegment: (tripId: string, segmentId: string) => Promise<void>;
  onSimulateSegmentDisruption: (tripId: string, segmentId: string) => Promise<void>;
}) {
  const [segOpen, setSegOpen] = useState(false);
  const [docModal, setDocModal] = useState<{ title: string; ref: string; detail: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Add Segment Form
  const [mode, setMode] = useState<TransportMode>('train');
  const [provider, setProvider] = useState('');
  const [carrierCode, setCarrierCode] = useState('');
  const [segOrigin, setSegOrigin] = useState('');
  const [segDest, setSegDest] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('120');
  const [costUsd, setCostUsd] = useState('80');

  const realTrips = trips.filter((t) => !t.isDemo);
  const demoTrips = trips.filter((t) => t.isDemo);

  const handleAddSegment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTrip) return;
    setSubmitting(true);
    try {
      const dur = Number(durationMinutes) || 120;
      const dep = `${activeTrip.startDate}T09:00:00Z`;
      const arr = new Date(new Date(dep).getTime() + dur * 60_000).toISOString();
      await onAddSegment(activeTrip.id, {
        mode,
        provider: provider.trim() || 'User-entered segment',
        carrierCode: carrierCode.trim() || '—',
        origin: segOrigin.trim() || activeTrip.origin,
        destination: segDest.trim() || activeTrip.destination,
        departureTime: dep,
        arrivalTime: arr,
        durationMinutes: dur,
        costUsd: Number(costUsd) || 0,
      });
      setSegOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Itinerary"
        title="Trip Details"
        description="Timeline, multi-modal route map, lodging & activities, travel documents, and itinerary editing."
        icon={MapIcon}
        actions={
          <Button onClick={onOpenCreateTrip}>
            <Plus className="h-4 w-4" />
            Create Trip
          </Button>
        }
      />

      {/* Trip Selector Pills — real trips first, demo/example trips clearly separated */}
      {(realTrips.length > 0 || demoTrips.length > 0) && (
        <div className="space-y-3">
          {realTrips.length > 0 && (
            <div>
              <div className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-ink-400">
                My Trips
              </div>
              <div className="flex flex-wrap gap-2">
                {realTrips.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onSelectTrip(t.id)}
                    className={`rounded-xl border px-3.5 py-2 text-sm font-semibold transition-colors cursor-pointer ${
                      activeTrip?.id === t.id
                        ? 'border-brand-400 bg-brand-50 text-brand-700'
                        : 'border-ink-200 bg-white text-ink-500 hover:border-brand-200 hover:text-ink-900'
                    }`}
                  >
                    {t.title}
                  </button>
                ))}
              </div>
            </div>
          )}
          {demoTrips.length > 0 && (
            <div>
              <div className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-amber-600">
                Demo / Example Trips
              </div>
              <div className="flex flex-wrap gap-2">
                {demoTrips.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onSelectTrip(t.id)}
                    className={`rounded-xl border px-3.5 py-2 text-sm font-semibold transition-colors cursor-pointer ${
                      activeTrip?.id === t.id
                        ? 'border-amber-400 bg-amber-50 text-amber-700'
                        : 'border-ink-200 bg-white text-ink-500 hover:border-amber-200 hover:text-ink-900'
                    }`}
                  >
                    {t.title}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {!activeTrip ? (
        <EmptyState
          icon={MapIcon}
          title="No trip selected"
          description="Select or create a trip to view its itinerary, route map and travel documents."
          action={
            <Button onClick={onOpenCreateTrip}>
              <Plus className="h-4 w-4" />
              Create Trip
            </Button>
          }
        />
      ) : (
        <>
          {/* Trip summary header */}
          <Card className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg font-extrabold tracking-[-0.01em] text-ink-900">{activeTrip.title}</h3>
                <Badge
                  tone={
                    activeTrip.status === 'disrupted'
                      ? 'rose'
                      : activeTrip.status === 'recovered'
                        ? 'emerald'
                        : 'brand'
                  }
                >
                  {activeTrip.status}
                </Badge>
                {activeTrip.isDemo && <Badge tone="amber">DEMO DATA</Badge>}
              </div>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-500">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" />
                  {activeTrip.startDate} → {activeTrip.endDate}
                </span>
                <span className="text-ink-300">·</span>
                <span className="font-semibold text-ink-700">
                  {activeTrip.origin} → {activeTrip.destination}
                </span>
                <span className="text-ink-300">·</span>
                <span>
                  Budget <span className="font-semibold text-ink-700">${activeTrip.budgetUsd}</span>
                </span>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="primary" onClick={onSearchLiveTransport}>
                <Search className="h-3.5 w-3.5" />
                Search Live Transport
              </Button>
              <Button size="sm" variant="outline" onClick={() => setSegOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                Edit / Add Segment
              </Button>
            </div>
          </Card>

          {/* Route Map */}
          <RouteMap segments={activeTrip.segments} />

          {/* Itinerary Timeline */}
          <Card className="space-y-5">
            <div className="flex items-center justify-between border-b border-ink-200/70 pb-3">
              <h3 className="flex items-center gap-2 text-base font-bold text-ink-900">
                <Clock className="h-4 w-4 text-brand-600" />
                Journey Timeline
              </h3>
              <span className="text-[11px] font-medium text-ink-400">
                {activeTrip.segments.length} leg{activeTrip.segments.length === 1 ? '' : 's'}
              </span>
            </div>

            {activeTrip.segments.length === 0 ? (
              <EmptyState
                icon={Search}
                title="No transport segments yet"
                description={`Yasta shows an honest empty state for "${activeTrip.title}" — segments from other trips are never copied here.`}
                action={
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <Button size="sm" variant="primary" onClick={onSearchLiveTransport}>
                      <Search className="h-3.5 w-3.5" />
                      Search live transport ({activeTrip.origin} → {activeTrip.destination})
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setSegOpen(true)}>
                      <Plus className="h-3.5 w-3.5" />
                      Add Segment Manually
                    </Button>
                  </div>
                }
              />
            ) : (
              <ol className="relative space-y-4">
                {/* vertical timeline rail */}
                <span
                  aria-hidden="true"
                  className="absolute bottom-3 left-[19px] top-3 w-px bg-gradient-to-b from-brand-200 via-ink-200 to-ink-200"
                />
                {activeTrip.segments.map((seg, idx) => {
                  const ds = dataStatusBadge(seg);
                  const disrupted = seg.status === 'cancelled' || seg.status === 'missed_connection';
                  const booking = buildExternalBookingUrl({
                    transportType: seg.mode,
                    originCity: seg.origin,
                    destinationCity: seg.destination,
                    travelDate: seg.departureTime.slice(0, 10) || activeTrip.startDate,
                    journeyType: 'one-way',
                  });
                  return (
                    <li key={seg.id} className="relative flex gap-4">
                      {/* node */}
                      <span
                        className={`relative z-10 mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 bg-white ${
                          disrupted
                            ? 'border-rose-300 text-rose-600'
                            : seg.status === 'recovered'
                              ? 'border-emerald-300 text-emerald-600'
                              : 'border-brand-200 text-brand-600'
                        }`}
                      >
                        <ModeIcon mode={seg.mode} className="h-4 w-4" />
                      </span>

                      <div
                        className={`min-w-0 flex-1 rounded-2xl border p-4 transition-colors ${
                          disrupted
                            ? 'border-rose-200 bg-rose-50/60'
                            : seg.status === 'recovered'
                              ? 'border-emerald-200 bg-emerald-50/50'
                              : 'border-ink-200/80 bg-white'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-[11px] text-ink-400">Leg #{idx + 1}</span>
                              <span className="font-bold text-ink-900">
                                {seg.origin} → {seg.destination}
                              </span>
                              <Badge tone={statusBadgeTone(seg.status)}>
                                {seg.status.replace('_', ' ')}
                              </Badge>
                              <Badge tone={ds.tone}>{ds.label}</Badge>
                            </div>
                            <div className="mt-1 text-xs text-ink-500">
                              {seg.provider} ({seg.carrierCode}) · {formatDuration(seg.durationMinutes)}
                            </div>
                            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-500">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="h-3.5 w-3.5 text-ink-400" />
                                {new Date(seg.departureTime).toLocaleString([], {
                                  month: 'short',
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                              <span className="text-ink-300">→</span>
                              <span className="inline-flex items-center gap-1">
                                <Clock className="h-3.5 w-3.5 text-ink-400" />
                                {new Date(seg.arrivalTime).toLocaleString([], {
                                  month: 'short',
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                              <span className="font-semibold text-ink-700">
                                ${seg.costUsd}
                                {seg.isDemo ? ' (indicative)' : ''}
                              </span>
                              {seg.bookingRef && <span className="text-ink-400">· Ref: {seg.bookingRef}</span>}
                            </div>
                          </div>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-ink-200/60 pt-3">
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => window.open(booking.searchUrl, '_blank', 'noopener,noreferrer')}
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            Continue to Booking Website ({booking.providerName})
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => onSimulateSegmentDisruption(activeTrip.id, seg.id)}
                          >
                            <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                            Simulate Disruption
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label="Remove segment"
                            className="ml-auto"
                            onClick={() => onRemoveSegment(activeTrip.id, seg.id)}
                          >
                            <Trash2 className="h-4 w-4 text-ink-400 hover:text-rose-600" />
                          </Button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </Card>

          {/* Hotel & Activities + Trip Documents (side by side) */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-base font-bold text-ink-900">
                  <Building2 className="h-4 w-4 text-brand-600" /> Hotels & Activities
                </h3>
                <Badge tone={activeTrip.isDemo ? 'amber' : 'slate'}>
                  {activeTrip.isDemo ? 'DEMO EXAMPLE' : 'NOT CONNECTED'}
                </Badge>
              </div>
              {activeTrip.isDemo ? (
                <div className="space-y-2.5 text-sm">
                  <div className="flex items-center justify-between rounded-xl border border-ink-200 bg-ink-50 p-3">
                    <div>
                      <div className="font-semibold text-ink-900">{activeTrip.destination} Central Stay</div>
                      <div className="text-xs text-ink-500">
                        Example listing · Check-in {activeTrip.startDate}
                      </div>
                    </div>
                    <Badge tone="amber">Demo</Badge>
                  </div>
                  <div className="flex items-center justify-between rounded-xl border border-ink-200 bg-ink-50 p-3">
                    <div>
                      <div className="font-semibold text-ink-900">Partner Workshop & City Transfer</div>
                      <div className="text-xs text-ink-500">
                        Example activity · {activeTrip.destination} · {activeTrip.endDate}
                      </div>
                    </div>
                    <Badge tone="amber">Demo</Badge>
                  </div>
                  <p className="text-[11px] text-ink-400">
                    Demo example only — not a real hotel or activity booking.
                  </p>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-ink-200 p-6 text-center">
                  <div className="text-sm font-semibold text-ink-600">No live data available</div>
                  <p className="mt-1 text-xs text-ink-400">
                    No hotel or activity provider is connected. Yasta does not invent hotel prices,
                    availability, or confirmations.
                  </p>
                </div>
              )}
            </Card>

            <Card className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-base font-bold text-ink-900">
                  <FileText className="h-4 w-4 text-cyan-600" /> Trip Documents
                </h3>
                {activeTrip.isDemo ? <Badge tone="amber">DEMO PASSES</Badge> : null}
              </div>
              <div className="space-y-2.5">
                {activeTrip.segments.length === 0 ? (
                  <div className="py-4 text-xs text-ink-500">
                    Documents appear here once transport legs are added.
                  </div>
                ) : (
                  activeTrip.segments.map((seg) => (
                    <div
                      key={seg.id}
                      className="flex items-center justify-between rounded-xl border border-ink-200 bg-ink-50 p-3"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Ticket className="h-4 w-4 shrink-0 text-brand-600" />
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-ink-900">
                            {seg.carrierCode} E-Ticket ({seg.origin} → {seg.destination})
                          </div>
                          <div className="text-xs text-ink-500">
                            Ref: {seg.bookingRef || (seg.isDemo ? 'DEMO-PASS' : '—')}
                          </div>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setDocModal({
                            title: `${seg.carrierCode} — ${seg.provider}`,
                            ref: seg.bookingRef || (seg.isDemo ? 'DEMO-PASS' : '—'),
                            detail: `${seg.origin} → ${seg.destination} · Departure ${seg.departureTime} · Status: ${seg.status}`,
                          })
                        }
                      >
                        View Pass
                      </Button>
                    </div>
                  ))
                )}
              </div>
            </Card>
          </div>
        </>
      )}

      {/* Add Segment Modal */}
      <Modal
        open={segOpen}
        onOpenChange={setSegOpen}
        title="Add Transport Segment"
        description="Add a flight, train, bus, or mixed leg to the active trip."
      >
        <form onSubmit={handleAddSegment} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink-600">Mode</label>
              <Select value={mode} onChange={(e) => setMode(e.target.value as TransportMode)}>
                <option value="flight">Flight</option>
                <option value="train">Train</option>
                <option value="bus">Bus</option>
                <option value="mixed">Mixed</option>
              </Select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink-600">Carrier Code</label>
              <Input required value={carrierCode} onChange={(e) => setCarrierCode(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-ink-600">Provider</label>
            <Input
              required
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              placeholder="e.g. IndiGo / Indian Railways / BusPlease"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink-600">Origin</label>
              <Input
                required
                value={segOrigin}
                onChange={(e) => setSegOrigin(e.target.value)}
                placeholder={activeTrip?.origin ?? 'Origin'}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink-600">Destination</label>
              <Input
                required
                value={segDest}
                onChange={(e) => setSegDest(e.target.value)}
                placeholder={activeTrip?.destination ?? 'Destination'}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink-600">Duration (mins)</label>
              <Input
                type="number"
                required
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink-600">Cost (USD)</label>
              <Input
                type="number"
                required
                value={costUsd}
                onChange={(e) => setCostUsd(e.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setSegOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Adding…' : 'Add Segment'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Document Preview Modal */}
      <Modal
        open={Boolean(docModal)}
        onOpenChange={(open) => !open && setDocModal(null)}
        title={docModal?.title ?? 'Travel Document'}
        description="Itinerary segment reference — not a confirmed booking."
      >
        {docModal && (
          <div className="space-y-3 text-sm">
            <div className="space-y-2 rounded-xl border border-ink-200 bg-ink-50 p-4">
              <div className="flex justify-between">
                <span className="text-ink-500">Reference</span>
                <span className="font-mono font-bold text-brand-600">{docModal.ref}</span>
              </div>
              <div className="text-xs text-ink-800">{docModal.detail}</div>
            </div>
            <div className="flex justify-end">
              <Button onClick={() => setDocModal(null)}>Close</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
