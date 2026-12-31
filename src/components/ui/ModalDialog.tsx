import { memo, useEffect, type ReactNode } from 'react';

interface ModalDialogProps {
  isOpen: boolean;
  ariaLabel?: string;
  testId?: string;
  maxWidthClass?: string;
  panelClassName?: string;
  backdropClassName?: string;
  bare?: boolean;
  dismissOnBackdropClick?: boolean;
  dismissOnEscape?: boolean;
  role?: 'dialog' | 'presentation';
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
  panelClassName = 'max-h-[86vh] flex flex-col rounded-2xl bg-surface-panel border border-strong shadow-2xl overflow-hidden',
  backdropClassName = 'z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm',
  bare = false,
  dismissOnBackdropClick = true,
  dismissOnEscape = true,
  role = 'dialog',
  onClose,
  children,
}: ModalDialogProps) {
  useEffect(() => {
    if (!isOpen || !dismissOnEscape) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dismissOnEscape, isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role={role}
      aria-modal={role === 'dialog' ? 'true' : undefined}
      aria-label={ariaLabel}
      data-testid={testId}
      className={backdropClassName.includes('fixed inset-0') ? backdropClassName : `fixed inset-0 ${backdropClassName}`}
      onClick={dismissOnBackdropClick ? onClose : undefined}
    >
      {bare ? (
        children
      ) : (
        <div
          className={`w-full ${maxWidthClass} ${panelClassName}`}
          onClick={(e) => e.stopPropagation()}
        >
          {children}
        </div>
      )}
    </div>
  );
});
