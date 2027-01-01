import { useState } from 'react';
import { Pencil } from 'lucide-react';
import { NumericDraftInput } from './NumericDraftInput';

export type MorphingFieldMode = 'display' | 'input' | 'morph';

export interface MorphingNumericFieldProps {
  value: number;
  formatDisplay: (value: number) => string;
  mode?: MorphingFieldMode;
  onCommit?: (next: number) => void;
  min?: number;
  max?: number;
  integer?: boolean;
  fallback?: number;
  ariaLabel?: string;
  'aria-label'?: string;
  'data-testid'?: string;
  displayClassName?: string;
  inputClassName?: string;
  placeholder?: string;
  title?: string;
}

const DEFAULT_MORPH_DISPLAY_CLASS =
  'group inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-right font-mono tabular-nums text-sm font-semibold text-ink-primary hover:bg-surface-elevated transition-colors cursor-pointer';

const DEFAULT_INPUT_CLASS =
  'w-32 rounded-lg border border-brand-accent bg-surface-canvas px-2.5 py-1 text-right font-mono tabular-nums text-xs text-ink-primary focus:outline-none';

export function MorphingNumericField({
  value,
  formatDisplay,
  mode = 'morph',
  onCommit,
  min,
  max,
  integer = false,
  fallback,
  ariaLabel,
  'aria-label': ariaLabelAttr,
  'data-testid': dataTestId,
  displayClassName,
  inputClassName,
  placeholder,
  title,
}: MorphingNumericFieldProps) {
  const [editing, setEditing] = useState(false);
  const resolvedAriaLabel = ariaLabelAttr ?? ariaLabel;
  const formatted = formatDisplay(value);

  if (mode === 'display') {
    return (
      <span
        className={displayClassName ?? 'font-mono tabular-nums text-sm font-semibold text-ink-primary'}
        data-testid={dataTestId}
        title={title}
      >
        {formatted}
      </span>
    );
  }

  if (mode === 'input') {
    return (
      <NumericDraftInput
        value={value}
        onCommit={onCommit ?? (() => {})}
        min={min}
        max={max}
        integer={integer}
        fallback={fallback}
        ariaLabel={resolvedAriaLabel}
        data-testid={dataTestId}
        placeholder={placeholder}
        title={title}
        className={inputClassName ?? DEFAULT_INPUT_CLASS}
      />
    );
  }

  if (editing) {
    return (
      <NumericDraftInput
        value={value}
        onCommit={onCommit ?? (() => {})}
        min={min}
        max={max}
        integer={integer}
        fallback={fallback}
        ariaLabel={resolvedAriaLabel}
        data-testid={dataTestId}
        placeholder={placeholder}
        title={title}
        autoFocus
        onDone={() => setEditing(false)}
        onCancel={() => setEditing(false)}
        className={inputClassName ?? DEFAULT_INPUT_CLASS}
      />
    );
  }

  return (
    <button
      type="button"
      onClick={() => setEditing(true)}
      aria-label={resolvedAriaLabel ? `Edit ${resolvedAriaLabel}: ${formatted}` : `Edit ${formatted}`}
      data-testid={dataTestId}
      title={title ?? 'Click to edit'}
      className={displayClassName ?? DEFAULT_MORPH_DISPLAY_CLASS}
    >
      <span>{formatted}</span>
      <Pencil
        className="w-3 h-3 text-ink-muted opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity shrink-0"
        aria-hidden="true"
      />
    </button>
  );
}
