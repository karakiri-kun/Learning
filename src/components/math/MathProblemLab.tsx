import { memo, useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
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
  onRecordAttempt: (itemId: string) => void;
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
  const [showVisualizer, setShowVisualizer] = useState(false);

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
    onRecordAttempt(activeItem.problem.id);
    if (res.passed) {
      onMarkProblemPassed(activeItem.problem.id);
      setShowSolution(true);
    }
  };

  const handleCheckTrap = () => {
    if (activeItem.kind !== 'trap' || !selectedChoiceId) return;
    setTrapChecked(true);
    onRecordAttempt(activeItem.trap.id);
    if (selectedChoiceId === activeItem.trap.correctChoiceId) {
      onMarkTrapPassed(activeItem.trap.id);
    }
  };

  return (
    <section
      aria-label="Interactive Math Problem Lab"
      data-testid="math-problem-lab"
      className="h-full flex flex-col bg-[#121419] min-h-0 overflow-hidden"
    >
      {/* Top Bar of Math Lab */}
      <div className="px-4 py-2.5 border-b border-[#242832] bg-[#16181E] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2 min-w-0 text-xs font-mono">
          <span className="text-emerald-400 font-semibold whitespace-nowrap">
            {activeItem.kind === 'problem'
              ? activeItem.problem.category === 'case-study'
                ? 'Case Study'
                : `Problem ${activeItem.problem.stepNumber}`
              : 'Exam Trap Check'}
          </span>
          <span aria-hidden="true" className="text-[#4B5263]">
            ·
          </span>
          <span className="text-[#9CA3AF] truncate">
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
            className={`px-2.5 py-1 rounded-md border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              showVisualizer
                ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-200'
                : 'bg-[#1C1F27] hover:bg-[#242833] border-[#2D323E] text-[#D1D5DB]'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" aria-hidden="true" />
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
              className="p-4 rounded-lg bg-[#161920] border border-[#282D38] space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#F3F4F6]">
                  Visual Intuition — {module.shortTitle}
                </span>
                <span className="text-[11px] font-mono text-[#8B92A0]">{module.weekLabel}</span>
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
                <h2 className="text-lg font-semibold text-[#F5F7FA] tracking-tight leading-snug">
                  {activeItem.problem.title}
                </h2>
                <p className="text-sm leading-relaxed text-[#D1D5DB]">
                  {activeItem.problem.prompt}
                </p>
              </div>

              {/* Given Data Bullets */}
              {activeItem.problem.givenBullets && activeItem.problem.givenBullets.length > 0 && (
                <ul className="space-y-1.5 pl-4 list-disc text-xs text-[#B8C0CE] font-mono">
                  {activeItem.problem.givenBullets.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              )}

              {/* Given Structured Data Table */}
              {activeItem.problem.givenTable && (
                <div className="overflow-x-auto rounded-md border border-[#262A34] bg-[#16181F]">
                  <div className="px-3 py-2 border-b border-[#242832] text-[11px] font-mono text-[#9CA3AF]">
                    {activeItem.problem.givenTable.caption}
                  </div>
                  <table className="w-full text-left text-xs font-mono tabular-nums">
                    <thead>
                      <tr className="border-b border-[#242832] text-[#9CA3AF]">
                        {activeItem.problem.givenTable.headers.map((h) => (
                          <th key={h} className="px-3 py-2 font-medium">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1F232C] text-[#ECEEF2]">
                      {activeItem.problem.givenTable.rows.map((row, rIdx) => (
                        <tr key={rIdx}>
                          {row.map((cell, cIdx) => (
                            <td key={cIdx} className="px-3 py-2">
                              {cell}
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
                className="p-4 rounded-lg bg-[#16181E] border border-[#282D38] space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="math-answer-input"
                    className="text-xs font-semibold text-[#ECEEF2]"
                  >
                    {activeItem.problem.inputLabel}
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowHint((v) => !v)}
                    className="text-xs text-[#9CA3AF] hover:text-[#F3F4F6] inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <Lightbulb className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                    <span>{showHint ? 'Hide Formula Hint' : 'Formula Hint'}</span>
                  </button>
                </div>

                {showHint && (
                  <div className="px-3 py-2 rounded bg-[#1B1F28] border border-[#2D3342] text-xs font-mono text-amber-200">
                    {activeItem.problem.formulaHint}
                  </div>
                )}

                {activeItem.problem.answerSpec.kind === 'choice' ? (
                  <div className="space-y-2">
                    {activeItem.problem.answerSpec.choices.map((choice) => (
                      <button
                        key={choice.id}
                        type="button"
                        onClick={() => {
                          setSelectedChoiceId(choice.id);
                          setVerification(null);
                        }}
                        className={`w-full text-left px-3 py-2.5 rounded-md border text-xs transition-colors ${
                          selectedChoiceId === choice.id
                            ? 'bg-emerald-500/15 border-emerald-500 text-white'
                            : 'bg-[#121419] border-[#292E3A] text-[#D1D5DB] hover:border-[#3D4454]'
                        }`}
                      >
                        {choice.label}
                      </button>
                    ))}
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
                      className="flex-1 min-w-0 px-3 py-2.5 rounded-md bg-[#111214] border border-[#2E3442] text-sm font-mono text-[#F5F7FA] placeholder:text-[#6B7280] focus:outline-none focus:border-emerald-500"
                    />
                    <button
                      type="submit"
                      data-testid="math-verify-btn"
                      className="px-4 py-2.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-emerald-400"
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
                    className="px-4 py-2 rounded-md bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-xs font-semibold text-white whitespace-nowrap transition-colors"
                  >
                    Verify Answer
                  </button>
                )}

                {activeItem.problem.unitHint && (
                  <p className="text-[11px] text-[#8B92A0]">{activeItem.problem.unitHint}</p>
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
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold whitespace-nowrap shrink-0"
                      >
                        <span>Next</span>
                        <ArrowRight className="w-3 h-3" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  {verification.formatTip && (
                    <p className="text-[11px] text-[#D1D5DB]">{verification.formatTip}</p>
                  )}
                </div>
              )}

              {/* Worked Solution Disclosure */}
              <div className="border-t border-[#242832] pt-3">
                <button
                  type="button"
                  data-testid="toggle-worked-solution-btn"
                  aria-expanded={showSolution}
                  onClick={() => setShowSolution((v) => !v)}
                  className="text-xs font-medium text-[#9CA3AF] hover:text-[#F3F4F6] inline-flex items-center gap-1.5"
                >
                  {showSolution ? (
                    <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{showSolution ? 'Hide Worked Derivation' : 'Show Worked Derivation'}</span>
                </button>

                {showSolution && (
                  <div className="mt-3 p-4 rounded-md bg-[#16181F] border border-[#262A34] space-y-2.5">
                    <ol className="space-y-1.5 text-xs text-[#D1D5DB] leading-relaxed list-decimal pl-4">
                      {activeItem.problem.derivationSteps.map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ol>
                    <p className="pt-2 border-t border-[#242832] text-xs text-emerald-300 font-medium">
                      Key takeaway: {activeItem.problem.takeaway}
                    </p>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Exam-Trap Rapid Check View */
            <div className="space-y-5">
              <div className="space-y-2">
                <div className="text-xs font-mono text-amber-300 inline-flex items-center gap-1.5">
                  <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Exam-Trap Rapid Check</span>
                </div>
                <h2 className="text-lg font-semibold text-[#F5F7FA] tracking-tight">
                  {activeItem.trap.title}
                </h2>
                <p className="text-sm leading-relaxed text-[#D1D5DB]">
                  {activeItem.trap.statement}
                </p>
              </div>

              <div className="space-y-2">
                {activeItem.trap.choices.map((choice) => {
                  const isChosen = selectedChoiceId === choice.id;
                  const isCorrect = choice.id === activeItem.trap.correctChoiceId;
                  let borderClass = 'bg-[#16181E] border-[#2A2E3A] text-[#D1D5DB] hover:border-[#3D4454]';
                  if (trapChecked && isCorrect) {
                    borderClass = 'bg-emerald-500/15 border-emerald-500 text-emerald-100';
                  } else if (trapChecked && isChosen && !isCorrect) {
                    borderClass = 'bg-amber-500/15 border-amber-500 text-amber-100';
                  } else if (isChosen) {
                    borderClass = 'bg-[#1F2532] border-sky-400 text-white';
                  }

                  return (
                    <button
                      key={choice.id}
                      type="button"
                      data-testid={`trap-choice-${choice.id}`}
                      onClick={() => {
                        setSelectedChoiceId(choice.id);
                        setTrapChecked(false);
                      }}
                      className={`w-full text-left px-3.5 py-3 rounded-md border text-xs leading-relaxed transition-colors ${borderClass}`}
                    >
                      <span className="font-mono text-[#8B92A0] mr-2 uppercase">{choice.id}.</span>
                      <span>{choice.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  data-testid="check-trap-btn"
                  disabled={!selectedChoiceId}
                  onClick={handleCheckTrap}
                  className="px-4 py-2 rounded-md bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-xs font-semibold text-white whitespace-nowrap transition-colors"
                >
                  Check Reasoning
                </button>
                {trapChecked && selectedChoiceId === activeItem.trap.correctChoiceId && hasNextItem && (
                  <button
                    type="button"
                    onClick={onNextItem}
                    className="px-3.5 py-2 rounded-md bg-[#20242E] hover:bg-[#292E3B] border border-[#323846] text-xs font-medium text-[#ECEEF2] inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <span>Next Item</span>
                    <ArrowRight className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                  </button>
                )}
              </div>

              {trapChecked && (
                <div
                  data-testid="trap-feedback-box"
                  className={`p-4 rounded-md border text-xs space-y-2 ${
                    selectedChoiceId === activeItem.trap.correctChoiceId
                      ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-100'
                      : 'bg-amber-500/10 border-amber-500/40 text-amber-100'
                  }`}
                >
                  <div className="font-semibold">
                    {selectedChoiceId === activeItem.trap.correctChoiceId
                      ? 'Correct — trap avoided.'
                      : 'Caught by the exam trap — review the invariant below.'}
                  </div>
                  <p className="text-[#D1D5DB] leading-relaxed">{activeItem.trap.explanation}</p>
                  <p className="pt-1.5 border-t border-white/10 font-mono text-[11px] text-emerald-300">
                    Exam Rule: {activeItem.trap.examRule}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
});
