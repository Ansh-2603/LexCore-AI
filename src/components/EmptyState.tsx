import React from 'react';

interface EmptyStateProps {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  ctaLabel?: string;
  onCta?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
  compact?: boolean;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  ctaLabel,
  onCta,
  secondaryLabel,
  onSecondary,
  compact = false,
}: EmptyStateProps) {
  return (
    <div className={`text-center flex flex-col items-center justify-center ${compact ? 'px-5 py-8' : 'px-6 py-14'}`}>
      <div
        className={`rounded-xl bg-slate-50 border border-zinc-200/90 flex items-center justify-center text-slate-600 mb-3.5 ${
          compact ? 'w-10 h-10' : 'w-12 h-12'
        }`}
      >
        <Icon className={compact ? 'w-4 h-4 text-amber-700' : 'w-5 h-5 text-amber-700'} />
      </div>
      <h3 className={`font-display font-semibold text-slate-900 ${compact ? 'text-sm' : 'text-base'}`}>
        {title}
      </h3>
      <p className="mt-1 text-xs text-zinc-500 max-w-sm leading-relaxed">{description}</p>
      {(ctaLabel || secondaryLabel) && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          {secondaryLabel && onSecondary && (
            <button
              type="button"
              onClick={onSecondary}
              className="px-3.5 py-2 text-xs font-medium rounded-lg border border-zinc-300 bg-white text-slate-800 hover:bg-zinc-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              {secondaryLabel}
            </button>
          )}
          {ctaLabel && onCta && (
            <button
              type="button"
              onClick={onCta}
              className="px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              {ctaLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
