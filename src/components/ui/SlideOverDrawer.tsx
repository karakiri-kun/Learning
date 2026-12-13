import { memo, useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface SlideOverDrawerProps {
  isOpen: boolean;
  ariaLabel: string;
  closeLabel?: string;
  testId?: string;
  maxWidthClass?: string;
  headerContent: ReactNode;
  onClose: () => void;
  children: ReactNode;
}

/**
 * Shared accessible right-slide drawer shell with Escape key handling,
 * backdrop click dismissal, and consistent header chrome.
 */
export const SlideOverDrawer = memo(function SlideOverDrawer({
  isOpen,
  ariaLabel,
  closeLabel = 'Close drawer',
  testId,
  maxWidthClass = 'max-w-lg',
  headerContent,
  onClose,
  children,
}: SlideOverDrawerProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        data-testid={testId}
        onClick={(e) => e.stopPropagation()}
        className={`w-full ${maxWidthClass} h-full bg-[var(--surface-panel)] border-l border-[var(--border-strong)] shadow-2xl flex flex-col overflow-hidden`}
      >
        <div className="h-12 px-5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0 text-xs font-semibold text-[var(--text-primary)]">
            {headerContent}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-white hover:bg-white/[0.07] transition-colors shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        {children}
      </aside>
    </div>
  );
});
