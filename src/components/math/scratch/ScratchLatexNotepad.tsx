import { memo, useRef, useState } from 'react';
import { Check, Sparkles } from 'lucide-react';
import type { MathCourseId } from '../../../data/courses/mathCourses';
import { MathInlineText } from '../MathInlineText';

export const SOCRATIC_STEP_DRAFT_EVENT = 'rbw:math-socratic-step-draft';

export function dispatchSocraticStepDraft(text: string): void {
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
};

const PLACEHOLDER_BY_COURSE: Record<MathCourseId, string> = {
  probability:
    'Write derivation steps in plain text or LaTeX:\n$P(A \\mid B) = \\frac{P(B \\mid A)P(A)}{P(B)}$\n$\\int_0^1 2x\\,dx = 1$',
  'signals-systems':
    'Write derivation steps in plain text or LaTeX:\n$H(s) = \\frac{1}{s+2}$\nROC: $\\text{Re}(s) > -2$',
  'linear-algebra':
    'Write derivation steps in plain text or LaTeX:\n$\\hat{x} = (A^T A)^{-1} A^T b$\n$\\|Ax - b\\|_2^2 + \\lambda\\|x\\|_2^2$',
  'engineering-math':
    'Write derivation steps in plain text or LaTeX:\n$\\det(A - \\lambda I) = 0$\n$\\iint_{\\partial W} \\mathbf{F}\\cdot\\mathbf{n}\\,dS = \\iiint_W (\\nabla\\cdot\\mathbf{F})\\,dV$',
  ieee754:
    'Write derivation steps in plain text or LaTeX:\n$E = e + 127$\n$x = (-1)^s (1 + f) \\cdot 2^{E-127}$',
  microprocessor:
    'Write derivation steps in plain text or LaTeX:\n$R = \\frac{3.0 - 2.0}{0.01} = 100\\,\\Omega$\n$N_{\\text{alarm}} = \\frac{80\\text{ MHz}}{80} \\cdot 25\\text{ ms}$',
};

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
  const chips = CHIPS_BY_COURSE[courseId];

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

  return (
    <div data-testid="scratch-latex-notepad" className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Quick LaTeX Snippet Chips */}
      <div className="px-3.5 py-2 border-b border-[var(--border-subtle)] flex items-center gap-1.5 flex-wrap shrink-0 bg-black/15">
        {chips.map((c) => (
          <button
            key={c.label}
            type="button"
            onClick={() => insertSnippet(c.snippet)}
            className="px-2 py-0.5 rounded bg-white/[0.05] hover:bg-white/[0.11] border border-[var(--border-subtle)] text-[10.5px] font-mono text-[var(--text-secondary)] hover:text-white transition-colors"
          >
            + {c.label}
          </button>
        ))}
      </div>

      {/* Top: LaTeX Note Editor */}
      <div className="h-[46%] min-h-[100px] border-b border-[var(--border-subtle)] bg-[var(--surface-canvas)] flex flex-col">
        <textarea
          ref={textareaRef}
          data-testid="scratch-notepad-input"
          value={notesText}
          onChange={(e) => onChangeNotes(e.target.value)}
          spellCheck={false}
          placeholder={PLACEHOLDER_BY_COURSE[courseId]}
          className="flex-1 w-full resize-none bg-transparent p-3 text-xs font-mono leading-5 text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/70 focus:outline-none overflow-y-auto"
        />
      </div>

      {/* Bottom: Live KaTeX Typeset Preview + 1-Click Socratic Check */}
      <div
        data-testid="scratch-notepad-preview"
        className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2 bg-black/20"
      >
        <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
          <span>Live KaTeX Preview</span>
          {!noHintsMode && previewLines.length > 0 && (
            <span>Click “Check Step” to validate Socratically</span>
          )}
        </div>
        {previewLines.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]/70 italic">
            Your derivation steps render here with live KaTeX math. Auto-saved per problem.
          </p>
        ) : (
          <div className="space-y-1.5">
            {previewLines.map(({ idx, raw }) => (
              <div
                key={idx}
                className="group rounded-md bg-[var(--surface-elevated)]/70 border border-[var(--border-subtle)] px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs text-[var(--text-primary)]"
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
                    className="px-2 py-0.5 rounded bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/30 text-[10.5px] font-medium text-violet-200 inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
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
