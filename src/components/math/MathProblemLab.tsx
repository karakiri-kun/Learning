import { memo, useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Lightbulb,
  ShieldAlert,
  Sliders,
} from 'lucide-react';
import type { MathModuleSpec, MathProblem, MathTrapCheck } from '../../types/course';
import {
  verifyMathProblemAnswer,
  type MathVerificationResult,
} from '../../utils/math/mathAnswerVerifier';
import { MathVisualizerWidget } from './MathVisualizerWidget';
import { MathFormula } from './MathFormula';
import { MathInlineText } from './MathInlineText';
import { MathTrapCheckPanel } from './MathTrapCheckPanel';
import { getPrimaryFormulaIdForProblem } from '../../utils/math/mathExpressionLatex';

export function isPureMathTableCell(cell: string): boolean {
  const trimmed = cell.trim();
  if (!trimmed || /\s[a-z]{4,}\s/i.test(trimmed)) return false;
  return (
    /[\\∩∪∑∫λμσρΦωπ^_{}]/.test(trimmed) ||
    /^(P|E|Var|Cov|H|X|Y|x|y|h)\s*[([_]/.test(trimmed) ||
    /^(F_|f_|[a-zA-Z]\s*=)/.test(trimmed)
  );
}

export type ActiveMathLabItem =
  | { kind: 'problem'; problem: MathProblem }
  | { kind: 'trap'; trap: MathTrapCheck };

interface MathProblemLabProps {
  module: MathModuleSpec;
  activeItem: ActiveMathLabItem;
  isSolved: boolean;
  externalDraftValue?: { text: string; seq: number } | null;
  hasNextItem: boolean;
  onMarkProblemPassed: (problemId: string) => void;
  onMarkTrapPassed: (trapId: string) => void;
  onRecordAttempt: (itemId: string, passed?: boolean) => void;
  onNextItem: () => void;
}

export const MathProblemLab = memo(function MathProblemLab({
  module,
  activeItem,
  isSolved,
  externalDraftValue,
  hasNextItem,
  onMarkProblemPassed,
  onMarkTrapPassed,
  onRecordAttempt,
  onNextItem,
}: MathProblemLabProps) {
  const itemKey = activeItem.kind === 'problem' ? activeItem.problem.id : activeItem.trap.id;

  const [answerText, setAnswerText] = useState('');
  const [selectedChoiceId, setSelectedChoiceId] = useState<string | null>(null);
  const [verification, setVerification] = useState<MathVerificationResult | null>(null);
  const [trapChecked, setTrapChecked] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [showSolution, setShowSolution] = useState(false);
  const [showVisualizer, setShowVisualizer] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : false
  );

  useEffect(() => {
    setAnswerText('');
    setSelectedChoiceId(null);
    setVerification(null);
    setTrapChecked(false);
    setShowHint(false);
    setShowSolution(false);
  }, [itemKey]);

  useEffect(() => {
    if (!externalDraftValue || activeItem.kind !== 'problem') return;
    setAnswerText(externalDraftValue.text);
    setVerification(null);
  }, [externalDraftValue, activeItem.kind]);

  const handleCheckProblem = () => {
    if (activeItem.kind !== 'problem') return;
    const raw =
      activeItem.problem.answerSpec.kind === 'choice' ? selectedChoiceId ?? '' : answerText;
    const res = verifyMathProblemAnswer(activeItem.problem, raw);
    setVerification(res);
    onRecordAttempt(activeItem.problem.id, res.passed);
    if (res.passed) {
      onMarkProblemPassed(activeItem.problem.id);
      setShowSolution(true);
    }
  };

  const handleCheckTrap = () => {
    if (activeItem.kind !== 'trap' || !selectedChoiceId) return;
    setTrapChecked(true);
    const trapPassed = selectedChoiceId === activeItem.trap.correctChoiceId;
    onRecordAttempt(activeItem.trap.id, trapPassed);
    if (trapPassed) {
      onMarkTrapPassed(activeItem.trap.id);
    }
  };

  return (
    <section
      aria-label="Interactive Math Problem Lab"
      data-testid="math-problem-lab"
      className="h-full flex flex-col bg-[var(--surface-canvas)] min-h-0 overflow-hidden"
    >
      {/* Top Bar of Math Lab */}
      <div className="h-10 px-4 border-b border-[var(--border-subtle)] bg-[var(--surface-panel)] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2 min-w-0 text-xs font-mono">
          <span
            className="font-semibold whitespace-nowrap"
            style={{ color: 'var(--course-accent)' }}
          >
            {activeItem.kind === 'problem'
              ? activeItem.problem.category === 'case-study'
                ? 'Case Study'
                : `Problem ${activeItem.problem.stepNumber}`
              : 'Exam Trap Check'}
          </span>
          <span aria-hidden="true" className="text-white/20">
            ·
          </span>
          <span className="text-[var(--text-muted)] truncate">
            M{module.number} · {module.shortTitle}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isSolved && (
            <span
              data-testid="math-item-verified-status"
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 whitespace-nowrap"
            >
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Verified</span>
            </span>
          )}
          <button
            type="button"
            data-testid="toggle-math-visualizer-btn"
            aria-expanded={showVisualizer}
            onClick={() => setShowVisualizer((v) => !v)}
            style={
              showVisualizer
                ? {
                    borderColor: 'color-mix(in srgb, var(--course-accent) 55%, transparent)',
                    backgroundColor: 'color-mix(in srgb, var(--course-accent) 16%, transparent)',
                  }
                : undefined
            }
            className={`px-2.5 py-1 rounded-md border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              showVisualizer
                ? 'text-[var(--text-primary)]'
                : 'bg-[var(--surface-interactive)] hover:bg-white/[0.08] border-[var(--border-strong)] text-[var(--text-secondary)]'
            }`}
          >
            <Sliders
              className="w-3.5 h-3.5"
              style={showVisualizer ? { color: 'var(--course-accent)' } : undefined}
              aria-hidden="true"
            />
            <span>Interactive Visual</span>
          </button>
        </div>
      </div>

      {/* Main Scrollable Lab Body */}
      <div className="flex-1 min-h-0 overflow-y-auto px-5 py-5">
        <div className="max-w-3xl mx-auto space-y-5">
          {showVisualizer && (
            <div
              data-testid="math-visualizer-panel"
              className="p-4 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[var(--text-primary)]">
                  Visual Intuition — {module.shortTitle}
                </span>
                <span className="text-[11px] font-mono text-[var(--text-muted)]">{module.weekLabel}</span>
              </div>
              <MathVisualizerWidget kind={module.visualizerKind} />
            </div>
          )}

          {activeItem.kind === 'problem' ? (
            <div className="space-y-5">
              {/* Problem Statement */}
              <div className="space-y-2.5">
                {activeItem.problem.caseStudyTitle && (
                  <div className="text-xs font-mono text-sky-300">
                    Case Study · {activeItem.problem.caseStudyTitle}
                  </div>
                )}
                <h2 className="text-lg font-semibold text-[var(--text-primary)] tracking-tight leading-snug">
                  {activeItem.problem.title}
                </h2>
                <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                  <MathInlineText text={activeItem.problem.prompt} />
                </p>
              </div>

              {/* Given Data Bullets */}
              {activeItem.problem.givenBullets && activeItem.problem.givenBullets.length > 0 && (
                <ul className="space-y-1.5 pl-4 list-disc text-xs text-[var(--text-secondary)] font-mono">
                  {activeItem.problem.givenBullets.map((line) => (
                    <li key={line}>
                      <MathInlineText text={line} />
                    </li>
                  ))}
                </ul>
              )}

              {/* Given Structured Data Table */}
              {activeItem.problem.givenTable && (
                <div className="overflow-x-auto rounded-md border border-[var(--border-strong)] bg-[var(--surface-elevated)]">
                  <div className="px-3 py-2 border-b border-[var(--border-subtle)] text-[11px] font-mono text-[var(--text-muted)]">
                    {activeItem.problem.givenTable.caption}
                  </div>
                  <table className="w-full text-left text-xs font-mono tabular-nums">
                    <thead>
                      <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                        {activeItem.problem.givenTable.headers.map((h) => (
                          <th key={h} className="px-3 py-2 font-medium">
                            {isPureMathTableCell(h) ? (
                              <MathFormula expression={h} />
                            ) : (
                              <MathInlineText text={h} />
                            )}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.05] text-[var(--text-primary)]">
                      {activeItem.problem.givenTable.rows.map((row, rIdx) => (
                        <tr key={rIdx}>
                          {row.map((cell, cIdx) => (
                            <td key={cIdx} className="px-3 py-2">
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

              {/* Answer Submission Form */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleCheckProblem();
                }}
                className="p-4 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="math-answer-input"
                    className="text-xs font-semibold text-[var(--text-primary)]"
                  >
                    {activeItem.problem.inputLabel}
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowHint((v) => !v)}
                    className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <Lightbulb className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                    <span>{showHint ? 'Hide Formula Hint' : 'Formula Hint'}</span>
                  </button>
                </div>

                {showHint &&
                  (() => {
                    const matchedFormulaId = getPrimaryFormulaIdForProblem(activeItem.problem.id);
                    const matchedFormula =
                      (matchedFormulaId
                        ? module.formulas.find((f) => f.id === matchedFormulaId)
                        : undefined) ?? module.formulas[0];
                    return (
                      <div
                        data-testid="math-formula-hint-box"
                        className="px-3.5 py-2.5 rounded bg-[var(--surface-interactive)] border border-[var(--border-strong)] space-y-2"
                      >
                        {matchedFormula && (
                          <div className="text-[13px] text-[var(--text-primary)] pb-1.5 border-b border-[var(--border-subtle)]">
                            <MathFormula
                              formulaId={matchedFormula.id}
                              expression={matchedFormula.expression}
                            />
                          </div>
                        )}
                        <div className="text-xs font-mono text-amber-200 leading-relaxed">
                          <MathInlineText text={activeItem.problem.formulaHint} />
                        </div>
                      </div>
                    );
                  })()}

                {activeItem.problem.answerSpec.kind === 'choice' ? (
                  <div className="space-y-2">
                    {activeItem.problem.answerSpec.choices.map((choice) => {
                      const isSelected = selectedChoiceId === choice.id;
                      return (
                        <button
                          key={choice.id}
                          type="button"
                          onClick={() => {
                            setSelectedChoiceId(choice.id);
                            setVerification(null);
                          }}
                          style={
                            isSelected
                              ? {
                                  borderColor: 'var(--course-accent)',
                                  backgroundColor:
                                    'color-mix(in srgb, var(--course-accent) 16%, transparent)',
                                }
                              : undefined
                          }
                          className={`w-full text-left px-3 py-2.5 rounded-md border text-xs transition-colors ${
                            isSelected
                              ? 'text-[var(--text-primary)]'
                              : 'bg-[var(--surface-panel)] border-[var(--border-strong)] text-[var(--text-secondary)] hover:border-white/25'
                          }`}
                        >
                          <MathInlineText text={choice.label} />
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      id="math-answer-input"
                      data-testid="math-answer-input"
                      type="text"
                      value={answerText}
                      onChange={(e) => {
                        setAnswerText(e.target.value);
                        setVerification(null);
                      }}
                      placeholder={activeItem.problem.inputPlaceholder}
                      className="flex-1 min-w-0 px-3 py-2.5 rounded-md bg-[var(--surface-canvas)] border border-[var(--border-strong)] text-sm font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--course-accent)]"
                    />
                    <button
                      type="submit"
                      data-testid="math-verify-btn"
                      style={{ backgroundColor: 'var(--course-accent)' }}
                      className="tactile-primary px-4 py-2.5 rounded-md hover:brightness-110 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-all focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
                    >
                      Verify Answer
                    </button>
                  </div>
                )}

                {activeItem.problem.answerSpec.kind === 'choice' && (
                  <button
                    type="submit"
                    data-testid="math-verify-btn"
                    disabled={!selectedChoiceId}
                    style={{ backgroundColor: 'var(--course-accent)' }}
                    className="tactile-primary px-4 py-2 rounded-md hover:brightness-110 disabled:opacity-45 text-xs font-semibold text-white whitespace-nowrap transition-all"
                  >
                    Verify Answer
                  </button>
                )}

                {activeItem.problem.unitHint && (
                  <p className="text-xs text-[var(--text-muted)]">{activeItem.problem.unitHint}</p>
                )}
              </form>

              {/* Verification Feedback */}
              {verification && (
                <div
                  data-testid="math-verification-feedback"
                  data-passed={verification.passed ? 'true' : 'false'}
                  className={`p-3.5 rounded-md border text-xs space-y-1.5 ${
                    verification.passed
                      ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200'
                      : 'bg-amber-500/10 border-amber-500/40 text-amber-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 font-semibold">
                    <span className="inline-flex items-center gap-1.5">
                      {verification.passed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                      ) : (
                        <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
                      )}
                      <span>{verification.feedback}</span>
                    </span>
                    {verification.passed && hasNextItem && (
                      <button
                        type="button"
                        data-testid="math-next-item-btn"
                        onClick={onNextItem}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap shrink-0"
                      >
                        <span>Next</span>
                        <ArrowRight className="w-3 h-3" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  {verification.formatTip && (
                    <p className="text-xs text-[var(--text-secondary)]">{verification.formatTip}</p>
                  )}
                </div>
              )}

              {/* Worked Solution Disclosure */}
              <div className="border-t border-[var(--border-subtle)] pt-3">
                <button
                  type="button"
                  data-testid="toggle-worked-solution-btn"
                  aria-expanded={showSolution}
                  onClick={() => setShowSolution((v) => !v)}
                  className="min-h-8 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5"
                >
                  {showSolution ? (
                    <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{showSolution ? 'Hide Worked Derivation' : 'Show Worked Derivation'}</span>
                </button>

                {showSolution && (
                  <div className="mt-3 p-4 rounded-md bg-[var(--surface-elevated)] border border-[var(--border-strong)] space-y-2.5">
                    <ol className="space-y-1.5 text-xs text-[var(--text-secondary)] leading-relaxed list-decimal pl-4">
                      {activeItem.problem.derivationSteps.map((step, i) => (
                        <li key={i}>
                          <MathInlineText text={step} />
                        </li>
                      ))}
                    </ol>
                    <p className="pt-2 border-t border-[var(--border-subtle)] text-xs text-emerald-300 font-medium">
                      Key takeaway: <MathInlineText text={activeItem.problem.takeaway} />
                    </p>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <MathTrapCheckPanel
              trap={activeItem.trap}
              selectedChoiceId={selectedChoiceId}
              trapChecked={trapChecked}
              hasNextItem={hasNextItem}
              onSelectChoice={(choiceId) => {
                setSelectedChoiceId(choiceId);
                setTrapChecked(false);
              }}
              onCheckTrap={handleCheckTrap}
              onNextItem={onNextItem}
            />
          )}
        </div>
      </div>
    </section>
  );
});
