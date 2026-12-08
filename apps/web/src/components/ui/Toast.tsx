import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';

export interface ToastItem {
  id: string;
  tone: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}

export function ToastContainer({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-80 max-w-[calc(100vw-2rem)]"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`rounded-xl border p-3.5 shadow-xl backdrop-blur-md flex items-start gap-2.5 text-sm ${
            t.tone === 'success'
              ? 'border-emerald-500/40 bg-slate-900/95 text-emerald-100'
              : t.tone === 'error'
                ? 'border-rose-500/40 bg-slate-900/95 text-rose-100'
                : 'border-indigo-500/40 bg-slate-900/95 text-slate-100'
          }`}
        >
          {t.tone === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
          ) : t.tone === 'error' ? (
            <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
          ) : (
            <Info className="h-4 w-4 text-indigo-400 shrink-0 mt-0.5" />
          )}
          <div className="flex-1 min-w-0">
            <div className="font-semibold text-xs">{t.title}</div>
            {t.description && (
              <div className="text-xs text-slate-300 mt-0.5 leading-relaxed">{t.description}</div>
            )}
          </div>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => onDismiss(t.id)}
            className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
