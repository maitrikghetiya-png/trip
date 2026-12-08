import { CheckCircle2, AlertTriangle, MapPin } from 'lucide-react';
import type { Segment } from '../../types/domain';
import { ModeIcon, formatDuration } from './ModeIcon';

export function RouteMap({ segments }: { segments: Segment[] }) {
  if (segments.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/50 p-6 text-center text-xs text-slate-400">
        Add transport segments to visualize the multi-modal route map.
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0B1226] p-5 overflow-x-auto">
      <div className="flex items-center justify-between mb-4">
        <span className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
          Multi-Modal Route Map
        </span>
        <span className="text-[11px] text-slate-400">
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
                  <div className="h-9 w-9 rounded-full bg-indigo-600/20 border border-indigo-400/50 flex items-center justify-center text-indigo-300">
                    <MapPin className="h-4 w-4" />
                  </div>
                  <span className="text-[11px] font-medium text-white mt-1.5 max-w-[150px] truncate text-center">
                    {seg.origin}
                  </span>
                </div>
              )}

              {/* Connector Line + Mode Pill */}
              <div className="flex flex-col items-center px-1">
                <div
                  className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium ${
                    isBad
                      ? 'border-rose-500/50 bg-rose-500/15 text-rose-200'
                      : isRecovered
                        ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                        : 'border-indigo-500/40 bg-indigo-500/15 text-indigo-200'
                  }`}
                >
                  <ModeIcon mode={seg.mode} className="h-3.5 w-3.5" />
                  <span>{seg.carrierCode}</span>
                  <span className="text-slate-400">· {formatDuration(seg.durationMinutes)}</span>
                </div>
                <div
                  className={`h-0.5 w-36 mt-1.5 ${
                    isBad ? 'bg-rose-500/60' : isRecovered ? 'bg-emerald-500/60' : 'bg-indigo-500/50'
                  }`}
                />
              </div>

              {/* Destination Node */}
              <div className="flex flex-col items-center">
                <div
                  className={`h-9 w-9 rounded-full border flex items-center justify-center ${
                    isBad
                      ? 'bg-rose-500/20 border-rose-400/60 text-rose-300'
                      : isRecovered
                        ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300'
                        : 'bg-slate-800 border-slate-600 text-slate-200'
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
                <span className="text-[11px] font-medium text-white mt-1.5 max-w-[150px] truncate text-center">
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
