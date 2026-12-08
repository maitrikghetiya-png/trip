import { useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calendar,
  Clock,
  ExternalLink,
  FileText,
  Plus,
  Search,
  Ticket,
  Trash2,
} from 'lucide-react';
import { buildExternalBookingUrl } from '@trippivot/shared';
import type { TransportMode, Trip } from '../types/domain';
import { Badge, Button, Card, Input, Modal, Select } from '../components/ui/primitives';
import { ModeIcon, formatDuration } from '../components/widgets/ModeIcon';
import { RouteMap } from '../components/widgets/RouteMap';

export function dataStatusBadge(seg: { isDemo?: boolean; status?: string }) {
  if (seg.isDemo) {
    return { tone: 'amber' as const, label: 'DEMO DATA' };
  }
  return { tone: 'emerald' as const, label: 'LIVE' };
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-white">Trip Details & Itinerary</h2>
          <p className="text-xs text-slate-400">
            Timeline, multi-modal route map, lodging & activities, travel documents, and itinerary editing.
          </p>
        </div>
        <Button onClick={onOpenCreateTrip}>
          <Plus className="h-4 w-4" />
          Create Trip
        </Button>
      </div>

      {/* Trip Selector Pills — real trips first, demo/example trips clearly separated */}
      <div className="space-y-3">
        {realTrips.length > 0 && (
          <div>
            <div className="text-[11px] uppercase tracking-wider text-slate-500 mb-1.5">My Trips</div>
            <div className="flex flex-wrap gap-2">
              {realTrips.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectTrip(t.id)}
                  className={`rounded-xl border px-3.5 py-2 text-sm font-medium transition cursor-pointer ${
                    activeTrip?.id === t.id
                      ? 'border-indigo-500 bg-indigo-600/20 text-white'
                      : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700'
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
            <div className="text-[11px] uppercase tracking-wider text-amber-500/80 mb-1.5">
              Demo / Example Trips
            </div>
            <div className="flex flex-wrap gap-2">
              {demoTrips.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectTrip(t.id)}
                  className={`rounded-xl border px-3.5 py-2 text-sm font-medium transition cursor-pointer ${
                    activeTrip?.id === t.id
                      ? 'border-amber-500 bg-amber-600/20 text-white'
                      : 'border-slate-800 bg-slate-900 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  {t.title}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {!activeTrip ? (
        <Card className="text-center py-10 text-slate-400">
          Select or create a trip to view its details.
        </Card>
      ) : (
        <>
          {/* Route Map */}
          <RouteMap segments={activeTrip.segments} />

          {/* Itinerary Timeline & Transport Details */}
          <Card className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg font-semibold text-white">{activeTrip.title}</h3>
                  <Badge
                    tone={
                      activeTrip.status === 'disrupted'
                        ? 'rose'
                        : activeTrip.status === 'recovered'
                          ? 'emerald'
                          : 'indigo'
                    }
                  >
                    {activeTrip.status}
                  </Badge>
                  {activeTrip.isDemo && <Badge tone="amber">DEMO DATA</Badge>}
                </div>
                <p className="text-xs text-slate-400 mt-1 flex items-center gap-2">
                  <Calendar className="h-3.5 w-3.5" />
                  {activeTrip.origin} → {activeTrip.destination} · {activeTrip.startDate} to{' '}
                  {activeTrip.endDate} · Budget ${activeTrip.budgetUsd}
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
            </div>

            {activeTrip.segments.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-sm text-slate-400 space-y-4">
                <p>
                  No transport segments for <strong className="text-slate-200">{activeTrip.title}</strong> yet.
                  TripPivot shows an honest empty state — segments from other trips are never copied here.
                </p>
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
              </div>
            ) : (
              <div className="space-y-3">
                {activeTrip.segments.map((seg, idx) => {
                  const ds = dataStatusBadge(seg);
                  return (
                  <div
                    key={seg.id}
                    className={`rounded-xl border p-4 flex flex-wrap items-center justify-between gap-4 ${
                      seg.status === 'cancelled' || seg.status === 'missed_connection'
                        ? 'border-rose-500/40 bg-rose-950/20'
                        : seg.status === 'recovered'
                          ? 'border-emerald-500/40 bg-emerald-950/20'
                          : 'border-slate-800 bg-slate-950/60'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-indigo-300">
                        <ModeIcon mode={seg.mode} className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs text-slate-500 font-mono">Leg #{idx + 1}</span>
                          <span className="font-semibold text-white">
                            {seg.origin} → {seg.destination}
                          </span>
                          <Badge
                            tone={
                              seg.status === 'cancelled' || seg.status === 'missed_connection'
                                ? 'rose'
                                : seg.status === 'recovered'
                                  ? 'emerald'
                                  : 'slate'
                            }
                          >
                            {seg.status.replace('_', ' ')}
                          </Badge>
                          <Badge tone={ds.tone}>{ds.label}</Badge>
                        </div>
                        <div className="text-xs text-slate-400 mt-1">
                          {seg.provider} ({seg.carrierCode}) · {formatDuration(seg.durationMinutes)}
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300 mt-1.5">
                          <span><Clock className="h-3.5 w-3.5" /> {new Date(seg.departureTime).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                          <span className="text-slate-500">→</span>
                          <span><Clock className="h-3.5 w-3.5" /> {new Date(seg.arrivalTime).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                          <span>
                            ${seg.costUsd}
                            {seg.isDemo ? ' (indicative)' : ''}
                          </span>
                          {seg.bookingRef && <span>· Ref: {seg.bookingRef}</span>}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {(() => {
                        const booking = buildExternalBookingUrl({
                          transportType: seg.mode,
                          originCity: seg.origin,
                          destinationCity: seg.destination,
                          travelDate: seg.departureTime.slice(0, 10) || activeTrip.startDate,
                          journeyType: 'one-way',
                        });
                        return (
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() =>
                              window.open(booking.searchUrl, '_blank', 'noopener,noreferrer')
                            }
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            Continue to Booking Website ({booking.providerName})
                          </Button>
                        );
                      })()}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onSimulateSegmentDisruption(activeTrip.id, seg.id)}
                      >
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                        Simulate Disruption
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label="Remove segment"
                        onClick={() => onRemoveSegment(activeTrip.id, seg.id)}
                      >
                        <Trash2 className="h-4 w-4 text-slate-400 hover:text-rose-400" />
                      </Button>
                    </div>
                  </div>
                );
                })}
              </div>
            )}
          </Card>

          {/* Hotel & Activities + Trip Documents (side by side) */}
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Hotel & Activities — real trips show an explicit "not connected" state;
                demo content is only shown, and clearly labelled, for demo trips. */}
            <Card className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-white flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-indigo-400" /> Hotels & Activities
                </h3>
                <Badge tone={activeTrip.isDemo ? 'amber' : 'slate'}>
                  {activeTrip.isDemo ? 'DEMO EXAMPLE' : 'NOT CONNECTED'}
                </Badge>
              </div>
              {activeTrip.isDemo ? (
                <div className="space-y-2.5 text-sm">
                  <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 flex justify-between items-center">
                    <div>
                      <div className="font-medium text-white">{activeTrip.destination} Central Stay</div>
                      <div className="text-xs text-slate-400">
                        Example listing · Check-in {activeTrip.startDate}
                      </div>
                    </div>
                    <Badge tone="amber">Demo</Badge>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 flex justify-between items-center">
                    <div>
                      <div className="font-medium text-white">Partner Workshop & City Transfer</div>
                      <div className="text-xs text-slate-400">
                        Example activity · {activeTrip.destination} · {activeTrip.endDate}
                      </div>
                    </div>
                    <Badge tone="amber">Demo</Badge>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Demo example only — not a real hotel or activity booking.
                  </p>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-700 p-6 text-center">
                  <div className="text-sm font-medium text-slate-300">No live data available</div>
                  <p className="mt-1 text-xs text-slate-500">
                    No hotel or activity provider is connected. TripPivot does not invent hotel
                    prices, availability, or confirmations.
                  </p>
                </div>
              )}
            </Card>

            <Card className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-white flex items-center gap-2">
                  <FileText className="h-4 w-4 text-cyan-400" /> Trip Documents
                </h3>
                {activeTrip.isDemo ? <Badge tone="amber">DEMO PASSES</Badge> : null}
              </div>
              <div className="space-y-2.5">
                {activeTrip.segments.length === 0 ? (
                  <div className="text-xs text-slate-400 py-4">
                    Documents appear here once transport legs are added.
                  </div>
                ) : (
                  activeTrip.segments.map((seg) => (
                    <div
                      key={seg.id}
                      className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 flex items-center justify-between"
                    >
                      <div className="flex items-center gap-2.5">
                        <Ticket className="h-4 w-4 text-indigo-400" />
                        <div>
                          <div className="text-sm font-medium text-white">
                            {seg.carrierCode} E-Ticket ({seg.origin} → {seg.destination})
                          </div>
                          <div className="text-xs text-slate-400">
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
              <label className="block text-xs text-slate-400 mb-1">Mode</label>
              <Select value={mode} onChange={(e) => setMode(e.target.value as TransportMode)}>
                <option value="flight">Flight</option>
                <option value="train">Train</option>
                <option value="bus">Bus</option>
                <option value="mixed">Mixed</option>
              </Select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Carrier Code</label>
              <Input required value={carrierCode} onChange={(e) => setCarrierCode(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Provider</label>
            <Input
              required
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              placeholder="e.g. IndiGo / Indian Railways / BusPlease"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Origin</label>
              <Input
                required
                value={segOrigin}
                onChange={(e) => setSegOrigin(e.target.value)}
                placeholder={activeTrip?.origin ?? 'Origin'}
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Destination</label>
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
              <label className="block text-xs text-slate-400 mb-1">Duration (mins)</label>
              <Input
                type="number"
                required
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Cost (USD)</label>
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
              {submitting ? 'Adding...' : 'Add Segment'}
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
            <div className="rounded-xl border border-slate-700 bg-slate-950 p-4 space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-400">Reference</span>
                <span className="font-mono font-bold text-indigo-300">{docModal.ref}</span>
              </div>
              <div className="text-slate-200 text-xs">{docModal.detail}</div>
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
