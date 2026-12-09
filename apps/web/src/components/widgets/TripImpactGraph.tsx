import { AlertTriangle, ArrowRight, Building2, Calendar, Sparkles, Train } from 'lucide-react';
import { Badge, Card } from '../ui/primitives';

export interface ImpactGraphData {
  nodes: Array<{ id: string; kind: string; label: string; detail: string; status: string }>;
  edges: Array<{ from: string; to: string; relation: string }>;
}

function nodeIcon(kind: string) {
  switch (kind) {
    case 'disrupted_event':
      return <AlertTriangle className="h-4 w-4 text-rose-600" />;
    case 'affected_transport':
      return <Train className="h-4 w-4 text-amber-600" />;
    case 'affected_activity':
      return <Calendar className="h-4 w-4 text-amber-600" />;
    case 'affected_reservation':
      return <Building2 className="h-4 w-4 text-amber-600" />;
    case 'proposed_replacement':
    default:
      return <Sparkles className="h-4 w-4 text-emerald-600" />;
  }
}

export function TripImpactGraph({ graph }: { graph: ImpactGraphData }) {
  return (
    <Card className="border-brand-200/60 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-brand-600">
            SmartRoute Recovery
          </div>
          <h3 className="mt-0.5 text-base font-semibold text-ink-900">Trip Impact Graph</h3>
          <p className="mt-0.5 text-xs leading-relaxed text-ink-500">
            Dependency cascade across disrupted event, transport, activities, reservations, and proposed replacement.
          </p>
        </div>
        <Badge tone="brand">
          {graph.nodes.length} Nodes · {graph.edges.length} Dependencies
        </Badge>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {graph.nodes.map((node) => (
          <article
            key={node.id}
            className={`rounded-xl border p-3.5 space-y-2 ${
              node.status === 'critical'
                ? 'border-rose-200 bg-rose-50/70'
                : node.status === 'proposed'
                  ? 'border-emerald-200 bg-emerald-50/70'
                  : 'border-amber-200 bg-amber-50/70'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-500">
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
            <div className="text-sm font-semibold text-ink-900">{node.label}</div>
            <div className="text-xs leading-relaxed text-ink-500">{node.detail}</div>
          </article>
        ))}
      </div>

      {graph.edges.length > 0 && (
        <div className="flex flex-wrap gap-2 border-t border-ink-100 pt-4">
          {graph.edges.map((e, idx) => {
            const fromLabel = graph.nodes.find((n) => n.id === e.from)?.label ?? e.from;
            const toLabel = graph.nodes.find((n) => n.id === e.to)?.label ?? e.to;
            return (
              <span
                key={idx}
                className="inline-flex items-center gap-1.5 rounded-lg border border-ink-200 bg-ink-50 px-2.5 py-1 text-[11px] text-ink-500"
              >
                <span className="truncate max-w-[140px]">{fromLabel}</span>
                <ArrowRight className="h-3 w-3 text-brand-600" />
                <span className="text-brand-600 font-mono">{e.relation}</span>
                <ArrowRight className="h-3 w-3 text-brand-600" />
                <span className="truncate max-w-[140px]">{toLabel}</span>
              </span>
            );
          })}
        </div>
      )}
    </Card>
  );
}
