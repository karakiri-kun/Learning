import { memo, useMemo, useRef, useState } from 'react';
import { Calculator, Check, Copy, Sparkles } from 'lucide-react';
import type { MathCourseId } from '../../../data/courses/mathCourses';
import { evaluateScratchText } from '../../../utils/math/scratchMathCompute';
import { MathInlineText } from '../MathInlineText';

export const SOCRATIC_STEP_DRAFT_EVENT = 'rbw:math-socratic-step-draft';

function dispatchSocraticStepDraft(text: string): void {
  if (typeof window === 'undefined' || !text.trim()) return;
  window.dispatchEvent(
    new CustomEvent<{ text: string }>(SOCRATIC_STEP_DRAFT_EVENT, {
      detail: { text: text.trim() },
    })
  );
}

/**
 * Formats a scratchpad note line so bare LaTeX commands (e.g. `\frac{1}{2}` or `\int_0^1 x dx`)
 * render smoothly through MathInlineText even if the learner omitted `$...$` delimiters.
 */
export function normalizeScratchLatexLine(line: string): string {
  const trimmed = line.trim();
  if (!trimmed) return '';
  if (trimmed.includes('$') || trimmed.includes('\\(') || trimmed.includes('\\[')) {
    return trimmed;
  }
  if (/\\(?:frac|int|sum|sqrt|mid|cdot|times|lambda|mu|sigma|omega|pi|infty|mathcal|le|ge|ne|approx|bar|hat)\b/.test(trimmed)) {
    return `$${trimmed}$`;
  }
  return trimmed;
}

const PROB_LATEX_CHIPS = [
  { label: 'frac', snippet: '$\\frac{a}{b}$' },
  { label: '∫', snippet: '$\\int_{0}^{\\infty} f(x)\\,dx$' },
  { label: '∑', snippet: '$\\sum_{k=0}^{n}$' },
  { label: 'P(A|B)', snippet: '$P(A \\mid B) = \\frac{P(B \\mid A)P(A)}{P(B)}$' },
  { label: 'E[X]', snippet: '$E[X] = $' },
  { label: 'Var', snippet: '$\\text{Var}(X) = E[X^2] - (E[X])^2$' },
] as const;

const SIGNALS_LATEX_CHIPS = [
  { label: 'frac', snippet: '$\\frac{a}{b}$' },
  { label: '∫', snippet: '$\\int_{-\\infty}^{\\infty} x(t) e^{-j\\omega t}\\,dt$' },
  { label: '∑', snippet: '$\\sum_{n=0}^{\\infty} x[n] z^{-n}$' },
  { label: 'L{x}', snippet: '$\\mathcal{L}\\{x(t)\\} = $' },
  { label: 'e^-jωt', snippet: '$e^{-j\\omega t}$' },
  { label: 'H(s)', snippet: '$H(s) = \\frac{Y(s)}{X(s)}$' },
] as const;

const LINALG_LATEX_CHIPS = [
  { label: 'aᵀb', snippet: '$\\mathbf{a}^{\\top}\\mathbf{b}$' },
  { label: '‖Ax−b‖²', snippet: '$\\|A\\mathbf{x} - \\mathbf{b}\\|^2$' },
  { label: 'Normal', snippet: '$(A^{\\top}A)\\hat{\\mathbf{x}} = A^{\\top}\\mathbf{b}$' },
  { label: 'Ridge', snippet: '$(A^{\\top}A + \\lambda I)^{-1} A^{\\top}\\mathbf{b}$' },
  { label: 'LeastNorm', snippet: '$C^{\\top}(CC^{\\top})^{-1}\\mathbf{d}$' },
  { label: '√λ', snippet: '$\\sqrt{\\lambda}$' },
] as const;

const IEEE_LATEX_CHIPS = [
  { label: 'Float', snippet: '$(-1)^s (1 + f) \\cdot 2^{E - B}$' },
  { label: 'Bias', snippet: '$B = 2^{w-1} - 1$' },
  { label: 'ULP', snippet: '$\\operatorname{ulp}(x) = 2^{e - t}$' },
  { label: 'Subnormal', snippet: '$x = (-1)^s \\cdot f \\cdot 2^{1 - B}$' },
] as const;

const MP_LATEX_CHIPS = [
  { label: 'R_LED', snippet: '$R = \\frac{V_{\\text{GPIO}} - V_F}{I_{\\text{LED}}}$' },
  { label: 'ADC Q', snippet: '$Q = \\frac{E_{\\text{FSR}}}{2^M}$' },
  { label: 'Timer', snippet: '$N_{\\text{alarm}} = \\frac{f_{\\text{APB}}}{P} \\cdot T$' },
  { label: 'UART', snippet: '$T_{\\text{tx}} = \\frac{N \\cdot 10}{\\text{Baud}}$' },
  { label: 'RMS U', snippet: '$U = \\sum \\frac{C_i}{T_i}$' },
] as const;

const ENG_MATH_LATEX_CHIPS = [
  { label: 'det', snippet: '$\\det(A) = \\sum (-1)^{i+j} a_{ij} M_{ij}$' },
  { label: 'A=PDP⁻¹', snippet: '$A = P D P^{-1}$' },
  { label: '⟨u,v⟩', snippet: '$\\langle \\mathbf{u}, \\mathbf{v} \\rangle_W$' },
  { label: '∇f', snippet: '$\\nabla f = (f_x, f_y, f_z)$' },
  { label: '∇×F', snippet: '$\\nabla \\times \\mathbf{F}$' },
  { label: '∬ F·n dS', snippet: '$\\iint_{\\partial W} \\mathbf{F}\\cdot\\mathbf{n}\\,dS = \\iiint_W \\nabla\\cdot\\mathbf{F}\\,dV$' },
] as const;

const CHIPS_BY_COURSE: Record<MathCourseId, ReadonlyArray<{ readonly label: string; readonly snippet: string }>> = {
  probability: PROB_LATEX_CHIPS,
  'signals-systems': SIGNALS_LATEX_CHIPS,
  'linear-algebra': LINALG_LATEX_CHIPS,
  'engineering-math': ENG_MATH_LATEX_CHIPS,
  ieee754: IEEE_LATEX_CHIPS,
  microprocessor: MP_LATEX_CHIPS,
  'german-reading': [
    { label: 'der/die/das', snippet: 'Nom: der/die/das/die · Akk: den/die/das/die' },
    { label: 'Dat/Gen', snippet: 'Dat: dem/der/dem/den(+n) · Gen: des(+s)/der/des(+s)/der' },
    { label: 'V2', snippet: '[Slot 1] + [V2 Verb] + [Subject] + [Rest]' },
  ],
};

const COMPUTE_QUICK_CHIPS = [
  { label: 'det(...) =', snippet: 'det([[1, 2], [3, 4]]) =' },
  { label: 'dot(...) =', snippet: 'dot([1, 2, 3], [4, 5, 6]) =' },
  { label: 'f32bits(...) =', snippet: 'f32bits(1.5) =' },
  { label: '0x... =', snippet: '0xFF + 0b1010 =' },
] as const;

interface ScratchLatexNotepadProps {
  courseId?: MathCourseId;
  notesText: string;
  noHintsMode?: boolean;
  onChangeNotes: (next: string) => void;
}

export const ScratchLatexNotepad = memo(function ScratchLatexNotepad({
  courseId = 'probability',
  notesText,
  noHintsMode = false,
  onChangeNotes,
}: ScratchLatexNotepadProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [sentLineIdx, setSentLineIdx] = useState<number | null>(null);
  const [copiedLineIdx, setCopiedLineIdx] = useState<number | null>(null);
  const chips = CHIPS_BY_COURSE[courseId];
  const computeLines = useMemo(() => evaluateScratchText(notesText), [notesText]);

  const insertSnippet = (snippet: string) => {
    const el = textareaRef.current;
    if (!el) {
      onChangeNotes(notesText.trim() ? `${notesText}\n${snippet}` : snippet);
      return;
    }
    const start = el.selectionStart ?? notesText.length;
    const end = el.selectionEnd ?? notesText.length;
    const next = `${notesText.slice(0, start)}${snippet}${notesText.slice(end)}`;
    onChangeNotes(next);
    window.requestAnimationFrame(() => {
      el.focus();
      const pos = start + snippet.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const previewLines = notesText
    .split(/\r?\n/)
    .map((raw, idx) => ({ idx, raw: raw.trim() }))
    .filter((item) => item.raw.length > 0);

  const handleCheckStep = (text: string, idx: number) => {
    const cleaned = text.replace(/^\$+|\$+$/g, '').trim();
    if (!cleaned) return;
    dispatchSocraticStepDraft(cleaned);
    setSentLineIdx(idx);
    window.setTimeout(() => setSentLineIdx(null), 1400);
  };

  const handleCopyResult = (value: string, lineIndex: number) => {
    if (!value) return;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(value).catch(() => {});
    }
    setCopiedLineIdx(lineIndex);
    window.setTimeout(() => setCopiedLineIdx(null), 1400);
  };

  return (
    <div data-testid="scratch-latex-notepad" className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Quick LaTeX + Live Compute Snippet Chips */}
      <div className="px-3.5 py-2 border-b border-subtle flex items-center gap-1.5 flex-wrap shrink-0 bg-surface-canvas/50">
        {chips.map((c) => (
          <button
            key={c.label}
            type="button"
            onClick={() => insertSnippet(c.snippet)}
            className="px-2 py-0.5 rounded bg-surface-elevated hover:bg-surface-interactive border border-subtle text-[11px] font-mono text-ink-secondary hover:text-ink-primary transition-colors"
          >
            + {c.label}
          </button>
        ))}
        <span className="h-3.5 w-px bg-subtle mx-0.5" aria-hidden="true" />
        {COMPUTE_QUICK_CHIPS.map((c) => (
          <button
            key={c.label}
            type="button"
            data-testid={`scratch-compute-chip-${c.label.split('(')[0].replace(/[^a-z0-9]/gi, '')}`}
            onClick={() => insertSnippet(c.snippet)}
            title="Insert live computational expression"
            className="px-2 py-0.5 rounded bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-[11px] font-mono text-emerald-200 transition-colors"
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Top: LaTeX & Live Compute Note Editor */}
      <div className="h-[42%] min-h-[100px] border-b border-subtle bg-surface-canvas flex flex-col">
        <textarea
          ref={textareaRef}
          data-testid="scratch-notepad-input"
          value={notesText}
          onChange={(e) => onChangeNotes(e.target.value)}
          spellCheck={false}
          className="flex-1 w-full resize-none bg-transparent p-3 text-xs font-mono leading-5 text-ink-primary placeholder:text-ink-muted/70 focus:outline-none overflow-y-auto"
        />
      </div>

      {/* Middle: Soulver-Style Live Compute Results Strip */}
      {computeLines.length > 0 && (
        <div
          data-testid="scratch-live-compute"
          className="max-h-[34%] overflow-y-auto px-3 py-2 border-b border-subtle bg-emerald-950/15 space-y-1.5 shrink-0"
        >
          <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-emerald-300/90">
            <span className="inline-flex items-center gap-1.5">
              <Calculator className="w-3 h-3" aria-hidden="true" />
              <span>Live Compute</span>
            </span>
            <span className="text-ink-muted">{computeLines.length} {computeLines.length === 1 ? 'line' : 'lines'}</span>
          </div>
          <div className="space-y-1">
            {computeLines.map((item) => (
              <div
                key={item.lineIndex}
                data-testid={`scratch-compute-row-${item.lineIndex}`}
                className="rounded-md bg-surface-elevated/90 border border-subtle px-2.5 py-1 flex items-center justify-between gap-2 text-xs font-mono"
              >
                <div className="min-w-0 flex-1 flex items-baseline gap-1.5 flex-wrap overflow-x-auto">
                  <span className="text-[11px] text-ink-muted shrink-0">L{item.lineIndex + 1}</span>
                  <span className="text-ink-secondary truncate max-w-[160px]" title={item.raw}>
                    {item.variable ? `${item.variable} = ${item.expression}` : item.expression}
                  </span>
                  <span className="text-ink-muted">→</span>
                  {item.status === 'ok' ? (
                    <>
                      <span className="text-emerald-300 font-semibold">{item.display}</span>
                      {item.hint && (
                        <span className="text-[11px] text-cyan-300/90">({item.hint})</span>
                      )}
                    </>
                  ) : (
                    <span className="text-[11px] text-amber-300">{item.error}</span>
                  )}
                </div>
                {item.status === 'ok' && (
                  <button
                    type="button"
                    data-testid={`scratch-compute-copy-${item.lineIndex}`}
                    onClick={() => handleCopyResult(item.copyValue, item.lineIndex)}
                    title={`Copy ${item.copyValue}`}
                    className="px-2 py-0.5 rounded bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-[11px] font-sans font-medium text-emerald-200 inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
                  >
                    {copiedLineIdx === item.lineIndex ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-300" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" aria-hidden="true" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bottom: Live KaTeX Typeset Preview + 1-Click Socratic Check */}
      <div
        data-testid="scratch-notepad-preview"
        className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2 bg-surface-canvas/60"
      >
        <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-ink-muted">
          <span>Live KaTeX Preview</span>
          {!noHintsMode && previewLines.length > 0 && (
            <span>Click “Check Step” to validate Socratically</span>
          )}
        </div>
        {previewLines.length === 0 ? (
          <p className="text-xs text-ink-muted/70 italic">
            Your derivation steps render here with live KaTeX math. Auto-saved per problem.
          </p>
        ) : (
          <div className="space-y-1.5">
            {previewLines.map(({ idx, raw }) => (
              <div
                key={idx}
                className="group rounded-md bg-surface-elevated/80 border border-subtle px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs text-ink-primary"
              >
                <div className="min-w-0 flex-1 overflow-x-auto leading-relaxed">
                  <MathInlineText text={normalizeScratchLatexLine(raw)} />
                </div>
                {!noHintsMode && (
                  <button
                    type="button"
                    data-testid={`scratch-check-step-${idx}`}
                    onClick={() => handleCheckStep(raw, idx)}
                    title="Send this step to Socratic Step Check (preserves Verified mastery)"
                    className="px-2 py-0.5 rounded bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/30 text-[11px] font-medium text-violet-200 inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
                  >
                    {sentLineIdx === idx ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-300" aria-hidden="true" />
                        <span>Sent</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3 h-3" aria-hidden="true" />
                        <span>Check Step</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
});
