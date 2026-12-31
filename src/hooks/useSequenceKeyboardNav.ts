import { useEffect } from 'react';

export interface SequenceKeyboardNavOptions {
  enabled?: boolean;
  onPrev?: () => void;
  onNext?: () => void;
  onStart?: () => void;
  onEnd?: () => void;
}

export function isEditableKeyboardTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as { tagName?: string; isContentEditable?: boolean };
  const tag = typeof el.tagName === 'string' ? el.tagName.toUpperCase() : '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return Boolean(el.isContentEditable);
}

export function dispatchSequenceKeyboardNav(
  event: { key: string; target: EventTarget | null; preventDefault: () => void },
  options: SequenceKeyboardNavOptions
): boolean {
  if (options.enabled === false) return false;
  if (isEditableKeyboardTarget(event.target)) return false;

  if (event.key === 'ArrowLeft' && options.onPrev) {
    event.preventDefault();
    options.onPrev();
    return true;
  }
  if (event.key === 'ArrowRight' && options.onNext) {
    event.preventDefault();
    options.onNext();
    return true;
  }
  if (event.key === 'Home' && options.onStart) {
    event.preventDefault();
    options.onStart();
    return true;
  }
  if (event.key === 'End' && options.onEnd) {
    event.preventDefault();
    options.onEnd();
    return true;
  }
  return false;
}

export function useSequenceKeyboardNav(options: SequenceKeyboardNavOptions): void {
  const { enabled = true, onPrev, onNext, onStart, onEnd } = options;
  const hasAnyHandler = Boolean(onPrev || onNext || onStart || onEnd);

  useEffect(() => {
    if (!enabled || !hasAnyHandler || typeof window === 'undefined') return;
    const handleKeyDown = (event: KeyboardEvent) => {
      dispatchSequenceKeyboardNav(event, { enabled, onPrev, onNext, onStart, onEnd });
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enabled, hasAnyHandler, onPrev, onNext, onStart, onEnd]);
}
