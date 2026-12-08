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
        'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
        {
          'bg-indigo-600 text-white hover:bg-indigo-500 shadow-sm': variant === 'primary',
          'bg-white text-[#14213D] hover:bg-slate-50 border border-[#E2E8F0]': variant === 'secondary',
          'border border-[#E2E8F0] bg-white text-[#334155] hover:border-indigo-200 hover:bg-indigo-50/50': variant === 'outline',
          'bg-rose-600 text-white hover:bg-rose-500 shadow-sm': variant === 'danger',
          'bg-transparent text-[#475569] hover:bg-slate-100 hover:text-[#14213D]': variant === 'ghost',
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
    <div
      className={clsx(
        'rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(20,33,61,0.04),0_16px_40px_-24px_rgba(20,33,61,0.22)]',
        className
      )}
    >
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
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold',
        {
          'border-[#E2E8F0] bg-slate-100 text-[#475569]': tone === 'slate',
          'border-indigo-200 bg-indigo-50 text-indigo-700': tone === 'indigo',
          'border-green-200 bg-green-50 text-green-700': tone === 'emerald',
          'border-amber-200 bg-amber-50 text-amber-700': tone === 'amber',
          'border-rose-200 bg-rose-50 text-rose-700': tone === 'rose',
          'border-cyan-200 bg-cyan-50 text-cyan-700': tone === 'cyan',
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
        'w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#14213D] placeholder-[#94A3B8] focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/25',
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
        'w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#14213D] focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/25',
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
      className={clsx('rounded-2xl border p-3.5 text-sm', {
        'border-cyan-200 bg-cyan-50 text-cyan-900': tone === 'info',
        'border-amber-200 bg-amber-50 text-amber-900': tone === 'warning',
        'border-rose-200 bg-rose-50 text-rose-900': tone === 'error',
        'border-green-200 bg-green-50 text-green-900': tone === 'success',
      })}
    >
      {title && <div className="font-semibold mb-1">{title}</div>}
      <div>{children}</div>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={clsx('animate-pulse rounded-lg bg-slate-200/70', className)} />;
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
        <Dialog.Overlay className="fixed inset-0 z-50 bg-[#14213D]/40 backdrop-blur-sm" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[95vw] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <Dialog.Title className="text-lg font-bold text-[#14213D]">{title}</Dialog.Title>
              {description && (
                <Dialog.Description className="text-xs text-[#64748B] mt-1">
                  {description}
                </Dialog.Description>
              )}
            </div>
            <Dialog.Close asChild>
              <button
                aria-label="Close dialog"
                className="rounded-lg p-1 text-[#94A3B8] hover:bg-slate-100 hover:text-[#14213D] cursor-pointer"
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
