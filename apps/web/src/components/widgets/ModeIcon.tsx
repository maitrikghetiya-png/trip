import { Plane, Train, Bus, GitMerge, Ship } from 'lucide-react';
import type { TransportMode } from '../../types/domain';

export function ModeIcon({ mode, className = 'h-4 w-4' }: { mode: TransportMode; className?: string }) {
  switch (mode) {
    case 'flight':
      return <Plane className={className} />;
    case 'train':
      return <Train className={className} />;
    case 'bus':
      return <Bus className={className} />;
    case 'ferry':
      return <Ship className={className} />;
    case 'mixed':
    default:
      return <GitMerge className={className} />;
  }
}

export function formatDuration(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}
