import { memo, useEffect, useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Clock, RotateCcw, XCircle } from 'lucide-react';
import type { MathCourseProgress } from '../../types/course';
import { verifyMathProblemAnswer } from '../../utils/math/mathAnswerVerifier';
import {
  buildProbabilityMockExam,
  summarizeMockExamResults,
  type CramMockExamItem,
} from '../../utils/math/probabilityCramEngine';
import { formatSecondsClock } from '../../utils/planner/plannerDateAndDefaults';
import { MathFormula } from './MathFormula';
import { MathInlineText } from './MathInlineText';
import { isPureMathTableCell } from './MathProblemLab';

interface ProbabilityCramMockExamProps {
  progress: MathCourseProgress;
  onMarkProblemPassed: (problemId: string) => void;
  onMarkTrapPassed: (trapId: string) => void;
  onRecordAttempt: (itemId: string) => void;
  onLaunchRemediation: (moduleId: string, itemId: string, kind: 'problem' | 'trap') => void;
}

type MockPhase = 'setup' | 'active' | 'summary';

export const ProbabilityCramMockExam = memo(function ProbabilityCramMockExam({
  progress,
  onMarkProblemPassed,
  onMarkTrapPassed,
  onRecordAttempt,
  onLaunchRemediation,
}: ProbabilityCramMockExamProps) {
  const [phase, setPhase] = useState<MockPhase>('setup');
  const [examSize, setExamSize] = useState<6 | 10>(6);
  const [items, setItems] = useState<CramMockExamItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState(15 * 60);
  const [inputDraft, setInputDraft] = useState('');
  const [selectedChoiceId, setSelectedChoiceId] = useState('');
  const [feedback, setFeedback] = useState<{ passed: boolean; message: string } | null>(null);
  const [passedByItemId, setPassedByItemId] = useState<Record<string, boolean>>({});
  const [answeredIds, setAnsweredIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (phase !== 'active') return;
    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          setPhase('summary');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase]);

  const startMockExam = (size: 6 | 10) => {
    const generated = buildProbabilityMockExam({
      size,
      seed: Math.floor(Date.now() / 1000) % 100_000,
      progress,
    });
    setExamSize(size);
    setItems(generated);
    setCurrentIndex(0);
    setRemainingSeconds(size === 6 ? 15 * 60 : 30 * 60);
    setInputDraft('');
    setSelectedChoiceId('');
    setFeedback(null);
    setPassedByItemId({});
    setAnsweredIds({});
    setPhase('active');
  };

  const currentItem = items[currentIndex] ?? null;

  const handleSubmitAnswer = () => {
    if (!currentItem) return;
    onRecordAttempt(currentItem.id);

    if (currentItem.kind === 'trap') {
      if (!selectedChoiceId) return;
      const passed = selectedChoiceId === currentItem.trap.correctChoiceId;
      setPassedByItemId((prev) => ({ ...prev, [currentItem.id]: prev[currentItem.id] || passed }));
      setAnsweredIds((prev) => ({ ...prev, [currentItem.id]: true }));
      if (passed) onMarkTrapPassed(currentItem.id);
      setFeedback({
        passed,
        message: passed
          ? `Correct — ${currentItem.trap.examRule}`
          : `Missed — ${currentItem.trap.explanation}`,
      });
      return;
    }

    const answer =
      currentItem.problem.answerSpec.kind === 'choice' ? selectedChoiceId : inputDraft.trim();
    if (!answer) return;
    const outcome = verifyMathProblemAnswer(currentItem.problem, answer);
    setPassedByItemId((prev) => ({ ...prev, [currentItem.id]: prev[currentItem.id] || outcome.passed }));
    setAnsweredIds((prev) => ({ ...prev, [currentItem.id]: true }));
    if (outcome.passed) onMarkProblemPassed(currentItem.id);
    setFeedback({
      passed: outcome.passed,
      message: outcome.feedback,
    });
  };

  const handleNextOrFinish = () => {
    if (currentIndex < items.length - 1) {
      setCurrentIndex((i) => i + 1);
      setInputDraft('');
      setSelectedChoiceId('');
      setFeedback(null);
    } else {
      setPhase('summary');
    }
  };

  const summary = useMemo(
    () => summarizeMockExamResults(items, passedByItemId),
    [items, passedByItemId]
  );

  if (phase === 'setup') {
    return (
      <div data-testid="cram-mock-setup" className="space-y-4">
        <div className="space-y-1">
          <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
            No-Hints Cross-Module Exam Sprint
          </h3>
          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            Chapter titles and module numbers are hidden while you solve so you train distribution
            and theorem recognition under real exam pressure. Passed items count toward your course progress.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            data-testid="start-mock-6-btn"
            onClick={() => startMockExam(6)}
            className="text-left p-3.5 rounded-md bg-white/[0.03] hover:bg-white/[0.06] border border-[var(--border-subtle)] transition-colors space-y-1"
          >
            <div className="text-xs font-mono tabular-nums" style={{ color: 'var(--course-accent)' }}>
              6 Questions · 15 min
            </div>
            <div className="text-sm font-semibold text-[var(--text-primary)]">Quick Exam Blitz</div>
            <p className="text-xs text-[var(--text-muted)]">
              Spans Foundations, Discrete/Continuous Models, Covariance, MMSE &amp; Markov.
            </p>
          </button>

          <button
            type="button"
            data-testid="start-mock-10-btn"
            onClick={() => startMockExam(10)}
            className="text-left p-3.5 rounded-md bg-white/[0.03] hover:bg-white/[0.06] border border-[var(--border-subtle)] transition-colors space-y-1"
          >
            <div className="text-xs font-mono tabular-nums" style={{ color: 'var(--course-accent)' }}>
              10 Questions · 30 min
            </div>
            <div className="text-sm font-semibold text-[var(--text-primary)]">Full M1–M10 Simulation</div>
            <p className="text-xs text-[var(--text-muted)]">
              One randomized question from every single module across the entire semester.
            </p>
          </button>
        </div>
      </div>
    );
  }

  if (phase === 'summary') {
    return (
      <div data-testid="cram-mock-summary" className="space-y-4">
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
          <div>
            <div className="text-xs font-mono text-[var(--text-muted)]">Mock Exam Complete</div>
            <h3 className="text-lg font-semibold text-[var(--text-primary)] tabular-nums">
              {summary.passed}/{summary.total} passed ({summary.scorePct}%)
            </h3>
          </div>
          <button
            type="button"
            onClick={() => startMockExam(examSize)}
            className="px-3 py-2 text-xs font-medium text-[var(--text-primary)] bg-white/[0.06] hover:bg-white/[0.1] rounded-[4px] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>New Sprint</span>
          </button>
        </div>

        {summary.weaknesses.length === 0 ? (
          <div className="p-4 rounded-md bg-emerald-500/[0.08] border border-emerald-500/25 text-xs text-emerald-200">
            Clean sweep across all tested modules. You recognized every model and trap without chapter hints.
          </div>
        ) : (
          <div className="space-y-2">
            <div className="text-xs font-mono text-[var(--text-muted)]">
              Weakest Modules to Drill Right Now ({summary.weaknesses.length})
            </div>
            <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
              {summary.weaknesses.map((w) => (
                <div
                  key={w.moduleId}
                  className="py-2.5 px-2 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[var(--text-primary)]">
                      Module {w.moduleNumber} · {w.moduleShortTitle}
                    </div>
                    <div className="text-[11px] font-mono text-amber-300/90 tabular-nums">
                      {w.missed} missed — reveal full derivation in Lab
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onLaunchRemediation(w.moduleId, w.firstMissedItemId, w.firstMissedKind)
                    }
                    className="px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] bg-white/[0.07] hover:bg-white/[0.12] rounded-[4px] inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
                  >
                    <span>Fix Now</span>
                    <ArrowRight className="w-3 h-3" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (!currentItem) return null;

  const isChoiceItem =
    currentItem.kind === 'trap' || currentItem.problem.answerSpec.kind === 'choice';
  const choices =
    currentItem.kind === 'trap'
      ? currentItem.trap.choices
      : currentItem.problem.answerSpec.kind === 'choice'
        ? currentItem.problem.answerSpec.choices
        : [];
  const isAnswered = Boolean(answeredIds[currentItem.id]);

  return (
    <div data-testid="cram-mock-active" className="space-y-4">
      {/* Header strip — deliberately hides module/week label until revealed */}
      <div className="flex items-center justify-between gap-3 pb-2.5 border-b border-[var(--border-subtle)] text-xs font-mono">
        <div className="flex items-center gap-2 text-[var(--text-secondary)] tabular-nums">
          <span style={{ color: 'var(--course-accent)' }}>
            Q{currentIndex + 1}/{items.length}
          </span>
          <span aria-hidden="true" className="text-[var(--text-muted)] opacity-50">·</span>
          <span>{currentItem.kind === 'trap' ? 'Conceptual Trap' : 'Calculation'}</span>
          <span aria-hidden="true" className="text-[var(--text-muted)] opacity-50">·</span>
          <span className="text-[var(--text-muted)]">
            {feedback ? `Revealed: M${currentItem.moduleNumber} (${currentItem.moduleShortTitle})` : 'Module Hidden'}
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="inline-flex items-center gap-1 text-[var(--text-primary)] tabular-nums">
            <Clock className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
            <span>{formatSecondsClock(remainingSeconds)}</span>
          </span>
          <button
            type="button"
            onClick={() => setPhase('summary')}
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] underline underline-offset-2 whitespace-nowrap"
          >
            End Exam
          </button>
        </div>
      </div>

      {/* Prompt + Given Parameters / Table */}
      <div className="space-y-2.5">
        <h3 className="text-[15px] font-semibold text-[var(--text-primary)] leading-snug">
          {currentItem.kind === 'trap' ? currentItem.trap.title : currentItem.problem.title}
        </h3>
        <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
          <MathInlineText
            text={currentItem.kind === 'trap' ? currentItem.trap.statement : currentItem.problem.prompt}
          />
        </p>

        {currentItem.kind === 'problem' &&
          currentItem.problem.givenBullets &&
          currentItem.problem.givenBullets.length > 0 && (
            <ul
              data-testid="cram-mock-given-bullets"
              className="space-y-1 pl-4 list-disc text-xs text-[var(--text-secondary)] font-mono"
            >
              {currentItem.problem.givenBullets.map((line) => (
                <li key={line}>
                  <MathInlineText text={line} />
                </li>
              ))}
            </ul>
          )}

        {currentItem.kind === 'problem' && currentItem.problem.givenTable && (
          <div
            data-testid="cram-mock-given-table"
            className="overflow-x-auto rounded-md border border-[var(--border-strong)] bg-[var(--surface-elevated)]"
          >
            <div className="px-3 py-1.5 border-b border-[var(--border-subtle)] text-[11px] font-mono text-[var(--text-muted)]">
              {currentItem.problem.givenTable.caption}
            </div>
            <table className="w-full text-left text-xs font-mono tabular-nums">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                  {currentItem.problem.givenTable.headers.map((h) => (
                    <th key={h} className="px-2.5 py-1.5 font-medium">
                      {isPureMathTableCell(h) ? (
                        <MathFormula expression={h} />
                      ) : (
                        <MathInlineText text={h} />
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] text-[var(--text-primary)]">
                {currentItem.problem.givenTable.rows.map((row, rIdx) => (
                  <tr key={rIdx}>
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="px-2.5 py-1.5">
                        {isPureMathTableCell(cell) ? (
                          <MathFormula expression={cell} />
                        ) : (
                          <MathInlineText text={cell} />
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Answer Controls */}
      {isChoiceItem ? (
        <div className="space-y-2">
          {choices.map((c) => {
            const selected = selectedChoiceId === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedChoiceId(c.id)}
                className={`w-full text-left px-3 py-2.5 rounded-[4px] border text-xs transition-colors ${
                  selected
                    ? 'bg-white/[0.08] border-[var(--course-accent)] text-[var(--text-primary)]'
                    : 'bg-white/[0.02] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-white/[0.05]'
                }`}
              >
                <span className="font-mono text-[var(--text-muted)] mr-2 uppercase">{c.id}.</span>
                <MathInlineText text={c.label} />
              </button>
            );
          })}
        </div>
      ) : (
        <div className="space-y-1.5">
          <label htmlFor="cram-mock-input" className="text-xs font-medium text-[var(--text-secondary)] block">
            {currentItem.problem.inputLabel}
          </label>
          <input
            id="cram-mock-input"
            type="text"
            value={inputDraft}
            onChange={(e) => setInputDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleSubmitAnswer();
              }
            }}
            placeholder={currentItem.problem.inputPlaceholder}
            className="w-full px-3 py-2 text-sm font-mono text-[var(--text-primary)] bg-[var(--surface-panel)] border border-[var(--border-strong)] rounded-[4px] focus:outline-none focus:border-[var(--course-accent)]"
          />
          {currentItem.problem.unitHint && (
            <p className="text-[11px] text-[var(--text-muted)]">{currentItem.problem.unitHint}</p>
          )}
        </div>
      )}

      {/* Feedback + Worked Derivation */}
      {feedback && (
        <div
          data-testid="cram-mock-feedback"
          className={`p-3 rounded-md border text-xs leading-relaxed space-y-2.5 ${
            feedback.passed
              ? 'bg-emerald-500/[0.08] border-emerald-500/30 text-emerald-200'
              : 'bg-rose-500/[0.08] border-rose-500/30 text-rose-200'
          }`}
        >
          <div className="flex items-start gap-2">
            {feedback.passed ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <span>
              <MathInlineText text={feedback.message} />
            </span>
          </div>

          {currentItem.kind === 'problem' && currentItem.problem.derivationSteps.length > 0 && (
            <div
              data-testid="cram-mock-derivation"
              className="pt-2 border-t border-white/10 space-y-1.5 text-[var(--text-secondary)]"
            >
              <div className="text-[11px] font-mono text-[var(--text-muted)]">Worked Derivation</div>
              <ol className="list-decimal pl-4 space-y-1">
                {currentItem.problem.derivationSteps.map((step, idx) => (
                  <li key={idx}>
                    <MathInlineText text={step} />
                  </li>
                ))}
              </ol>
              <p className="pt-1 text-emerald-300 font-medium">
                Key takeaway: <MathInlineText text={currentItem.problem.takeaway} />
              </p>
            </div>
          )}
        </div>
      )}

      {/* Action Footer */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <button
          type="button"
          data-testid="cram-mock-submit-btn"
          onClick={handleSubmitAnswer}
          style={{ backgroundColor: 'var(--course-accent)' }}
          className="px-4 py-2 text-xs font-semibold text-[#0B0D11] hover:brightness-110 rounded-[4px] whitespace-nowrap shrink-0 transition-all"
        >
          {isAnswered ? 'Re-Check Answer' : 'Submit Answer'}
        </button>

        <button
          type="button"
          data-testid="cram-mock-next-btn"
          onClick={handleNextOrFinish}
          className="px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] bg-white/[0.06] hover:bg-white/[0.11] rounded-[4px] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <span>{currentIndex < items.length - 1 ? 'Next Question' : 'View Breakdown'}</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
});
