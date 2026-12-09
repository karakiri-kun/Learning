import { memo, useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, HelpCircle, Loader2, ShieldCheck, Sparkles } from 'lucide-react';
import type { MathModuleSpec, MathProblem } from '../../types/course';
import {
  checkMathStepSocratically,
  type SocraticStepResult,
} from '../../utils/math/socraticStepChecker';
import { SOCRATIC_STEP_DRAFT_EVENT } from './scratch/ScratchLatexNotepad';

interface MathSocraticStepCheckProps {
  module: MathModuleSpec;
  problem: MathProblem;
  isOpen: boolean;
}

export const MathSocraticStepCheck = memo(function MathSocraticStepCheck({
  module,
  problem,
  isOpen,
}: MathSocraticStepCheckProps) {
  const [stepText, setStepText] = useState('');
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<SocraticStepResult | null>(null);

  const runCheck = useCallback(
    async (textToCheck: string) => {
      if (!textToCheck.trim()) return;
      setChecking(true);
      try {
        const outcome = await checkMathStepSocratically({
          stepText: textToCheck,
          module,
          problem,
        });
        setResult(outcome);
      } finally {
        setChecking(false);
      }
    },
    [module, problem]
  );

  useEffect(() => {
    setStepText('');
    setChecking(false);
    setResult(null);
  }, [problem.id]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onScratchDraft = (ev: Event) => {
      const detail = (ev as CustomEvent<{ text?: string }>).detail;
      const incoming = detail?.text?.trim();
      if (!incoming) return;
      setStepText(incoming);
      void runCheck(incoming);
    };
    window.addEventListener(SOCRATIC_STEP_DRAFT_EVENT, onScratchDraft);
    return () => window.removeEventListener(SOCRATIC_STEP_DRAFT_EVENT, onScratchDraft);
  }, [runCheck]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stepText.trim() || checking) return;
    await runCheck(stepText);
  };

  const verdictStyle =
    result?.verdict === 'on-track'
      ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
      : result?.verdict === 'misconception'
        ? 'bg-rose-500/10 border-rose-500/35 text-rose-200'
        : 'bg-amber-500/10 border-amber-500/35 text-amber-200';

  return (
    <div
      data-testid="math-socratic-step-check"
      className="rounded-xl bg-[var(--surface-elevated)] border border-violet-500/25 p-4 space-y-3"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-violet-300" aria-hidden="true" />
          <span>Socratic Step Check — Validate Your Next Step</span>
        </div>
        <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 inline-flex items-center gap-1">
          <ShieldCheck className="w-3 h-3" aria-hidden="true" />
          Preserves Verified Mastery
        </span>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="flex items-center gap-2">
        <input
          type="text"
          data-testid="socratic-step-input"
          value={stepText}
          onChange={(e) => setStepText(e.target.value)}
          placeholder="Type your next step (e.g. integral bounds, Bayes numerator, transform pair)…"
          aria-label="Intermediate math step to validate"
          className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-black/30 border border-[var(--border-subtle)] text-xs font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-violet-400"
        />
        <button
          type="submit"
          data-testid="socratic-step-submit"
          disabled={checking || !stepText.trim()}
          className="px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-violet-600 hover:bg-violet-500 disabled:opacity-45 inline-flex items-center gap-1.5 shrink-0 transition-colors"
        >
          {checking && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
          <span>{checking ? 'Checking…' : 'Check Step'}</span>
        </button>
      </form>

      {result && (
        <div className={`rounded-lg border p-3 space-y-1.5 text-xs ${verdictStyle}`}>
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold inline-flex items-center gap-1.5">
              {result.verdict === 'on-track' ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              ) : result.verdict === 'misconception' ? (
                <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
              ) : (
                <HelpCircle className="w-3.5 h-3.5 text-amber-400" />
              )}
              <span>
                {result.verdict === 'on-track'
                  ? 'On Track'
                  : result.verdict === 'misconception'
                    ? 'Check Sign / Bounds / Assumption'
                    : 'Socratic Nudge'}
              </span>
            </span>
            <span className="text-[10px] font-mono opacity-75">
              {result.source === 'local-ai'
                ? 'Local AI ($0)'
                : result.source === 'cloud-ai'
                  ? 'Cloud AI'
                  : 'Offline Check'}
            </span>
          </div>
          <p className="leading-relaxed text-[var(--text-primary)]">{result.feedback}</p>
          <p className="text-[11px] opacity-90 italic">Next question: {result.nextQuestion}</p>
        </div>
      )}
    </div>
  );
});
