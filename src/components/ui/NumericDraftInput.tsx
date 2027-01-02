import { useEffect, useRef, useState } from 'react';

export function normalizeNumericDraftString(raw: string, integer: boolean): string {
  const cleaned = raw.trim().replace(/[\s_]+/g, '');
  if (cleaned === '') return '';

  const hasComma = cleaned.includes(',');
  const hasDot = cleaned.includes('.');

  if (hasComma && hasDot) {
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      return cleaned.replace(/\./g, '').replace(',', '.');
    }
    return cleaned.replace(/,/g, '');
  }

  const dotCount = hasDot ? cleaned.split('.').length - 1 : 0;
  const commaCount = hasComma ? cleaned.split(',').length - 1 : 0;

  if (dotCount > 1) return cleaned.replace(/\./g, '');
  if (commaCount > 1) return cleaned.replace(/,/g, '');

  if (integer && /^-?\d{1,3}\.\d{3}$/.test(cleaned)) {
    return cleaned.replace('.', '');
  }
  if (/^-?\d{1,3},\d{3}$/.test(cleaned)) {
    return cleaned.replace(',', '');
  }
  if (!integer && commaCount === 1) {
    return cleaned.replace(',', '.');
  }

  return cleaned;
}

export interface ParseNumericDraftOptions {
  min?: number;
  max?: number;
  integer?: boolean;
  fallback: number;
  emptyFallback?: number;
}

export function parseAndClampNumericDraft(
  raw: string,
  opts: ParseNumericDraftOptions
): number {
  const trimmed = raw.trim();
  if (trimmed === '') {
    return opts.emptyFallback !== undefined ? opts.emptyFallback : opts.fallback;
  }
  const normalized = normalizeNumericDraftString(trimmed, Boolean(opts.integer));
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) return opts.fallback;
  let next = opts.integer ? Math.round(parsed) : parsed;
  if (opts.min !== undefined && next < opts.min) next = opts.min;
  if (opts.max !== undefined && next > opts.max) next = opts.max;
  return next;
}

export function formatNumericDraftDisplay(
  value: number,
  opts: { min?: number; showZero?: boolean }
): string {
  if (opts.min === 0 && !opts.showZero && value === 0) return '';
  return String(value);
}

export interface NumericDraftInputProps {
  value: number;
  onCommit: (next: number) => void;
  min?: number;
  max?: number;
  integer?: boolean;
  showZero?: boolean;
  fallback?: number;
  id?: string;
  className?: string;
  disabled?: boolean;
  ariaLabel?: string;
  'aria-label'?: string;
  'data-testid'?: string;
  placeholder?: string;
  title?: string;
  autoFocus?: boolean;
  onDone?: () => void;
  onCancel?: () => void;
}

export function NumericDraftInput({
  value,
  onCommit,
  min,
  max,
  integer = false,
  showZero = false,
  fallback,
  id,
  className,
  disabled,
  ariaLabel,
  'aria-label': ariaLabelAttr,
  'data-testid': dataTestId,
  placeholder,
  title,
  autoFocus,
  onDone,
  onCancel,
}: NumericDraftInputProps) {
  const [draft, setDraft] = useState<string>(() =>
    formatNumericDraftDisplay(value, { min, showZero })
  );
  const isFocusedRef = useRef(false);

  useEffect(() => {
    if (!isFocusedRef.current) {
      setDraft(formatNumericDraftDisplay(value, { min, showZero }));
    }
  }, [value, min, showZero]);

  const commitDraft = (raw: string) => {
    const clamped = parseAndClampNumericDraft(raw, {
      min,
      max,
      integer,
      fallback: fallback ?? value,
      emptyFallback: fallback ?? (min === 0 ? 0 : value),
    });
    onCommit(clamped);
    setDraft(formatNumericDraftDisplay(clamped, { min, showZero }));
  };

  const resolvedPlaceholder = placeholder ?? (min === 0 && !showZero ? '0' : undefined);
  const resolvedClassName =
    className && className.includes('placeholder:')
      ? className
      : [className, 'placeholder:text-ink-muted/50'].filter(Boolean).join(' ');

  return (
    <input
      id={id}
      type="text"
      inputMode={integer ? 'numeric' : 'decimal'}
      value={draft}
      disabled={disabled}
      className={resolvedClassName}
      aria-label={ariaLabelAttr ?? ariaLabel}
      data-testid={dataTestId}
      placeholder={resolvedPlaceholder}
      title={title}
      autoFocus={autoFocus}
      onFocus={() => { isFocusedRef.current = true; }}
      onChange={(e) => {
        const nextRaw = e.target.value;
        setDraft(nextRaw);
        const trimmed = nextRaw.trim();
        if (trimmed === '' || trimmed === '-' || trimmed === '.' || trimmed === '-.') return;
        const normalized = normalizeNumericDraftString(trimmed, integer);
        const parsed = Number(normalized);
        if (!Number.isFinite(parsed)) return;
        if (integer && !Number.isInteger(parsed)) return;
        if (min !== undefined && parsed < min) return;
        if (max !== undefined && parsed > max) return;
        onCommit(parsed);
      }}
      onBlur={(e) => {
        isFocusedRef.current = false;
        commitDraft(e.target.value);
        onDone?.();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          commitDraft(draft);
          onDone?.();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          setDraft(formatNumericDraftDisplay(value, { min, showZero }));
          onCancel?.();
        }
      }}
    />
  );
}
