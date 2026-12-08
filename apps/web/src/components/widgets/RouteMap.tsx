import { CheckCircle2, AlertTriangle, MapPin } from 'lucide-react';
import type { Segment } from '../../types/domain';
import { ModeIcon, formatDuration } from './ModeIcon';

export function RouteMap({ segments }: { segments: Segment[] }) {
  if (segments.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-[#E2E8F0] bg-slate-50 p-6 text-center text-xs text-[#64748B]">
        Add transport segments to visualize the multi-modal route map.
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[#E2E8F0] bg-[#EEF2F7] p-5 overflow-x-auto">
      <div className="flex items-center justify-between mb-4">
        <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
          Multi-Modal Route Map
        </span>
        <span className="text-[11px] text-[#64748B]">
          {segments.length} leg{segments.length === 1 ? '' : 's'}
        </span>
      </div>

      <div className="flex items-center gap-2 min-w-max py-2">
        {segments.map((seg, idx) => {
          const isBad = seg.status === 'cancelled' || seg.status === 'missed_connection';
          const isRecovered = seg.status === 'recovered';

          return (
            <div key={seg.id} className="flex items-center gap-2">
              {/* Origin Node (for first segment) */}
              {idx === 0 && (
                <div className="flex flex-col items-center">
                  <div className="h-9 w-9 rounded-full bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600">
                    <MapPin className="h-4 w-4" />
                  </div>
                  <span className="text-[11px] font-medium text-[#14213D] mt-1.5 max-w-[150px] truncate text-center">
                    {seg.origin}
                  </span>
                </div>
              )}

              {/* Connector Line + Mode Pill */}
              <div className="flex flex-col items-center px-1">
                <div
                  className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium ${
                    isBad
                      ? 'border-rose-200 bg-rose-50 text-rose-600'
                      : isRecovered
                        ? 'border-green-200 bg-green-50 text-green-600'
                        : 'border-indigo-200 bg-indigo-50 text-indigo-600'
                  }`}
                >
                  <ModeIcon mode={seg.mode} className="h-3.5 w-3.5" />
                  <span>{seg.carrierCode}</span>
                  <span className="text-[#64748B]">· {formatDuration(seg.durationMinutes)}</span>
                </div>
                <div
                  className={`h-0.5 w-36 mt-1.5 ${
                    isBad ? 'bg-rose-500' : isRecovered ? 'bg-emerald-500' : 'bg-indigo-500'
                  }`}
                />
              </div>

              {/* Destination Node */}
              <div className="flex flex-col items-center">
                <div
                  className={`h-9 w-9 rounded-full border flex items-center justify-center ${
                    isBad
                      ? 'bg-rose-50 border-rose-200 text-rose-600'
                      : isRecovered
                        ? 'bg-green-50 border-green-200 text-green-600'
                        : 'bg-slate-100 border-slate-300 text-[#14213D]'
                  }`}
                >
                  {isBad ? (
                    <AlertTriangle className="h-4 w-4" />
                  ) : isRecovered ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <MapPin className="h-4 w-4" />
                  )}
                </div>
                <span className="text-[11px] font-medium text-[#14213D] mt-1.5 max-w-[150px] truncate text-center">
                  {seg.destination}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
