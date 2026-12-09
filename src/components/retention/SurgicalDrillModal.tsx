import { memo, useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Crosshair,
  RotateCcw,
  ShieldAlert,
  X,
  XCircle,
} from 'lucide-react';
import type { SurgicalDrillItem } from '../../utils/diagnostics/surgicalDrillEngine';
import { verifyMathProblemAnswer } from '../../utils/math/mathAnswerVerifier';
import { useMathLabKeyboardFlow } from '../../hooks/math/useMathLabKeyboardFlow';
import { playTactileCue } from '../../utils/audioChime';
import { MathInlineText } from '../math/MathInlineText';

interface SurgicalDrillModalProps {
  isOpen: boolean;
  items: readonly SurgicalDrillItem[];
  onGraduateItem: (item: SurgicalDrillItem) => void;
  onRecordMiss?: (item: SurgicalDrillItem, errorCode?: string) => void;
  onRestart?: () => void;
  onClose: () => void;
}

export const SurgicalDrillModal = memo(function SurgicalDrillModal({
  isOpen,
  items,
  onGraduateItem,
  onRecordMiss,
  onRestart,
  onClose,
}: SurgicalDrillModalProps) {
  const [index, setIndex] = useState(0);
  const [answerText, setAnswerText] = useState('');
  const [selectedChoiceId, setSelectedChoiceId] = useState('');
  const [feedback, setFeedback] = useState<{ passed: boolean; message: string } | null>(null);
  const [resultsById, setResultsById] = useState<Record<string, boolean>>({});
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setIndex(0);
      setAnswerText('');
      setSelectedChoiceId('');
      setFeedback(null);
      setResultsById({});
      setFinished(false);
    }
  }, [isOpen, items]);

  const current = items[index];
  const passedCount = Object.values(resultsById).filter(Boolean).length;
  const isChoice =
    Boolean(current) &&
    (current.kind === 'trap' || current.problem.answerSpec.kind === 'choice');
  const choices =
    current?.kind === 'trap'
      ? current.trap.choices
      : current?.kind === 'problem' && current.problem.answerSpec.kind === 'choice'
        ? current.problem.answerSpec.choices
        : [];

  const submitCurrent = () => {
    if (!current || feedback) return;

    if (current.kind === 'trap') {
      if (!selectedChoiceId) return;
      const passed = selectedChoiceId === current.trap.correctChoiceId;
      setResultsById((prev) => ({ ...prev, [current.itemId]: passed }));
      if (passed) {
        playTactileCue('pass');
        onGraduateItem(current);
      } else {
        onRecordMiss?.(current, 'wrong-choice');
      }
      setFeedback({
        passed,
        message: passed
          ? `Verified Cold! ${current.trap.examRule}`
          : `Missed — ${current.trap.explanation}`,
      });
      return;
    }

    const raw =
      current.problem.answerSpec.kind === 'choice' ? selectedChoiceId : answerText.trim();
    if (!raw) return;
    const outcome = verifyMathProblemAnswer(current.problem, raw);
    setResultsById((prev) => ({ ...prev, [current.itemId]: outcome.passed }));
    if (outcome.passed) {
      playTactileCue('pass');
      onGraduateItem(current);
    } else {
      onRecordMiss?.(current, outcome.errorCode);
    }
    setFeedback({
      passed: outcome.passed,
      message: outcome.formatTip
        ? `${outcome.feedback} ${outcome.formatTip}`
        : outcome.feedback,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitCurrent();
  };

  const handleNext = () => {
    if (index + 1 < items.length) {
      setIndex((i) => i + 1);
      setAnswerText('');
      setSelectedChoiceId('');
      setFeedback(null);
    } else {
      playTactileCue('stage-unlock');
      setFinished(true);
    }
  };

  useMathLabKeyboardFlow({
    enabled: isOpen,
    scope: 'modal',
    itemKey: current?.itemId ?? 'done',
    isSolved: Boolean(feedback),
    choiceIds: isChoice && !finished ? choices.map((c) => c.id) : [],
    canSubmitChoice: Boolean(isChoice && selectedChoiceId && !feedback && !finished),
    canAdvance: Boolean(feedback && !finished),
    inputSelector: '[data-testid="surgical-answer-input"]',
    onSelectChoice: (id) => setSelectedChoiceId(id),
    onSubmit: submitCurrent,
    onNext: handleNext,
    onEscape: onClose,
  });

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="5Q Surgical Remediation Sprint"
      data-testid="surgical-drill-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl bg-[var(--surface-panel)] border border-[var(--border-strong)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Crosshair className="w-4 h-4 text-rose-300 shrink-0" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)] truncate">
              Surgical Remediation Sprint
            </h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono uppercase bg-rose-500/15 text-rose-300 border border-rose-500/30">
              No Hints · Cold Verify
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Surgical Drill"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-white hover:bg-white/[0.06]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4">
          {items.length === 0 ? (
            <div className="text-center py-8 space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                No weak spots found!
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                Your tracked items are verified and above retention thresholds.
              </p>
            </div>
          ) : finished ? (
            <div className="space-y-4">
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-4 flex items-center justify-between gap-4 flex-wrap">
                <div>
                  <div className="text-xs font-mono uppercase text-emerald-300">
                    Sprint Complete
                  </div>
                  <div className="text-xl font-bold text-white tabular-nums">
                    {passedCount} / {items.length} graduated to Verified Cold
                  </div>
                </div>
                {onRestart && (
                  <button
                    type="button"
                    onClick={onRestart}
                    className="px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-violet-600 hover:bg-violet-500 inline-flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Run Next 5Q Sprint</span>
                  </button>
                )}
              </div>

              <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-black/25 overflow-hidden">
                {items.map((it) => {
                  const ok = Boolean(resultsById[it.itemId]);
                  const title = it.kind === 'trap' ? it.trap.title : it.problem.title;
                  return (
                    <div
                      key={it.itemId}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-[var(--text-primary)] truncate">
                          {title}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] truncate">
                          {it.moduleLabel} · {it.reasonBadge}
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-[11px] shrink-0 ${
                          ok
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-rose-500/15 text-rose-300'
                        }`}
                      >
                        {ok ? 'Verified ✓' : 'Needs Review'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : current ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Progress & Reason Strip */}
              <div className="flex items-center justify-between gap-2 flex-wrap text-xs font-mono">
                <span className="text-[var(--text-muted)]">
                  Target {index + 1} / {items.length} ·{' '}
                  <span className="text-[var(--text-secondary)]">{current.moduleLabel}</span>
                </span>
                <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[11px] inline-flex items-center gap-1">
                  <ShieldAlert className="w-3 h-3" />
                  {current.reasonBadge}
                </span>
              </div>

              {/* Prompt */}
              <div className="space-y-2">
                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                  {current.kind === 'trap' ? current.trap.title : current.problem.title}
                </h3>
                <div className="rounded-xl bg-black/30 border border-[var(--border-subtle)] p-4 text-sm text-[var(--text-primary)] leading-relaxed">
                  <MathInlineText
                    text={current.kind === 'trap' ? current.trap.statement : current.problem.prompt}
                  />
                </div>
              </div>

              {/* Input / Choices */}
              {isChoice ? (
                <div className="space-y-2">
                  {choices.map((c, idx) => (
                    <button
                      key={c.id}
                      type="button"
                      disabled={Boolean(feedback)}
                      onClick={() => setSelectedChoiceId(c.id)}
                      className={`w-full text-left px-3.5 py-2.5 rounded-lg border text-xs transition-colors flex items-start gap-2 ${
                        selectedChoiceId === c.id
                          ? 'bg-violet-500/20 border-violet-400 text-white'
                          : 'bg-white/[0.03] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-white/[0.06]'
                      }`}
                    >
                      <kbd className="hidden sm:inline-block px-1 py-0.2 rounded bg-white/[0.08] text-[10px] font-mono text-[var(--text-muted)] shrink-0">
                        {idx + 1}
                      </kbd>
                      <span>
                        <MathInlineText text={c.label} />
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <input
                  type="text"
                  data-testid="surgical-answer-input"
                  value={answerText}
                  disabled={Boolean(feedback)}
                  onChange={(e) => setAnswerText(e.target.value)}
                  placeholder="Enter exact value, fraction (5/6), or expression…"
                  aria-label="Surgical drill answer"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-black/35 border border-[var(--border-strong)] text-sm font-mono text-white placeholder:text-[var(--text-muted)] focus:outline-none focus:border-violet-400"
                />
              )}

              {/* Feedback */}
              {feedback && (
                <div
                  className={`rounded-xl p-3.5 border text-xs flex items-start gap-2.5 ${
                    feedback.passed
                      ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
                      : 'bg-rose-500/10 border-rose-500/35 text-rose-200'
                  }`}
                >
                  {feedback.passed ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                  ) : (
                    <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                  )}
                  <p className="leading-relaxed">
                    <MathInlineText text={feedback.message} />
                  </p>
                </div>
              )}

              {/* Actions */}
              <div className="flex items-center justify-end gap-2 pt-1">
                {!feedback ? (
                  <button
                    type="submit"
                    data-testid="surgical-drill-submit-btn"
                    className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-violet-600 hover:bg-violet-500"
                  >
                    Check Cold Answer
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid="surgical-drill-next-btn"
                    onClick={handleNext}
                    className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 inline-flex items-center gap-1.5"
                  >
                    <span>{index + 1 < items.length ? 'Next Target' : 'View Graduation Summary'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </form>
          ) : null}
        </div>
      </div>
    </div>
  );
});
