import { useMemo, useState } from 'react';
import { Clock, DollarSign, ExternalLink, Leaf, ShieldCheck, Sparkles, PlusCircle } from 'lucide-react';
import { buildExternalBookingUrl } from '@trippivot/shared';
import type { RouteComparisonPayload, TransportMode, TransportOption } from '../../types/domain';
import { Badge, Button, Card } from '../ui/primitives';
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
    <Card className="border-indigo-500/30 bg-slate-900/90">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4 mb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="indigo">MCP Widget · route-comparison</Badge>
            <Badge tone={payload.isDemo ? 'amber' : 'emerald'}>
              {payload.isDemo ? 'TEST / DEMO' : 'LIVE PROVIDERS'}
            </Badge>
          </div>
          <h3 className="text-lg font-semibold text-white mt-1.5">
            {payload.origin} → {payload.destination}
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">{payload.demoNotice}</p>
          {payload.providerStatuses && payload.providerStatuses.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {payload.providerStatuses.map((ps) => (
                <span
                  key={`${ps.mode}-${ps.source}`}
                  className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-medium ${
                    ps.status === 'LIVE'
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                  }`}
                >
                  {ps.source}: {ps.status} ({ps.count})
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'flight', 'train', 'bus', 'mixed'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setModeFilter(m)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium capitalize transition cursor-pointer ${
                modeFilter === m
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-4">
        <span className="text-xs text-slate-400 mr-1">Sort by:</span>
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
            className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
              sortBy === key
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                : 'bg-slate-800/70 text-slate-400 hover:text-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {filteredAndSorted.length === 0 ? (
        <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-6 text-center text-sm text-slate-400">
          No routes match the selected mode filter.
        </div>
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
                className={`rounded-xl border p-4 transition ${
                  isRec
                    ? 'border-indigo-500/60 bg-indigo-950/20'
                    : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-slate-800 text-indigo-300">
                        <ModeIcon mode={opt.mode} />
                      </span>
                      <span className="font-semibold text-white">{opt.title}</span>
                      {isRec && (
                        <Badge tone="indigo">
                          <Sparkles className="h-3 w-3" /> Recommended
                        </Badge>
                      )}
                      {isFastest && <Badge tone="cyan">Fastest</Badge>}
                      {isCheapest && <Badge tone="emerald">Best Price</Badge>}
                      {isEco && <Badge tone="emerald">Lowest CO2</Badge>}
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400 pt-1">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-slate-500" />
                        {formatDuration(opt.totalDurationMinutes)} ({opt.transfers} transfer{opt.transfers === 1 ? '' : 's'})
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Leaf className="h-3.5 w-3.5 text-emerald-400" />
                        {opt.co2Kg} kg CO2
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <ShieldCheck className="h-3.5 w-3.5 text-cyan-400" />
                        {opt.reliabilityScore}% reliability
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-2">
                      {opt.legs.map((leg, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1 rounded bg-slate-800/90 px-2 py-0.5 text-[11px] text-slate-300"
                        >
                          <ModeIcon mode={leg.mode} className="h-3 w-3 text-indigo-300" />
                          {leg.carrierCode}: {leg.origin} → {leg.destination}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-2">
                    <div className="text-right">
                      {opt.fareType === 'unavailable' ? (
                        <div className="text-sm font-semibold text-amber-300">
                          Fare unavailable (schedule only)
                        </div>
                      ) : (
                        <div className="text-xl font-bold text-white flex items-center justify-end">
                          {opt.fareInr ? (
                            <>₹{opt.fareInr.toLocaleString('en-IN')}</>
                          ) : (
                            <>
                              <DollarSign className="h-4 w-4 text-emerald-400" />
                              {opt.totalCostUsd}
                            </>
                          )}
                          <span className="ml-1.5 text-[10px] font-medium text-cyan-300 uppercase">
                            ({opt.fareType ?? (opt.isDemo ? 'indicative' : 'confirmed')})
                          </span>
                        </div>
                      )}
                      <div className="text-[11px] text-slate-400">
                        {opt.dataStatus ?? (opt.isDemo ? 'TEST' : 'LIVE')} · {opt.providerLabel}
                      </div>
                      {opt.fetchedAt && (
                        <div className="text-[10px] text-slate-500">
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
                    <div className="text-[10px] text-slate-400 text-right max-w-[260px]">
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
