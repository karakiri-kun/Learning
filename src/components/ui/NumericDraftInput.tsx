import { useEffect, useRef, useState } from 'react';

export interface ParseNumericDraftOptions {
  min?: number;
  max?: number;
  integer?: boolean;
  fallback: number;
}

export function parseAndClampNumericDraft(
  raw: string,
  opts: ParseNumericDraftOptions
): number {
  const trimmed = raw.trim();
  if (trimmed === '') return opts.fallback;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) return opts.fallback;
  let next = opts.integer ? Math.round(parsed) : parsed;
  if (opts.min !== undefined && next < opts.min) next = opts.min;
  if (opts.max !== undefined && next > opts.max) next = opts.max;
  return next;
}

export interface NumericDraftInputProps {
  value: number;
  onCommit: (next: number) => void;
  min?: number;
  max?: number;
  integer?: boolean;
  fallback?: number;
  id?: string;
  className?: string;
  disabled?: boolean;
  ariaLabel?: string;
  'aria-label'?: string;
  'data-testid'?: string;
  placeholder?: string;
  title?: string;
}

export function NumericDraftInput({
  value,
  onCommit,
  min,
  max,
  integer = false,
  fallback,
  id,
  className,
  disabled,
  ariaLabel,
  'aria-label': ariaLabelAttr,
  'data-testid': dataTestId,
  placeholder,
  title,
}: NumericDraftInputProps) {
  const [draft, setDraft] = useState<string>(() => String(value));
  const isFocusedRef = useRef(false);

  useEffect(() => {
    if (!isFocusedRef.current) setDraft(String(value));
  }, [value]);

  const commitDraft = (raw: string) => {
    const clamped = parseAndClampNumericDraft(raw, {
      min,
      max,
      integer,
      fallback: fallback ?? value,
    });
    onCommit(clamped);
    setDraft(String(clamped));
  };

  return (
    <input
      id={id}
      type="text"
      inputMode={integer ? 'numeric' : 'decimal'}
      value={draft}
      disabled={disabled}
      className={className}
      aria-label={ariaLabelAttr ?? ariaLabel}
      data-testid={dataTestId}
      placeholder={placeholder}
      title={title}
      onFocus={() => { isFocusedRef.current = true; }}
      onChange={(e) => {
        const nextRaw = e.target.value;
        setDraft(nextRaw);
        const trimmed = nextRaw.trim();
        if (trimmed === '' || trimmed === '-' || trimmed === '.' || trimmed === '-.') return;
        const parsed = Number(trimmed);
        if (!Number.isFinite(parsed)) return;
        if (integer && !Number.isInteger(parsed)) return;
        if (min !== undefined && parsed < min) return;
        if (max !== undefined && parsed > max) return;
        onCommit(parsed);
      }}
      onBlur={(e) => { isFocusedRef.current = false; commitDraft(e.target.value); }}
      onKeyDown={(e) => { if (e.key === 'Enter') commitDraft(draft); }}
    />
  );
}
