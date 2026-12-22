import type { ReactNode } from 'react';

export type StatusCalloutTone = 'info' | 'ok' | 'warn' | 'error';

export interface StatusCalloutProps {
  tone?: StatusCalloutTone;
  icon?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  'data-testid'?: string;
}

const TONE_CLASSES: Record<StatusCalloutTone, string> = {
  info: 'bg-sky-500/[0.08] border-sky-400/25 text-sky-100',
  ok: 'bg-emerald-500/[0.08] border-emerald-400/30 text-emerald-100',
  warn: 'bg-amber-500/[0.08] border-amber-400/30 text-amber-100',
  error: 'bg-rose-500/[0.08] border-rose-400/30 text-rose-100',
};

export function StatusCallout({
  tone = 'info',
  icon,
  action,
  children,
  className = '',
  'data-testid': testId,
}: StatusCalloutProps) {
  const classes = [
    'rounded-xl border px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3',
    TONE_CLASSES[tone],
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div data-testid={testId} className={classes}>
      <div className="flex items-start gap-2.5 flex-1 min-w-0 text-xs sm:text-[13px] leading-snug">
        {icon && <span className="shrink-0 mt-0.5">{icon}</span>}
        <div className="min-w-0 flex-1">{children}</div>
      </div>
      {action && (
        <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
          {action}
        </div>
      )}
    </div>
  );
}
