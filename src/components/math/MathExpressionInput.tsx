import { memo, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { AlertTriangle, ArrowLeft, ArrowRight, Delete } from 'lucide-react';
import {
  applyMathEdit,
  handleMathInputKeyDown,
  type MathEditOutcome,
  type MathEditSpec,
} from '../../utils/math/mathInputEditor';
import {
  formatInputToPreviewLatex,
  lintMathInputSyntax,
} from '../../utils/math/mathInputPreview';
import { MathFormula } from './MathFormula';

interface MathExpressionInputProps {
  readonly id?: string;
  readonly testId?: string;
  readonly ariaLabel?: string;
  readonly value: string;
  readonly disabled?: boolean;
  readonly placeholder?: string;
  readonly className?: string;
  readonly onChange: (next: string) => void;
  readonly onEnter?: () => void;
}

interface QuickSymKey {
  readonly primary: { readonly label: string; readonly edit: MathEditSpec; readonly aria?: string };
  readonly shift: { readonly label: string; readonly edit: MathEditSpec; readonly aria?: string };
}

const SYMBOL_BAR_KEYS: readonly QuickSymKey[] = [
  {
    primary: { label: '( )', edit: { kind: 'wrap', open: '(', close: ')' }, aria: 'Parentheses' },
    shift: { label: '[ ]', edit: { kind: 'wrap', open: '[', close: ']' }, aria: 'Brackets' },
  },
  {
    primary: { label: 'a/b', edit: { kind: 'fraction' }, aria: 'Fraction' },
    shift: { label: 'x²', edit: { kind: 'insert', text: '^2' }, aria: 'Square' },
  },
  {
    primary: { label: '^', edit: { kind: 'insert', text: '^' }, aria: 'Power' },
    shift: { label: '2^', edit: { kind: 'insert', text: '2^' }, aria: 'Power of 2' },
  },
  {
    primary: { label: '√()', edit: { kind: 'wrap', open: 'sqrt(', close: ')' }, aria: 'Square root' },
    shift: { label: '∛()', edit: { kind: 'wrap', open: 'cbrt(', close: ')' }, aria: 'Cube root' },
  },
  {
    primary: { label: 'π', edit: { kind: 'insert', text: 'pi' }, aria: 'Pi' },
    shift: { label: 'e^()', edit: { kind: 'wrap', open: 'exp(', close: ')' }, aria: 'Exponential' },
  },
  {
    primary: { label: '0x', edit: { kind: 'insert', text: '0x' }, aria: 'Hex prefix' },
    shift: { label: '<<', edit: { kind: 'insert', text: ' << ' }, aria: 'Bit shift left' },
  },
];

/**
 * Ergonomic math expression input with keyboard smart-parens (`(`, `)`, `Ctrl+Shift+9`)
 * and a compact dual-layer [2nd] quick-symbol bar for parentheses, fractions, roots, and cursor stepping.
 */
export const MathExpressionInput = memo(function MathExpressionInput({
  id,
  testId,
  ariaLabel,
  value,
  disabled = false,
  placeholder,
  className,
  onChange,
  onEnter,
}: MathExpressionInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [shiftActive, setShiftActive] = useState(false);

  const hasInput = value.trim().length > 0;
  const previewLatex = useMemo(
    () => (hasInput ? formatInputToPreviewLatex(value) : null),
    [hasInput, value]
  );
  const syntaxWarnings = useMemo(
    () => (hasInput ? lintMathInputSyntax(value) : []),
    [hasInput, value]
  );

  const applyOutcome = (outcome: MathEditOutcome) => {
    onChange(outcome.value);
    const el = inputRef.current;
    if (!el) return;
    window.requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(outcome.nextStart, outcome.nextEnd);
    });
  };

  const handleEdit = (spec: MathEditSpec, consumeShift = false) => {
    if (disabled) return;
    const el = inputRef.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    applyOutcome(applyMathEdit(value, start, end, spec));
    if (consumeShift) setShiftActive(false);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && onEnter) {
      e.preventDefault();
      onEnter();
      return;
    }
    if (e.key === 'F2') {
      e.preventDefault();
      setShiftActive((v) => !v);
      return;
    }
    handleMathInputKeyDown(e, value, applyOutcome);
  };

  const preventFocus = (e: React.MouseEvent) => e.preventDefault();

  return (
    <div className="flex-1 min-w-0 space-y-1.5">
      <input
        ref={inputRef}
        id={id}
        data-testid={testId}
        aria-label={ariaLabel}
        type="text"
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        className={
          className ??
          'w-full px-3.5 py-2.5 rounded-lg bg-surface-panel/70 border border-strong text-sm font-mono text-ink-primary placeholder:text-ink-muted focus:outline-none focus:border-[var(--course-accent)] transition-colors disabled:opacity-60'
        }
      />

      {!disabled && (
        <div
          data-testid="math-expression-symbol-bar"
          className="flex items-center gap-1 flex-wrap text-[11px] font-mono"
        >
          <button
            type="button"
            aria-pressed={shiftActive}
            onMouseDown={preventFocus}
            onClick={() => setShiftActive((v) => !v)}
            className={`px-2 py-0.5 rounded border font-semibold transition-colors ${
              shiftActive
                ? 'bg-amber-500/25 border-amber-400 text-amber-100'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-300 hover:bg-amber-500/18'
            }`}
          >
            2nd
          </button>
          {SYMBOL_BAR_KEYS.map((k) => {
            const face = shiftActive ? k.shift : k.primary;
            return (
              <button
                key={k.primary.label}
                type="button"
                aria-label={face.aria ?? face.label}
                onMouseDown={preventFocus}
                onClick={() => handleEdit(face.edit, shiftActive)}
                className={`px-2 py-0.5 rounded border transition-colors ${
                  shiftActive
                    ? 'bg-amber-500/10 border-amber-400/30 text-amber-100 hover:bg-amber-500/20'
                    : 'bg-white/[0.04] border-white/[0.09] text-ink-secondary hover:text-white hover:bg-white/[0.09]'
                }`}
              >
                {face.label}
              </button>
            );
          })}
          <button
            type="button"
            aria-label="Move cursor left"
            onMouseDown={preventFocus}
            onClick={() => handleEdit({ kind: 'step', delta: -1 })}
            className="px-1.5 py-0.5 rounded border border-white/[0.08] bg-white/[0.03] text-ink-muted hover:text-white"
          >
            <ArrowLeft className="w-3 h-3" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Move cursor right"
            onMouseDown={preventFocus}
            onClick={() => handleEdit({ kind: 'step', delta: 1 })}
            className="px-1.5 py-0.5 rounded border border-white/[0.08] bg-white/[0.03] text-ink-muted hover:text-white"
          >
            <ArrowRight className="w-3 h-3" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Backspace"
            onMouseDown={preventFocus}
            onClick={() => handleEdit({ kind: 'backspace' })}
            className="px-1.5 py-0.5 rounded border border-white/[0.08] bg-white/[0.03] text-ink-muted hover:text-white"
          >
            <Delete className="w-3 h-3" aria-hidden="true" />
          </button>
        </div>
      )}

      {hasInput && previewLatex && (
        <div
          data-testid="math-input-live-preview"
          className="flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs text-ink-secondary overflow-x-auto"
        >
          <span className="shrink-0 text-[11px] uppercase tracking-wider font-semibold text-ink-muted">
            Preview
          </span>
          <MathFormula expression={previewLatex} className="text-ink-primary" />
        </div>
      )}

      {!disabled && syntaxWarnings.length > 0 && (
        <div
          data-testid="math-input-syntax-warning"
          role="status"
          aria-live="polite"
          className="flex flex-col gap-1 px-2.5 py-1.5 rounded-md bg-amber-500/10 border border-amber-500/35 text-xs text-amber-200"
        >
          {syntaxWarnings.map((warning) => (
            <div key={`${warning.kind}-${warning.message}`} className="flex items-start gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-400" aria-hidden="true" />
              <span>{warning.message}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
});
