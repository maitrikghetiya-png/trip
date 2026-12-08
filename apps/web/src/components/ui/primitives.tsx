import React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { clsx } from 'clsx';

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
}) {
  return (
    <button
      className={clsx(
        'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
        {
          'bg-indigo-600 text-white hover:bg-indigo-500 shadow-sm': variant === 'primary',
          'bg-slate-800 text-slate-100 hover:bg-slate-700 border border-slate-700': variant === 'secondary',
          'border border-slate-700 bg-transparent text-slate-200 hover:bg-slate-800/70': variant === 'outline',
          'bg-rose-600 text-white hover:bg-rose-500': variant === 'danger',
          'bg-transparent text-slate-300 hover:bg-slate-800/60 hover:text-white': variant === 'ghost',
        },
        {
          'px-2.5 py-1.5 text-xs': size === 'sm',
          'px-4 py-2 text-sm': size === 'md',
          'px-5 py-2.5 text-base': size === 'lg',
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
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={clsx('rounded-xl border border-slate-800 bg-slate-900/75 p-5 shadow-sm', className)}>
      {children}
    </div>
  );
}

export function Badge({
  tone = 'slate',
  className,
  children,
}: {
  tone?: 'slate' | 'indigo' | 'emerald' | 'amber' | 'rose' | 'cyan';
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium',
        {
          'border-slate-700 bg-slate-800 text-slate-300': tone === 'slate',
          'border-indigo-500/40 bg-indigo-500/15 text-indigo-300': tone === 'indigo',
          'border-emerald-500/40 bg-emerald-500/15 text-emerald-300': tone === 'emerald',
          'border-amber-500/40 bg-amber-500/15 text-amber-300': tone === 'amber',
          'border-rose-500/40 bg-rose-500/15 text-rose-300': tone === 'rose',
          'border-cyan-500/40 bg-cyan-500/15 text-cyan-300': tone === 'cyan',
        },
        className
      )}
    >
      {children}
    </span>
  );
}

export function Input({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={clsx(
        'w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500',
        className
      )}
      {...props}
    />
  );
}

export function Select({
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={clsx(
        'w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500',
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function Alert({
  tone = 'info',
  title,
  children,
}: {
  tone?: 'info' | 'warning' | 'error' | 'success';
  title?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      role="alert"
      className={clsx('rounded-lg border p-3.5 text-sm', {
        'border-cyan-500/30 bg-cyan-500/10 text-cyan-200': tone === 'info',
        'border-amber-500/30 bg-amber-500/10 text-amber-200': tone === 'warning',
        'border-rose-500/40 bg-rose-500/10 text-rose-200': tone === 'error',
        'border-emerald-500/40 bg-emerald-500/10 text-emerald-200': tone === 'success',
      })}
    >
      {title && <div className="font-semibold mb-1">{title}</div>}
      <div>{children}</div>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={clsx('animate-pulse rounded-lg bg-slate-800/80', className)} />;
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
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[95vw] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-xl border border-slate-700 bg-slate-900 p-6 shadow-2xl">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <Dialog.Title className="text-lg font-semibold text-white">{title}</Dialog.Title>
              {description && (
                <Dialog.Description className="text-xs text-slate-400 mt-1">
                  {description}
                </Dialog.Description>
              )}
            </div>
            <Dialog.Close asChild>
              <button
                aria-label="Close dialog"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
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
