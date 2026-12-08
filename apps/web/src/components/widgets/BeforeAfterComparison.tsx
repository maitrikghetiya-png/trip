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
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-[#14213D]">Before & After Itinerary Comparison</h3>
          <p className="text-xs text-[#64748B]">
            Side-by-side view of original disrupted legs vs proposed SmartRoute recovery legs (DEMO DATA).
          </p>
        </div>
        <div className="flex gap-2">
          <Badge tone={data.costDeltaUsd <= 0 ? 'emerald' : 'amber'}>
            Cost Delta: {data.costDeltaUsd <= 0 ? `-$${Math.abs(data.costDeltaUsd)}` : `+$${data.costDeltaUsd}`}
          </Badge>
          <Badge tone={data.durationDeltaMinutes <= 0 ? 'emerald' : 'cyan'}>
            Time Delta: {data.durationDeltaMinutes >= 0 ? `+${data.durationDeltaMinutes}m` : `${data.durationDeltaMinutes}m`}
          </Badge>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 space-y-2.5">
          <div className="flex justify-between text-xs font-semibold text-rose-600">
            <span>BEFORE (Original / Disrupted)</span>
            <span>
              {formatDuration(data.beforeTotalDurationMinutes)} · ${data.beforeTotalCostUsd}
            </span>
          </div>
          {data.beforeItems.map((item) => (
            <div
              key={item.id}
              className="rounded-lg border border-[#E2E8F0] bg-slate-50 p-2.5 flex items-center justify-between text-xs"
            >
              <div className="flex items-center gap-2">
                <ModeIcon mode={item.mode} className="h-3.5 w-3.5 text-rose-600" />
                <span className="font-medium text-[#14213D]">
                  {item.carrierCode}: {item.origin} → {item.destination}
                </span>
              </div>
              <Badge tone={item.status === 'cancelled' ? 'rose' : 'slate'}>{item.status}</Badge>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-green-200 bg-green-50 p-4 space-y-2.5">
          <div className="flex justify-between text-xs font-semibold text-green-600">
            <span>AFTER (Proposed SmartRoute)</span>
            <span>
              {formatDuration(data.afterTotalDurationMinutes)} · ${data.afterTotalCostUsd}
            </span>
          </div>
          {data.afterItems.map((item) => (
            <div
              key={item.id}
              className="rounded-lg border border-[#E2E8F0] bg-slate-50 p-2.5 flex items-center justify-between text-xs"
            >
              <div className="flex items-center gap-2">
                <ModeIcon mode={item.mode} className="h-3.5 w-3.5 text-green-600" />
                <span className="font-medium text-[#14213D]">
                  {item.carrierCode}: {item.origin} → {item.destination}
                </span>
              </div>
              <Badge tone={item.status === 'recovered' ? 'emerald' : 'indigo'}>{item.status}</Badge>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}
