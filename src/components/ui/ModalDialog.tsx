import { memo, useEffect, type ReactNode } from 'react';

interface ModalDialogProps {
  isOpen: boolean;
  ariaLabel: string;
  testId?: string;
  maxWidthClass?: string;
  panelClassName?: string;
  onClose: () => void;
  children: ReactNode;
}

/**
 * Shared accessible centered modal dialog shell with Escape key handling
 * and backdrop click dismissal.
 */
export const ModalDialog = memo(function ModalDialog({
  isOpen,
  ariaLabel,
  testId,
  maxWidthClass = 'max-w-3xl',
  panelClassName = 'max-h-[86vh] flex flex-col rounded-2xl bg-[var(--surface-panel)] border border-[var(--border-strong)] shadow-2xl overflow-hidden',
  onClose,
  children,
}: ModalDialogProps) {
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
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      data-testid={testId}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className={`w-full ${maxWidthClass} ${panelClassName}`}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
});
