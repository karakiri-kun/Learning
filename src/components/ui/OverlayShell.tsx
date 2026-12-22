import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { Button } from './Button';

export interface OverlayShellProps {
  title: ReactNode;
  icon?: ReactNode;
  headerExtra?: ReactNode;
  onClose?: () => void;
  closeAriaLabel?: string;
  children: ReactNode;
  className?: string;
  'data-testid'?: string;
}

export function OverlayShell({
  title,
  icon,
  headerExtra,
  onClose,
  closeAriaLabel = 'Close',
  children,
  className = '',
  'data-testid': testId,
}: OverlayShellProps) {
  const classes = [
    'bg-surface-overlay border border-strong rounded-2xl shadow-2xl overflow-hidden flex flex-col',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div data-testid={testId} className={classes}>
      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-subtle shrink-0">
        <div className="flex items-center gap-2 min-w-0 text-xs font-semibold text-ink-primary">
          {icon && <span className="shrink-0">{icon}</span>}
          <span className="truncate">{title}</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {headerExtra}
          {onClose && (
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              aria-label={closeAriaLabel}
              className="h-6 w-6 text-ink-muted hover:text-ink-primary"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>
      {children}
    </div>
  );
}
