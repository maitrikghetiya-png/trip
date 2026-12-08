import { AlertTriangle, ArrowRight, Building2, Calendar, Sparkles, Train } from 'lucide-react';
import { Badge, Card } from '../ui/primitives';

export interface ImpactGraphData {
  nodes: Array<{ id: string; kind: string; label: string; detail: string; status: string }>;
  edges: Array<{ from: string; to: string; relation: string }>;
}

function nodeIcon(kind: string) {
  switch (kind) {
    case 'disrupted_event':
      return <AlertTriangle className="h-4 w-4 text-rose-400" />;
    case 'affected_transport':
      return <Train className="h-4 w-4 text-amber-400" />;
    case 'affected_activity':
      return <Calendar className="h-4 w-4 text-amber-300" />;
    case 'affected_reservation':
      return <Building2 className="h-4 w-4 text-amber-300" />;
    case 'proposed_replacement':
    default:
      return <Sparkles className="h-4 w-4 text-emerald-400" />;
  }
}

export function TripImpactGraph({ graph }: { graph: ImpactGraphData }) {
  return (
    <Card className="border-indigo-500/30 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-white">Trip Impact Graph</h3>
          <p className="text-xs text-slate-400">
            Dependency cascade across disrupted event, transport, activities, reservations, and proposed replacement.
          </p>
        </div>
        <Badge tone="indigo">{graph.nodes.length} Nodes · {graph.edges.length} Dependencies</Badge>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {graph.nodes.map((node) => (
          <div
            key={node.id}
            className={`rounded-xl border p-3.5 space-y-1.5 ${
              node.status === 'critical'
                ? 'border-rose-500/40 bg-rose-950/20'
                : node.status === 'proposed'
                  ? 'border-emerald-500/40 bg-emerald-950/20'
                  : 'border-amber-500/30 bg-amber-950/15'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                {nodeIcon(node.kind)}
                {node.kind.replace('_', ' ')}
              </span>
              <Badge
                tone={
                  node.status === 'critical'
                    ? 'rose'
                    : node.status === 'proposed'
                      ? 'emerald'
                      : 'amber'
                }
              >
                {node.status}
              </Badge>
            </div>
            <div className="text-sm font-semibold text-white">{node.label}</div>
            <div className="text-xs text-slate-300">{node.detail}</div>
          </div>
        ))}
      </div>

      {graph.edges.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-800">
          {graph.edges.map((e, idx) => {
            const fromLabel = graph.nodes.find((n) => n.id === e.from)?.label ?? e.from;
            const toLabel = graph.nodes.find((n) => n.id === e.to)?.label ?? e.to;
            return (
              <span
                key={idx}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 border border-slate-800 px-2.5 py-1 text-[11px] text-slate-300"
              >
                <span className="truncate max-w-[140px]">{fromLabel}</span>
                <ArrowRight className="h-3 w-3 text-indigo-400" />
                <span className="text-indigo-300 font-mono">{e.relation}</span>
                <ArrowRight className="h-3 w-3 text-indigo-400" />
                <span className="truncate max-w-[140px]">{toLabel}</span>
              </span>
            );
          })}
        </div>
      )}
    </Card>
  );
}
