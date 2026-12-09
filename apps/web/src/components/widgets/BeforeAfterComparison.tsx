import { ArrowRight, Clock, DollarSign, TrendingDown, TrendingUp } from 'lucide-react';
import { Badge, Card } from '../ui/primitives';
import { ModeIcon, formatDuration } from './ModeIcon';
import type { TransportMode } from '../../types/domain';

export interface BeforeAfterData {
  beforeItems: Array<{
    id: string;
    mode: TransportMode;
    carrierCode: string;
    origin: string;
    destination: string;
    durationMinutes: number;
    costUsd: number;
    status: string;
  }>;
  afterItems: Array<{
    id: string;
    mode: TransportMode;
    carrierCode: string;
    origin: string;
    destination: string;
    durationMinutes: number;
    costUsd: number;
    status: string;
  }>;
  beforeTotalDurationMinutes: number;
  afterTotalDurationMinutes: number;
  durationDeltaMinutes: number;
  beforeTotalCostUsd: number;
  afterTotalCostUsd: number;
  costDeltaUsd: number;
}

export function BeforeAfterComparison({ data }: { data: BeforeAfterData }) {
  return (
    <Card className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-brand-600">
            SmartRoute Recovery
          </div>
          <h3 className="mt-0.5 text-base font-semibold text-ink-900">
            Before &amp; After Itinerary Comparison
          </h3>
          <p className="mt-0.5 text-xs leading-relaxed text-ink-500">
            Side-by-side view of original disrupted legs vs proposed SmartRoute recovery legs (DEMO DATA).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge tone={data.costDeltaUsd <= 0 ? 'emerald' : 'amber'}>
            {data.costDeltaUsd <= 0 ? (
              <TrendingDown className="h-3 w-3" />
            ) : (
              <TrendingUp className="h-3 w-3" />
            )}
            Cost Delta: {data.costDeltaUsd <= 0 ? `-$${Math.abs(data.costDeltaUsd)}` : `+$${data.costDeltaUsd}`}
          </Badge>
          <Badge tone={data.durationDeltaMinutes <= 0 ? 'emerald' : 'cyan'}>
            {data.durationDeltaMinutes <= 0 ? (
              <TrendingDown className="h-3 w-3" />
            ) : (
              <TrendingUp className="h-3 w-3" />
            )}
            Time Delta: {data.durationDeltaMinutes >= 0 ? `+${data.durationDeltaMinutes}m` : `${data.durationDeltaMinutes}m`}
          </Badge>
        </div>
      </div>

      <div className="relative grid gap-4 lg:grid-cols-2 lg:gap-10">
        <div className="pointer-events-none absolute left-1/2 top-1/2 z-10 hidden -translate-x-1/2 -translate-y-1/2 lg:flex">
          <span className="flex h-9 w-9 items-center justify-center rounded-full border border-ink-200 bg-white text-brand-600 shadow-[0_2px_6px_rgba(15,23,42,0.12)]">
            <ArrowRight className="h-4 w-4" />
          </span>
        </div>

        <section className="rounded-2xl border border-rose-200/70 bg-rose-50/50 p-4">
          <header className="mb-3 flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="h-2 w-2 shrink-0 rounded-full bg-rose-500" />
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-rose-600">
                  Before
                </div>
                <div className="text-[11px] text-ink-500">Original · Disrupted</div>
              </div>
            </div>
            <div className="text-right">
              <div className="text-sm font-semibold text-ink-900">
                {formatDuration(data.beforeTotalDurationMinutes)}
              </div>
              <div className="text-[11px] text-ink-500">${data.beforeTotalCostUsd}</div>
            </div>
          </header>

          <div className="space-y-2.5">
            {data.beforeItems.map((item) => (
              <article key={item.id} className="rounded-xl border border-ink-200/70 bg-white p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-rose-100 bg-rose-50 text-rose-600">
                      <ModeIcon mode={item.mode} className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-ink-900">{item.carrierCode}</div>
                      <div className="truncate text-xs text-ink-500">
                        {item.origin} → {item.destination}
                      </div>
                    </div>
                  </div>
                  <Badge tone={item.status === 'cancelled' ? 'rose' : 'slate'}>{item.status}</Badge>
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-ink-100 pt-2.5 text-[11px] text-ink-500">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3 text-ink-400" />
                    {formatDuration(item.durationMinutes)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <DollarSign className="h-3 w-3 text-ink-400" />${item.costUsd}
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-emerald-200/70 bg-emerald-50/50 p-4">
          <header className="mb-3 flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-600">
                  After
                </div>
                <div className="text-[11px] text-ink-500">Proposed · SmartRoute</div>
              </div>
            </div>
            <div className="text-right">
              <div className="text-sm font-semibold text-ink-900">
                {formatDuration(data.afterTotalDurationMinutes)}
              </div>
              <div className="text-[11px] text-ink-500">${data.afterTotalCostUsd}</div>
            </div>
          </header>

          <div className="space-y-2.5">
            {data.afterItems.map((item) => (
              <article key={item.id} className="rounded-xl border border-ink-200/70 bg-white p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-100 bg-emerald-50 text-emerald-600">
                      <ModeIcon mode={item.mode} className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-ink-900">{item.carrierCode}</div>
                      <div className="truncate text-xs text-ink-500">
                        {item.origin} → {item.destination}
                      </div>
                    </div>
                  </div>
                  <Badge tone={item.status === 'recovered' ? 'emerald' : 'indigo'}>{item.status}</Badge>
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-ink-100 pt-2.5 text-[11px] text-ink-500">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3 text-ink-400" />
                    {formatDuration(item.durationMinutes)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <DollarSign className="h-3 w-3 text-ink-400" />${item.costUsd}
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </Card>
  );
}
