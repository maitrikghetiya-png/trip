import React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { clsx } from 'clsx';

/* ------------------------------------------------------------------ *
 * Yasta UI primitives
 * A small, opinionated component set shared by every page so spacing,
 * radii, colour and focus behaviour stay consistent across the product.
 * ------------------------------------------------------------------ */

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg' | 'icon';
}) {
  return (
    <button
      className={clsx(
        'inline-flex items-center justify-center gap-2 rounded-xl font-semibold tracking-[-0.01em] cursor-pointer',
        'transition-[background-color,border-color,color,box-shadow,transform] duration-150 ease-out',
        'active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50',
        {
          'bg-brand-600 text-white shadow-[0_1px_2px_rgba(13,81,70,0.35),0_10px_24px_-14px_rgba(13,127,108,0.85)] hover:bg-brand-500 active:bg-brand-700':
            variant === 'primary',
          'bg-white text-ink-800 border border-ink-200 shadow-[0_1px_2px_rgba(15,23,42,0.05)] hover:bg-ink-50':
            variant === 'secondary',
          'border border-ink-200 bg-white text-ink-600 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700':
            variant === 'outline',
          'bg-rose-600 text-white shadow-sm hover:bg-rose-500 active:bg-rose-700':
            variant === 'danger',
          'bg-transparent text-ink-500 hover:bg-ink-100 hover:text-ink-900': variant === 'ghost',
        },
        {
          'px-3 py-1.5 text-xs': size === 'sm',
          'px-4 py-2 text-sm': size === 'md',
          'px-5 py-2.5 text-sm': size === 'lg',
          'h-9 w-9 p-0': size === 'icon',
        },
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function Card({
  className,
  children,
  interactive = false,
}: {
  className?: string;
  children: React.ReactNode;
  interactive?: boolean;
}) {
  return (
    <div
      className={clsx(
        'rounded-2xl border border-ink-200/70 bg-white p-5',
        'shadow-[0_1px_2px_rgba(15,23,42,0.04),0_18px_40px_-30px_rgba(15,23,42,0.35)]',
        interactive &&
          'transition-[box-shadow,border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-[0_2px_4px_rgba(15,23,42,0.05),0_26px_50px_-30px_rgba(13,127,108,0.4)]',
        className
      )}
    >
      {children}
    </div>
  );
}

type BadgeTone = 'slate' | 'indigo' | 'brand' | 'emerald' | 'amber' | 'rose' | 'cyan' | 'navy';

export function Badge({
  tone = 'slate',
  className,
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-[0.01em] whitespace-nowrap',
        {
          'border-ink-200 bg-ink-100 text-ink-600': tone === 'slate',
          'border-brand-200 bg-brand-50 text-brand-700': tone === 'indigo' || tone === 'brand',
          'border-emerald-200 bg-emerald-50 text-emerald-700': tone === 'emerald',
          'border-amber-200 bg-amber-50 text-amber-700': tone === 'amber',
          'border-rose-200 bg-rose-50 text-rose-700': tone === 'rose',
          'border-cyan-200 bg-cyan-50 text-cyan-700': tone === 'cyan',
          'border-ink-800 bg-ink-900 text-white': tone === 'navy',
        },
        className
      )}
    >
      {children}
    </span>
  );
}

const fieldClass =
  'w-full rounded-xl border border-ink-200 bg-white px-3 py-2 text-sm text-ink-900 placeholder-ink-400 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-[border-color,box-shadow] duration-150 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15 disabled:bg-ink-50 disabled:text-ink-400';

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={clsx(fieldClass, className)} {...props} />;
}

export function Select({
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={clsx(fieldClass, 'pr-8 cursor-pointer', className)} {...props}>
      {children}
    </select>
  );
}

export function Alert({
  tone = 'info',
  title,
  children,
  className,
}: {
  tone?: 'info' | 'warning' | 'error' | 'success';
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={clsx(
        'rounded-2xl border p-3.5 text-sm',
        {
          'border-cyan-200 bg-cyan-50/80 text-cyan-900': tone === 'info',
          'border-amber-200 bg-amber-50/80 text-amber-900': tone === 'warning',
          'border-rose-200 bg-rose-50/80 text-rose-900': tone === 'error',
          'border-emerald-200 bg-emerald-50/80 text-emerald-900': tone === 'success',
        },
        className
      )}
    >
      {title && <div className="mb-1 font-semibold">{title}</div>}
      <div className="leading-relaxed">{children}</div>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={clsx(
        'animate-pulse rounded-xl bg-gradient-to-r from-ink-100 to-ink-200/60',
        className
      )}
    />
  );
}

/* ------------------------------ layout helpers ----------------------------- */

/** Consistent page header used at the top of every internal page. */
export function PageHeader({
  eyebrow,
  title,
  description,
  icon: Icon,
  actions,
  className,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  icon?: React.ComponentType<{ className?: string }>;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={clsx(
        'flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between',
        className
      )}
    >
      <div className="flex items-start gap-3.5 min-w-0">
        {Icon && (
          <span className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-brand-100 bg-brand-50 text-brand-600">
            <Icon className="h-5 w-5" />
          </span>
        )}
        <div className="min-w-0">
          {eyebrow && (
            <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-brand-600">
              {eyebrow}
            </div>
          )}
          <h1 className="mt-0.5 text-[22px] font-extrabold tracking-[-0.02em] text-ink-900 sm:text-2xl">
            {title}
          </h1>
          {description && (
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-500">{description}</p>
          )}
        </div>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Friendly empty state with an optional action. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={clsx(
        'flex flex-col items-center justify-center rounded-2xl border border-dashed border-ink-200 bg-white/60 px-6 py-12 text-center',
        className
      )}
    >
      {Icon && (
        <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-500">
          <Icon className="h-6 w-6" />
        </span>
      )}
      <div className="text-sm font-semibold text-ink-800">{title}</div>
      {description && <div className="mt-1 max-w-md text-xs text-ink-500">{description}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** Slim progress meter used for budgets and utilisation. */
export function ProgressBar({
  value,
  tone = 'brand',
  className,
}: {
  value: number;
  tone?: 'brand' | 'amber' | 'rose';
  className?: string;
}) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className={clsx('h-2 w-full overflow-hidden rounded-full bg-ink-100', className)}>
      <div
        className={clsx('h-full rounded-full transition-[width] duration-500', {
          'bg-gradient-to-r from-brand-400 to-brand-600': tone === 'brand',
          'bg-gradient-to-r from-amber-400 to-amber-500': tone === 'amber',
          'bg-gradient-to-r from-rose-400 to-rose-500': tone === 'rose',
        })}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-ink-950/45 backdrop-blur-[2px]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[92vh] w-[95vw] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-3xl border border-ink-200 bg-white p-6 shadow-[0_40px_80px_-30px_rgba(15,23,42,0.55)]">
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-lg font-bold tracking-[-0.01em] text-ink-900">
                {title}
              </Dialog.Title>
              {description && (
                <Dialog.Description className="mt-1 text-xs text-ink-500">
                  {description}
                </Dialog.Description>
              )}
            </div>
            <Dialog.Close asChild>
              <button
                aria-label="Close dialog"
                className="rounded-lg p-1 text-ink-400 transition-colors hover:bg-ink-100 hover:text-ink-900 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
