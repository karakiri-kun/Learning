import { memo } from 'react';
import { ArrowLeft, ArrowRight, CornerDownLeft, Delete } from 'lucide-react';
import type { MathEditSpec } from '../../../utils/math/mathInputEditor';
import type { CalcDualKey } from './scratchCalcCourses';

interface ScratchCalcKeypadProps {
  readonly domainKeys: readonly CalcDualKey[];
  readonly shiftActive: boolean;
  readonly onToggleShift: () => void;
  readonly onEdit: (spec: MathEditSpec, consumeShift?: boolean) => void;
}

const KEY_BTN_BASE =
  'relative h-8 sm:h-9 rounded-md border text-xs font-mono font-medium flex items-center justify-center transition-colors select-none active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]';

const SMART_OP_ROW: readonly CalcDualKey[] = [
  {
    primary: { label: '( )', edit: { kind: 'wrap', open: '(', close: ')' }, ariaLabel: 'Wrap in parentheses' },
    shift: { label: '[ ]', edit: { kind: 'wrap', open: '[', close: ']' }, ariaLabel: 'Wrap in brackets' },
  },
  {
    primary: { label: 'a/b', edit: { kind: 'fraction' }, ariaLabel: 'Fraction template' },
    shift: { label: 'x²', edit: { kind: 'insert', text: '^2' }, ariaLabel: 'Square' },
  },
  {
    primary: { label: '^', edit: { kind: 'insert', text: '^' }, ariaLabel: 'Exponent power' },
    shift: { label: '10^', edit: { kind: 'insert', text: '10^' }, ariaLabel: 'Power of 10' },
  },
  {
    primary: { label: '√()', edit: { kind: 'wrap', open: 'sqrt(', close: ')' }, ariaLabel: 'Square root' },
    shift: { label: '∛()', edit: { kind: 'wrap', open: 'cbrt(', close: ')' }, ariaLabel: 'Cube root' },
  },
  {
    primary: { label: 'log₂', edit: { kind: 'wrap', open: 'log2(', close: ')' }, ariaLabel: 'Log base 2' },
    shift: { label: 'ln', edit: { kind: 'wrap', open: 'ln(', close: ')' }, ariaLabel: 'Natural logarithm' },
  },
];

const RIGHT_SCI_COL: readonly CalcDualKey[] = [
  {
    primary: { label: 'sin', edit: { kind: 'wrap', open: 'sin(', close: ')' }, ariaLabel: 'Sine' },
    shift: { label: 'asin', edit: { kind: 'wrap', open: 'asin(', close: ')' }, ariaLabel: 'Inverse sine' },
  },
  {
    primary: { label: 'cos', edit: { kind: 'wrap', open: 'cos(', close: ')' }, ariaLabel: 'Cosine' },
    shift: { label: 'acos', edit: { kind: 'wrap', open: 'acos(', close: ')' }, ariaLabel: 'Inverse cosine' },
  },
  {
    primary: { label: 'exp', edit: { kind: 'wrap', open: 'exp(', close: ')' }, ariaLabel: 'Exponential e^x' },
    shift: { label: 'log₁₀', edit: { kind: 'wrap', open: 'log10(', close: ')' }, ariaLabel: 'Log base 10' },
  },
];

function DualKeyButton({
  dual,
  shiftActive,
  onEdit,
  accentStyle,
  testId,
}: {
  dual: CalcDualKey;
  shiftActive: boolean;
  onEdit: (spec: MathEditSpec, consumeShift?: boolean) => void;
  accentStyle?: React.CSSProperties;
  testId?: string;
}) {
  const face = shiftActive ? dual.shift : dual.primary;
  const alt = shiftActive ? dual.primary : dual.shift;

  return (
    <button
      type="button"
      data-testid={testId}
      aria-label={face.ariaLabel ?? face.label}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => onEdit(face.edit, shiftActive)}
      style={accentStyle}
      className={`${KEY_BTN_BASE} ${
        shiftActive
          ? 'bg-amber-500/12 border-amber-400/35 text-amber-100 hover:bg-amber-500/20'
          : 'bg-white/[0.04] border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-white/[0.09]'
      }`}
    >
      <span className="absolute top-0.5 right-1 text-[8px] leading-none text-amber-300/65 pointer-events-none">
        {alt.label}
      </span>
      <span className="mt-1 text-[11px]">{face.label}</span>
    </button>
  );
}

/**
 * Casio/TI-inspired two-layer scientific keypad with one-shot [2nd] Shift toggle,
 * smart parentheses & fraction wrapping, cursor stepping (← / →), and CE / AC.
 */
export const ScratchCalcKeypad = memo(function ScratchCalcKeypad({
  domainKeys,
  shiftActive,
  onToggleShift,
  onEdit,
}: ScratchCalcKeypadProps) {
  const preventFocusLoss = (e: React.MouseEvent) => e.preventDefault();

  return (
    <div
      data-testid="scratch-calc-keypad"
      className="px-2.5 sm:px-3 py-1.5 sm:py-2 border-t border-[var(--border-subtle)] bg-[var(--surface-panel)] space-y-1 sm:space-y-1.5 shrink-0"
    >
      {/* Row 1: Course-Aware Domain Keys (Primary ↔ 2nd) */}
      <div className="grid grid-cols-5 gap-1 sm:gap-1.5">
        {domainKeys.map((dk) => (
          <DualKeyButton
            key={dk.primary.label}
            dual={dk}
            shiftActive={shiftActive}
            onEdit={onEdit}
            accentStyle={
              shiftActive
                ? undefined
                : { borderColor: 'color-mix(in srgb, var(--course-accent) 30%, transparent)' }
            }
          />
        ))}
      </div>

      {/* Row 2: Utility & Navigation Bar ([2nd] | ← | → | ⌫ | CE/AC) */}
      <div className="grid grid-cols-5 gap-1 sm:gap-1.5">
        <button
          type="button"
          data-testid="calc-key-shift"
          aria-pressed={shiftActive}
          onMouseDown={preventFocusLoss}
          onClick={onToggleShift}
          className={`${KEY_BTN_BASE} font-semibold ${
            shiftActive
              ? 'bg-amber-500/25 border-amber-400 text-amber-100'
              : 'bg-amber-500/10 border-amber-500/30 text-amber-300 hover:bg-amber-500/18'
          }`}
        >
          2nd
        </button>
        <button
          type="button"
          data-testid="calc-key-left"
          aria-label="Move cursor left"
          onMouseDown={preventFocusLoss}
          onClick={() => onEdit({ kind: 'step', delta: -1 })}
          className={`${KEY_BTN_BASE} bg-white/[0.04] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-white`}
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          data-testid="calc-key-right"
          aria-label="Move cursor right"
          onMouseDown={preventFocusLoss}
          onClick={() => onEdit({ kind: 'step', delta: 1 })}
          className={`${KEY_BTN_BASE} bg-white/[0.04] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-white`}
        >
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          data-testid="calc-key-backspace"
          aria-label="Backspace"
          onMouseDown={preventFocusLoss}
          onClick={() => onEdit({ kind: 'backspace' })}
          className={`${KEY_BTN_BASE} bg-white/[0.04] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-white`}
        >
          <Delete className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          data-testid="calc-key-clear"
          aria-label={shiftActive ? 'Clear entire calculator sheet' : 'Clear current line'}
          onMouseDown={preventFocusLoss}
          onClick={() => onEdit({ kind: shiftActive ? 'clear-all' : 'clear-line' }, shiftActive)}
          className={`${KEY_BTN_BASE} bg-rose-500/10 border-rose-500/25 text-rose-300 hover:bg-rose-500/20`}
        >
          <span className="absolute top-0.5 right-1 text-[8px] leading-none text-amber-300/70 pointer-events-none">
            {shiftActive ? 'CE' : 'AC'}
          </span>
          <span className="mt-1 text-[11px]">{shiftActive ? 'AC' : 'CE'}</span>
        </button>
      </div>

      {/* Row 3: Smart Parentheses, Fraction & Powers (Primary ↔ 2nd) */}
      <div className="grid grid-cols-5 gap-1 sm:gap-1.5">
        {SMART_OP_ROW.map((dk, i) => (
          <DualKeyButton
            key={dk.primary.label}
            dual={dk}
            shiftActive={shiftActive}
            onEdit={onEdit}
            testId={i === 0 ? 'calc-key-parens' : i === 1 ? 'calc-key-frac' : undefined}
          />
        ))}
      </div>

      {/* Rows 4–7: Numeric + Operators + Scientific Column */}
      <div className="grid grid-cols-5 gap-1 sm:gap-1.5">
        <button type="button" data-testid="calc-key-7" onMouseDown={preventFocusLoss} onClick={() => onEdit({ kind: 'insert', text: '7' })} className={`${KEY_BTN_BASE} bg-[var(--surface-elevated)] border-[var(--border-subtle)] text-white hover:bg-white/[0.1]`}>7</button>
        <button type="button" data-testid="calc-key-8" onMouseDown={preventFocusLoss} onClick={() => onEdit({ kind: 'insert', text: '8' })} className={`${KEY_BTN_BASE} bg-[var(--surface-elevated)] border-[var(--border-subtle)] text-white hover:bg-white/[0.1]`}>8</button>
        <button type="button" data-testid="calc-key-9" onMouseDown={preventFocusLoss} onClick={() => onEdit({ kind: 'insert', text: '9' })} className={`${KEY_BTN_BASE} bg-[var(--surface-elevated)] border-[var(--border-subtle)] text-white hover:bg-white/[0.1]`}>9</button>
        <button type="button" data-testid="calc-key-div" onMouseDown={preventFocusLoss} onClick={() => onEdit({ kind: 'insert', text: ' / ' })} aria-label="Divide" className={`${KEY_BTN_BASE} bg-white/[0.05] border-[var(--border-subtle)] text-sky-300 hover:bg-white/[0.11]`}>÷</button>
        <DualKeyButton dual={RIGHT_SCI_COL[0]} shiftActive={shiftActive} onEdit={onEdit} />

        <button type="button" data-testid="calc-key-4" onMouseDown={preventFocusLoss} onClick={() => onEdit({ kind: 'insert', text: '4' })} className={`${KEY_BTN_BASE} bg-[var(--surface-elevated)] border-[var(--border-subtle)] text-white hover:bg-white/[0.1]`}>4</button>
        <button type="button" data-testid="calc-key-5" onMouseDown={preventFocusLoss} onClick={() => onEdit({ kind: 'insert', text: '5' })} className={`${KEY_BTN_BASE} bg-[var(--surface-elevated)] border-[var(--border-subtle)] text-white hover:bg-white/[0.1]`}>5</button>
        <button type="button" data-testid="calc-key-6" onMouseDown={preventFocusLoss} onClick={() => onEdit({ kind: 'insert', text: '6' })} className={`${KEY_BTN_BASE} bg-[var(--surface-elevated)] border-[var(--border-subtle)] text-white hover:bg-white/[0.1]`}>6</button>
        <button type="button" data-testid="calc-key-mul" onMouseDown={preventFocusLoss} onClick={() => onEdit({ kind: 'insert', text: ' * ' })} aria-label="Multiply" className={`${KEY_BTN_BASE} bg-white/[0.05] border-[var(--border-subtle)] text-sky-300 hover:bg-white/[0.11]`}>×</button>
        <DualKeyButton dual={RIGHT_SCI_COL[1]} shiftActive={shiftActive} onEdit={onEdit} />

        <button type="button" data-testid="calc-key-1" onMouseDown={preventFocusLoss} onClick={() => onEdit({ kind: 'insert', text: '1' })} className={`${KEY_BTN_BASE} bg-[var(--surface-elevated)] border-[var(--border-subtle)] text-white hover:bg-white/[0.1]`}>1</button>
        <button type="button" data-testid="calc-key-2" onMouseDown={preventFocusLoss} onClick={() => onEdit({ kind: 'insert', text: '2' })} className={`${KEY_BTN_BASE} bg-[var(--surface-elevated)] border-[var(--border-subtle)] text-white hover:bg-white/[0.1]`}>2</button>
        <button type="button" data-testid="calc-key-3" onMouseDown={preventFocusLoss} onClick={() => onEdit({ kind: 'insert', text: '3' })} className={`${KEY_BTN_BASE} bg-[var(--surface-elevated)] border-[var(--border-subtle)] text-white hover:bg-white/[0.1]`}>3</button>
        <button type="button" data-testid="calc-key-sub" onMouseDown={preventFocusLoss} onClick={() => onEdit({ kind: 'insert', text: ' - ' })} aria-label="Subtract" className={`${KEY_BTN_BASE} bg-white/[0.05] border-[var(--border-subtle)] text-sky-300 hover:bg-white/[0.11]`}>−</button>
        <DualKeyButton dual={RIGHT_SCI_COL[2]} shiftActive={shiftActive} onEdit={onEdit} />

        <button type="button" data-testid="calc-key-0" onMouseDown={preventFocusLoss} onClick={() => onEdit({ kind: 'insert', text: '0' })} className={`${KEY_BTN_BASE} bg-[var(--surface-elevated)] border-[var(--border-subtle)] text-white hover:bg-white/[0.1]`}>0</button>
        <button type="button" data-testid="calc-key-dot" onMouseDown={preventFocusLoss} onClick={() => onEdit({ kind: 'insert', text: '.' })} className={`${KEY_BTN_BASE} bg-[var(--surface-elevated)] border-[var(--border-subtle)] text-white hover:bg-white/[0.1]`}>.</button>
        <DualKeyButton
          dual={{
            primary: { label: 'ans', edit: { kind: 'insert', text: 'ans' }, ariaLabel: 'Previous answer' },
            shift: { label: 'e', edit: { kind: 'insert', text: 'e' }, ariaLabel: 'Euler constant e' },
          }}
          shiftActive={shiftActive}
          onEdit={onEdit}
        />
        <button type="button" data-testid="calc-key-add" onMouseDown={preventFocusLoss} onClick={() => onEdit({ kind: 'insert', text: ' + ' })} aria-label="Add" className={`${KEY_BTN_BASE} bg-white/[0.05] border-[var(--border-subtle)] text-sky-300 hover:bg-white/[0.11]`}>+</button>
        <button
          type="button"
          data-testid="calc-key-enter"
          onMouseDown={preventFocusLoss}
          onClick={() => onEdit({ kind: 'insert', text: '\n' })}
          aria-label="New line and evaluate"
          style={{ backgroundColor: 'var(--course-accent)', color: 'var(--course-accent-fg)' }}
          className={`${KEY_BTN_BASE} border-transparent font-semibold hover:brightness-110`}
        >
          <CornerDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
});
