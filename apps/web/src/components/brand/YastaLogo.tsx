import { clsx } from 'clsx';

/**
 * Yasta brand marks.
 *
 * The symbol combines three ideas in one minimal geometric silhouette:
 *   • a route      — the smooth path rising from the origin node
 *   • a destination— the pin the route flows into
 *   • movement     — the forward (up-and-to-the-right) direction of the path
 *
 * Everything is drawn with `currentColor` or explicit brand fills so a single
 * source stays crisp at any size — sidebar (40px), favicon (16px), and print.
 */

/** Raw glyph. Inherits `currentColor`; use on any background. */
export function YastaGlyph({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={clsx('h-6 w-6', className)}
    >
      {/* Route: origin node → smooth path → destination */}
      <path
        d="M4 17.4C7.9 17.4 8.2 7.4 12.4 7.4h0.9"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="4" cy="17.4" r="1.9" fill="currentColor" />
      {/* Destination pin (compound path keeps the centre transparent) */}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M17.6 2.4c-2.49 0-4.5 2.01-4.5 4.5 0 1.54 0.75 2.94 1.6 4.24 0.62 0.95 1.29 1.78 1.87 2.55l1.03 1.46 1.03-1.46c0.58-0.77 1.25-1.6 1.87-2.55 0.85-1.3 1.6-2.7 1.6-4.24 0-2.49-2.01-4.5-4.5-4.5Zm0 2.35a2.15 2.15 0 1 0 0 4.3 2.15 2.15 0 0 0 0-4.3Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** Glyph inside a rounded brand tile — sidebar, favicon, loading/empty states. */
export function YastaMark({
  className,
  rounded = 'rounded-[28%]',
}: {
  className?: string;
  rounded?: string;
}) {
  return (
    <span
      className={clsx(
        'relative inline-flex items-center justify-center overflow-hidden text-white',
        'bg-[linear-gradient(140deg,#12A594_0%,#0C7D6B_55%,#0B5B4F_100%)]',
        'shadow-[0_6px_16px_-6px_rgba(12,125,107,0.65)]',
        rounded,
        className
      )}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          background:
            'radial-gradient(120% 90% at 18% 12%, rgba(255,255,255,0.42) 0%, rgba(255,255,255,0) 55%)',
        }}
      />
      <svg viewBox="0 0 24 24" aria-hidden="true" className="relative h-[62%] w-[62%]">
        <path
          d="M4 17.4C7.9 17.4 8.2 7.4 12.4 7.4h0.9"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          fill="none"
        />
        <circle cx="4" cy="17.4" r="2" fill="currentColor" />
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M17.6 2.4c-2.49 0-4.5 2.01-4.5 4.5 0 1.54 0.75 2.94 1.6 4.24 0.62 0.95 1.29 1.78 1.87 2.55l1.03 1.46 1.03-1.46c0.58-0.77 1.25-1.6 1.87-2.55 0.85-1.3 1.6-2.7 1.6-4.24 0-2.49-2.01-4.5-4.5-4.5Zm0 2.35a2.15 2.15 0 1 0 0 4.3 2.15 2.15 0 0 0 0-4.3Z"
          fill="currentColor"
        />
      </svg>
    </span>
  );
}

/** Full lockup: brand tile + "Yasta" wordmark (optional tagline). */
export function YastaLogo({
  className,
  markClassName,
  tone = 'dark',
  showTagline = true,
  tagline = 'Find another way.',
}: {
  className?: string;
  markClassName?: string;
  /** `dark` = for light backgrounds, `light` = for dark backgrounds. */
  tone?: 'dark' | 'light';
  showTagline?: boolean;
  tagline?: string;
}) {
  return (
    <div className={clsx('flex items-center gap-2.5', className)}>
      <YastaMark className={clsx('h-9 w-9', markClassName)} />
      <div className="leading-none">
        <div
          className={clsx(
            'text-[17px] font-extrabold tracking-[-0.02em]',
            tone === 'light' ? 'text-white' : 'text-[#0F172A]'
          )}
        >
          Yasta
        </div>
        {showTagline && (
          <div
            className={clsx(
              'mt-1 text-[10.5px] font-semibold tracking-[0.01em]',
              tone === 'light' ? 'text-brand-200' : 'text-brand-600'
            )}
          >
            {tagline}
          </div>
        )}
      </div>
    </div>
  );
}

/** Wordmark only (no tile) — for tight horizontal spaces. */
export function YastaWordmark({
  className,
  tone = 'dark',
}: {
  className?: string;
  tone?: 'dark' | 'light';
}) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-2 font-extrabold tracking-[-0.02em]',
        tone === 'light' ? 'text-white' : 'text-[#0F172A]',
        className
      )}
    >
      <YastaGlyph className="h-[1.05em] w-[1.05em] text-brand-500" />
      Yasta
    </span>
  );
}
