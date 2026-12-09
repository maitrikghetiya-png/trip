import { useMemo, useState } from 'react';
import {
  Clock,
  DollarSign,
  ExternalLink,
  Leaf,
  PlusCircle,
  SearchX,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { buildExternalBookingUrl } from '@trippivot/shared';
import type { RouteComparisonPayload, TransportMode, TransportOption } from '../../types/domain';
import { Badge, Button, Card, EmptyState } from '../ui/primitives';
import { ModeIcon, formatDuration } from './ModeIcon';

export function RouteComparisonWidget({
  payload,
  onSelectOption,
  addingOptionId,
}: {
  payload: RouteComparisonPayload;
  onSelectOption?: (option: TransportOption) => void;
  addingOptionId?: string | null;
}) {
  const [sortBy, setSortBy] = useState<'recommended' | 'fastest' | 'cheapest' | 'eco'>('recommended');
  const [modeFilter, setModeFilter] = useState<TransportMode | 'all'>('all');

  const filteredAndSorted = useMemo(() => {
    const base =
      modeFilter === 'all'
        ? payload.options
        : payload.options.filter((o) => o.mode === modeFilter);

    return [...base].sort((a, b) => {
      if (sortBy === 'fastest') return a.totalDurationMinutes - b.totalDurationMinutes;
      if (sortBy === 'cheapest') return a.totalCostUsd - b.totalCostUsd;
      if (sortBy === 'eco') return a.co2Kg - b.co2Kg;
      if (a.id === payload.recommendedOptionId) return -1;
      if (b.id === payload.recommendedOptionId) return 1;
      return b.reliabilityScore - a.reliabilityScore;
    });
  }, [payload, sortBy, modeFilter]);

  return (
    <Card className="border-brand-200/60 bg-white">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-ink-100 pb-4 mb-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="brand">MCP Widget · route-comparison</Badge>
            <Badge tone={payload.isDemo ? 'amber' : 'emerald'}>
              {payload.isDemo ? 'TEST / DEMO' : 'LIVE PROVIDERS'}
            </Badge>
          </div>
          <h3 className="mt-2 text-lg font-semibold tracking-[-0.01em] text-ink-900">
            {payload.origin} → {payload.destination}
          </h3>
          <p className="mt-0.5 text-xs leading-relaxed text-ink-500">{payload.demoNotice}</p>
          {payload.providerStatuses && payload.providerStatuses.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {payload.providerStatuses.map((ps) => (
                <span
                  key={`${ps.mode}-${ps.source}`}
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                    ps.status === 'LIVE'
                      ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border border-rose-200 bg-rose-50 text-rose-700'
                  }`}
                >
                  {ps.source}: {ps.status} ({ps.count})
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'flight', 'train', 'bus', 'mixed'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setModeFilter(m)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium capitalize transition cursor-pointer ${
                modeFilter === m
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'bg-ink-100 text-ink-500 hover:bg-ink-200 hover:text-ink-700'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-4">
        <span className="mr-1 text-xs font-medium text-ink-500">Sort by:</span>
        {(
          [
            ['recommended', 'Recommended'],
            ['fastest', 'Fastest'],
            ['cheapest', 'Cheapest'],
            ['eco', 'Lowest CO2'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setSortBy(key)}
            className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition cursor-pointer ${
              sortBy === key
                ? 'border-cyan-200 bg-cyan-50 text-cyan-700'
                : 'border-transparent bg-ink-100 text-ink-500 hover:bg-ink-200 hover:text-ink-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {filteredAndSorted.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="No routes match this filter"
          description="Try a different transport mode to see the available recovery options."
        />
      ) : (
        <div className="grid gap-3">
          {filteredAndSorted.map((opt) => {
            const isRec = opt.id === payload.recommendedOptionId;
            const isFastest = opt.id === payload.fastestOptionId;
            const isCheapest = opt.id === payload.cheapestOptionId;
            const isEco = opt.id === payload.lowestEmissionOptionId;
            const booking = buildExternalBookingUrl({
              transportType: opt.mode,
              originCity: payload.origin,
              destinationCity: payload.destination,
              travelDate: payload.date,
              selectedOption: opt,
              journeyType: 'one-way',
            });

            return (
              <div
                key={opt.id}
                className={`yasta-rise relative overflow-hidden rounded-2xl border p-4 transition ${
                  isRec
                    ? 'border-brand-300 bg-brand-50/50 ring-1 ring-brand-200/70'
                    : 'border-ink-200/70 bg-white hover:border-ink-300 hover:bg-ink-50/40'
                }`}
              >
                {isRec && (
                  <span className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-brand-400 to-brand-600" />
                )}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border ${
                          isRec
                            ? 'border-brand-200 bg-brand-100 text-brand-700'
                            : 'border-ink-200 bg-ink-50 text-ink-600'
                        }`}
                      >
                        <ModeIcon mode={opt.mode} className="h-4 w-4" />
                      </span>
                      <span className="font-semibold text-ink-900">{opt.title}</span>
                      {isRec && (
                        <Badge tone="brand">
                          <Sparkles className="h-3 w-3" /> Recommended
                        </Badge>
                      )}
                      {isFastest && <Badge tone="cyan">Fastest</Badge>}
                      {isCheapest && <Badge tone="emerald">Best Price</Badge>}
                      {isEco && <Badge tone="emerald">Lowest CO2</Badge>}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-0.5 text-xs text-ink-500">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-ink-400" />
                        {formatDuration(opt.totalDurationMinutes)} ({opt.transfers} transfer{opt.transfers === 1 ? '' : 's'})
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Leaf className="h-3.5 w-3.5 text-emerald-600" />
                        {opt.co2Kg} kg CO2
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <ShieldCheck className="h-3.5 w-3.5 text-cyan-600" />
                        {opt.reliabilityScore}% reliability
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-1.5">
                      {opt.legs.map((leg, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1 rounded-md border border-ink-200/70 bg-ink-50 px-2 py-0.5 text-[11px] text-ink-600"
                        >
                          <ModeIcon mode={leg.mode} className="h-3 w-3 text-brand-600" />
                          {leg.carrierCode}: {leg.origin} → {leg.destination}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-2">
                    <div className="text-right">
                      {opt.fareType === 'unavailable' ? (
                        <div className="text-sm font-semibold text-amber-600">
                          Fare unavailable (schedule only)
                        </div>
                      ) : (
                        <div className="flex items-center justify-end text-xl font-bold text-ink-900">
                          {opt.fareInr ? (
                            <>₹{opt.fareInr.toLocaleString('en-IN')}</>
                          ) : (
                            <>
                              <DollarSign className="h-4 w-4 text-emerald-600" />
                              {opt.totalCostUsd}
                            </>
                          )}
                          <span className="ml-1.5 text-[10px] font-medium text-cyan-600 uppercase">
                            ({opt.fareType ?? (opt.isDemo ? 'indicative' : 'confirmed')})
                          </span>
                        </div>
                      )}
                      <div className="text-[11px] text-ink-500">
                        {opt.dataStatus ?? (opt.isDemo ? 'TEST' : 'LIVE')} · {opt.providerLabel}
                      </div>
                      {opt.fetchedAt && (
                        <div className="text-[10px] text-ink-400">
                          Retrieved {new Date(opt.fetchedAt).toLocaleTimeString()}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap justify-end gap-2">
                      {onSelectOption && (
                        <Button
                          size="sm"
                          variant={isRec ? 'primary' : 'secondary'}
                          disabled={addingOptionId === opt.id}
                          onClick={() => onSelectOption(opt)}
                        >
                          <PlusCircle className="h-3.5 w-3.5" />
                          {addingOptionId === opt.id ? 'Adding...' : 'Add to Trip'}
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          window.open(
                            opt.bookingUrl || booking.searchUrl,
                            '_blank',
                            'noopener,noreferrer'
                          )
                        }
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Continue to Booking Website (
                        {opt.bookingUrl?.includes('busplease.com')
                          ? 'BusPlease'
                          : opt.bookingUrl?.includes('google.com')
                            ? 'Google Flights'
                            : booking.providerName}
                        )
                      </Button>
                    </div>
                    <div className="text-[10px] text-ink-500 text-right max-w-[260px]">
                      {opt.bookingUrl?.includes('busplease.com')
                        ? 'Direct provider seat page — no ticket has been booked.'
                        : opt.bookingUrl?.includes('google.com')
                          ? 'Indicative search price — verify price & availability on booking provider.'
                          : booking.notice}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
