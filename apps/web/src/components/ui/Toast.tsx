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
  placement = 'bottom-right',
}: {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
  /**
   * `bottom-right` is the app-shell default (unchanged). `top-right` anchors the
   * stack below the header on wide screens and as a safe, full-width banner just
   * under the header on small screens — so notifications never cover the home
   * page route-network labels or the primary controls sitting lower in the page.
   */
  placement?: 'bottom-right' | 'top-right';
}) {
  if (toasts.length === 0) return null;

  const positionClass =
    placement === 'top-right'
      ? 'top-[4.25rem] left-4 right-4 sm:left-auto sm:right-6 sm:top-20 sm:w-80'
      : 'bottom-4 right-4 w-80';

  return (
    <div
      aria-live="polite"
      className={`fixed z-50 flex flex-col gap-2 max-w-[calc(100vw-2rem)] ${positionClass}`}
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`rounded-2xl border p-3.5 shadow-[0_16px_40px_-24px_rgba(20,33,61,0.45)] flex items-start gap-2.5 text-sm ${
            t.tone === 'success'
              ? 'border-green-200 bg-white text-[#14213D]'
              : t.tone === 'error'
                ? 'border-rose-200 bg-white text-[#14213D]'
                : 'border-[#E2E8F0] bg-white text-[#14213D]'
          }`}
        >
          {t.tone === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-green-600 shrink-0 mt-0.5" />
          ) : t.tone === 'error' ? (
            <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
          ) : (
            <Info className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
          )}
          <div className="flex-1 min-w-0">
            <div className="font-semibold text-xs">{t.title}</div>
            {t.description && (
              <div className="text-xs text-[#64748B] mt-0.5 leading-relaxed">{t.description}</div>
            )}
          </div>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => onDismiss(t.id)}
            className="text-[#94A3B8] hover:text-[#14213D] p-0.5 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
