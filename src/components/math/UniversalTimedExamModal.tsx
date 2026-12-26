import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Clock, Flag, History, Play, Send, Timer, X } from 'lucide-react';
import { useCourseHubState } from '../../context/courseHubContext';
import type { MathCourseId, MathCourseSpec } from '../../types/course';
import { loadMockExamHistory, type MockExamRunRecord } from '../../utils/diagnostics/mockExamHistory';
import {
  assembleUniversalExamQuestions,
  captureMissedItemsToFsrsAndNotebook,
  gradeUniversalExam,
  persistUniversalExamRun,
  UNIVERSAL_EXAM_PRESET_ORDER,
  UNIVERSAL_EXAM_PRESETS,
  type UniversalExamGradeResult,
  type UniversalExamPresetId,
  type UniversalExamQuestion,
} from '../../utils/diagnostics/universalExamEngine';
import { formatSecondsClock } from '../../utils/planner/plannerDateAndDefaults';
import { MathInlineText } from './MathInlineText';
import { UniversalTimedExamDebrief } from './UniversalTimedExamDebrief';

export interface UniversalTimedExamModalProps {
  readonly isOpen: boolean;
  readonly course: MathCourseSpec;
  readonly onRecordAttempt?: (itemId: string) => void;
  readonly onClose: () => void;
}

type ExamPhase = 'setup' | 'active' | 'debrief';

export const UniversalTimedExamModal = memo(function UniversalTimedExamModal({
  isOpen,
  course,
  onRecordAttempt,
  onClose,
}: UniversalTimedExamModalProps) {
  const { recordMathAttempt } = useCourseHubState();
  const [phase, setPhase] = useState<ExamPhase>('setup');
  const [presetId, setPresetId] = useState<UniversalExamPresetId>('quiz-15');
  const [questions, setQuestions] = useState<readonly UniversalExamQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answersById, setAnswersById] = useState<Record<string, string>>({});
  const [flaggedById, setFlaggedById] = useState<Record<string, boolean>>({});
  const [elapsedById, setElapsedById] = useState<Record<string, number>>({});
  const [remainingSeconds, setRemainingSeconds] = useState(UNIVERSAL_EXAM_PRESETS['quiz-15'].durationSeconds);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [gradeResult, setGradeResult] = useState<UniversalExamGradeResult | null>(null);
  const [sentMissedCount, setSentMissedCount] = useState<number | null>(null);
  const [historyVersion, setHistoryVersion] = useState(0);

  const submittedRef = useRef(false);
  const currentQuestion = questions[currentIndex] ?? null;
  const currentQuestionId = currentQuestion?.id ?? null;

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && phase !== 'active') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, phase]);

  const finishExam = useCallback(
    (
      qs: readonly UniversalExamQuestion[],
      ans: Readonly<Record<string, string>>,
      elapsed: Readonly<Record<string, number>>,
      activePreset: UniversalExamPresetId,
    ) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      const result = gradeUniversalExam(qs, ans, elapsed, { presetId: activePreset });
      persistUniversalExamRun({ courseId: course.courseId, presetId: activePreset, result });
      setGradeResult(result);
      setSentMissedCount(null);
      setConfirmSubmit(false);
      setPhase('debrief');
      setHistoryVersion((v) => v + 1);
    },
    [course.courseId],
  );

  useEffect(() => {
    if (!isOpen || phase !== 'active' || !currentQuestionId) return;
    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => Math.max(0, prev - 1));
      setElapsedById((prev) => ({ ...prev, [currentQuestionId]: (prev[currentQuestionId] ?? 0) + 1 }));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [currentQuestionId, isOpen, phase]);

  useEffect(() => {
    if (phase === 'active' && remainingSeconds === 0 && questions.length > 0) {
      finishExam(questions, answersById, elapsedById, presetId);
    }
  }, [answersById, elapsedById, finishExam, phase, presetId, questions, remainingSeconds]);

  const recentRuns = useMemo<MockExamRunRecord[]>(() => {
    if (!isOpen) return [];
    void historyVersion;
    return loadMockExamHistory().filter((r) => r.courseId === course.courseId).slice(-5).reverse();
  }, [course.courseId, historyVersion, isOpen]);

  const handleStartExam = () => {
    const preset = UNIVERSAL_EXAM_PRESETS[presetId];
    const assembled = assembleUniversalExamQuestions(course, presetId, Date.now() ^ (course.courseId.length * 997));
    submittedRef.current = false;
    setQuestions(assembled);
    setCurrentIndex(0);
    setAnswersById({});
    setFlaggedById({});
    setElapsedById({});
    setRemainingSeconds(preset.durationSeconds);
    setConfirmSubmit(false);
    setGradeResult(null);
    setSentMissedCount(null);
    setPhase('active');
  };

  const handleSendAllMissed = () => {
    if (!gradeResult || gradeResult.missedItems.length === 0 || sentMissedCount !== null) return;
    const count = captureMissedItemsToFsrsAndNotebook({
      courseId: course.courseId,
      missedItems: gradeResult.missedItems,
      onRecordMathAttempt: (itemId) => {
        if (onRecordAttempt) onRecordAttempt(itemId);
        else recordMathAttempt(course.courseId as MathCourseId, itemId);
      },
    });
    setSentMissedCount(count);
  };

  if (!isOpen) return null;

  const answeredCount = questions.filter((q) => (answersById[q.id] ?? '').trim().length > 0).length;
  const flaggedCount = questions.filter((q) => flaggedById[q.id]).length;
  const activePreset = UNIVERSAL_EXAM_PRESETS[presetId];
  const timerTone =
    remainingSeconds <= 30
      ? 'text-rose-300 border-rose-500/40 bg-rose-500/15'
      : remainingSeconds <= 120
        ? 'text-amber-300 border-amber-500/40 bg-amber-500/15'
        : 'text-ink-primary border-subtle bg-surface-canvas';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Universal Timed Exam Simulator"
      data-testid="universal-timed-exam-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4"
      onClick={(e) => { if (e.target === e.currentTarget && phase !== 'active') onClose(); }}
    >
      <div className="w-full max-w-3xl max-h-[92vh] flex flex-col rounded-2xl border border-strong bg-surface-panel shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-subtle flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-ink-muted">
              <Timer className="w-3.5 h-3.5" style={{ color: 'var(--course-accent)' }} aria-hidden="true" />
              <span>Timed Exam Simulator · {phase === 'active' ? activePreset.shortLabel : phase === 'debrief' ? 'Forensic Debrief' : 'Select Format'}</span>
            </div>
            <h2 className="text-base font-semibold text-ink-primary truncate mt-0.5">{course.title}</h2>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {phase === 'active' && (
              <div
                data-testid="timed-exam-countdown"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-mono text-sm font-semibold tabular-nums ${timerTone}`}
              >
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{formatSecondsClock(remainingSeconds)}</span>
              </div>
            )}
            <button
              type="button"
              aria-label="Close timed exam simulator"
              data-testid="timed-exam-close-btn"
              onClick={onClose}
              className="p-1.5 rounded-lg text-ink-muted hover:text-ink-primary hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-5 space-y-5">
          {phase === 'setup' && (
            <div data-testid="timed-exam-setup" className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {UNIVERSAL_EXAM_PRESET_ORDER.map((id) => {
                  const p = UNIVERSAL_EXAM_PRESETS[id];
                  const selected = presetId === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      data-testid={`timed-exam-preset-${id}`}
                      onClick={() => setPresetId(id)}
                      className={`text-left rounded-xl border p-4 transition-all cursor-pointer space-y-1.5 ${
                        selected ? 'border-strong bg-surface-elevated ring-1 ring-[var(--course-accent)]' : 'border-subtle bg-surface-canvas/70 hover:border-strong'
                      }`}
                    >
                      <div className="text-sm font-semibold text-ink-primary">{p.label}</div>
                      <div className="text-xs font-mono text-ink-muted tabular-nums">
                        {p.questionCount} questions · {Math.round(p.durationSeconds / 60)} min
                      </div>
                      <div className="text-[11px] text-ink-secondary">
                        Target pace: ~{formatSecondsClock(Math.round(p.durationSeconds / p.questionCount))}/Q
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="rounded-xl border border-subtle bg-surface-canvas/70 p-3.5 text-xs text-ink-secondary space-y-1">
                <div className="font-medium text-ink-primary">Closed-Book Exam Rules</div>
                <p>Zero hints or solutions are shown until you submit. Questions span all modules of {course.title}, mixing quantitative problems and exam traps. Timer auto-submits cleanly at 00:00.</p>
              </div>

              <div className="flex items-center justify-end">
                <button
                  type="button"
                  data-testid="timed-exam-start-btn"
                  onClick={handleStartExam}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-90 cursor-pointer"
                  style={{ backgroundColor: 'var(--course-accent)' }}
                >
                  <Play className="w-4 h-4" aria-hidden="true" />
                  <span>Start {activePreset.label}</span>
                </button>
              </div>

              {recentRuns.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-subtle">
                  <div className="flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-ink-muted">
                    <History className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Recent Exam Runs ({recentRuns.length})</span>
                  </div>
                  <div className="space-y-1.5">
                    {recentRuns.map((run) => (
                      <div key={run.id} className="flex items-center justify-between gap-3 rounded-lg border border-subtle bg-surface-canvas/60 px-3 py-2 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`font-mono font-semibold tabular-nums ${run.scorePct >= 70 ? 'text-emerald-300' : 'text-amber-300'}`}>
                            {run.scorePct}%
                          </span>
                          <span className="text-ink-secondary font-mono tabular-nums">{run.passed}/{run.total}</span>
                          <span className="text-ink-muted truncate">
                            {run.presetId && run.presetId in UNIVERSAL_EXAM_PRESETS
                              ? UNIVERSAL_EXAM_PRESETS[run.presetId as UniversalExamPresetId].shortLabel
                              : `${run.examSize}-Q Mock`}
                          </span>
                        </div>
                        <span className="text-[11px] font-mono text-ink-muted shrink-0">
                          {new Date(run.finishedAt).toLocaleDateString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {phase === 'active' && currentQuestion && (
            <div data-testid="timed-exam-active" className="space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 flex-wrap" role="navigation" aria-label="Question navigator">
                  {questions.map((q, idx) => {
                    const isCurrent = idx === currentIndex;
                    const isAnswered = (answersById[q.id] ?? '').trim().length > 0;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        data-testid={`timed-exam-nav-${idx + 1}`}
                        onClick={() => setCurrentIndex(idx)}
                        className={`relative w-8 h-8 rounded-lg text-xs font-mono font-semibold tabular-nums border transition-colors cursor-pointer ${
                          isCurrent
                            ? 'border-[var(--course-accent)] bg-surface-elevated text-ink-primary ring-1 ring-[var(--course-accent)]'
                            : isAnswered
                              ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-200'
                              : 'border-subtle bg-surface-canvas text-ink-muted hover:text-ink-primary'
                        }`}
                      >
                        {idx + 1}
                        {flaggedById[q.id] && (
                          <span aria-label="Flagged" className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-400 border border-surface-panel" />
                        )}
                      </button>
                    );
                  })}
                </div>
                <span className="text-[11px] font-mono text-ink-muted tabular-nums">
                  {answeredCount}/{questions.length} answered{flaggedCount > 0 ? ` · ${flaggedCount} flagged` : ''}
                </span>
              </div>

              <div className="rounded-xl border border-subtle bg-surface-canvas p-4 sm:p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 text-[11px] font-mono text-ink-muted">
                      <span style={{ color: 'var(--course-accent)' }}>Q{currentIndex + 1}/{questions.length}</span>
                      <span>·</span>
                      <span>Topic {String(currentQuestion.moduleNumber).padStart(2, '0')}: {currentQuestion.moduleShortTitle}</span>
                      <span>·</span>
                      <span className="uppercase">{currentQuestion.kind === 'trap' ? 'Exam Trap' : 'Problem'}</span>
                    </div>
                    <h3 className="text-sm sm:text-base font-semibold text-ink-primary">
                      {currentQuestion.kind === 'problem' ? currentQuestion.problem.title : currentQuestion.trap.title}
                    </h3>
                  </div>

                  <button
                    type="button"
                    data-testid="timed-exam-flag-btn"
                    onClick={() => setFlaggedById((prev) => ({ ...prev, [currentQuestion.id]: !prev[currentQuestion.id] }))}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium transition-colors shrink-0 cursor-pointer ${
                      flaggedById[currentQuestion.id]
                        ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                        : 'border-subtle bg-surface-panel text-ink-muted hover:text-ink-primary'
                    }`}
                  >
                    <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{flaggedById[currentQuestion.id] ? 'Flagged' : 'Flag for Review'}</span>
                  </button>
                </div>

                <div className="text-sm text-ink-primary leading-relaxed">
                  <MathInlineText text={currentQuestion.kind === 'problem' ? currentQuestion.problem.prompt : currentQuestion.trap.statement} />
                </div>

                {currentQuestion.kind === 'problem' && currentQuestion.problem.givenBullets && currentQuestion.problem.givenBullets.length > 0 && (
                  <ul className="list-disc pl-5 space-y-1 text-xs text-ink-secondary">
                    {currentQuestion.problem.givenBullets.map((b, i) => <li key={i}><MathInlineText text={b} /></li>)}
                  </ul>
                )}

                {currentQuestion.kind === 'problem' && currentQuestion.problem.givenTable && (
                  <div className="overflow-x-auto rounded-lg border border-subtle">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-surface-panel text-ink-muted">
                        <tr>{currentQuestion.problem.givenTable.headers.map((h, i) => <th key={i} className="px-2.5 py-1.5 font-mono font-medium">{h}</th>)}</tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.06]">
                        {currentQuestion.problem.givenTable.rows.map((row, rIdx) => (
                          <tr key={rIdx}>{row.map((cell, cIdx) => <td key={cIdx} className="px-2.5 py-1.5 font-mono text-ink-secondary">{cell}</td>)}</tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {currentQuestion.kind === 'trap' || currentQuestion.problem.answerSpec.kind === 'choice' ? (
                  <div className="space-y-2 pt-1">
                    {(currentQuestion.kind === 'trap'
                      ? currentQuestion.trap.choices
                      : currentQuestion.problem.answerSpec.kind === 'choice'
                        ? currentQuestion.problem.answerSpec.choices
                        : []
                    ).map((choice) => (
                      <button
                        key={choice.id}
                        type="button"
                        onClick={() => setAnswersById((prev) => ({ ...prev, [currentQuestion.id]: choice.id }))}
                        className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm transition-colors cursor-pointer ${
                          answersById[currentQuestion.id] === choice.id
                            ? 'border-[var(--course-accent)] bg-surface-elevated text-ink-primary'
                            : 'border-subtle bg-surface-panel/70 text-ink-secondary hover:border-strong hover:text-ink-primary'
                        }`}
                      >
                        <MathInlineText text={choice.label} />
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-1.5 pt-1">
                    <label htmlFor="timed-exam-answer-input" className="block text-xs font-medium text-ink-secondary">
                      {currentQuestion.problem.inputLabel}
                    </label>
                    <input
                      id="timed-exam-answer-input"
                      data-testid="timed-exam-answer-input"
                      type="text"
                      value={answersById[currentQuestion.id] ?? ''}
                      onChange={(e) => setAnswersById((prev) => ({ ...prev, [currentQuestion.id]: e.target.value }))}
                      placeholder={currentQuestion.problem.inputPlaceholder}
                      className="w-full rounded-xl border border-subtle bg-surface-panel px-3.5 py-2.5 text-sm font-mono text-ink-primary placeholder:text-ink-muted focus:outline-none focus:border-[var(--course-accent)]"
                    />
                    {currentQuestion.problem.unitHint && <p className="text-[11px] text-ink-muted">{currentQuestion.problem.unitHint}</p>}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-3 flex-wrap pt-1">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={currentIndex === 0}
                    onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-subtle bg-surface-canvas text-xs font-medium text-ink-secondary hover:text-ink-primary disabled:opacity-40 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Prev</span>
                  </button>
                  <button
                    type="button"
                    disabled={currentIndex >= questions.length - 1}
                    onClick={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-subtle bg-surface-canvas text-xs font-medium text-ink-secondary hover:text-ink-primary disabled:opacity-40 cursor-pointer"
                  >
                    <span>Next</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {confirmSubmit ? (
                    <>
                      <span className="text-xs text-amber-300">{questions.length - answeredCount} unanswered — submit anyway?</span>
                      <button
                        type="button"
                        data-testid="timed-exam-confirm-submit-btn"
                        onClick={() => finishExam(questions, answersById, elapsedById, presetId)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Confirm Submit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmSubmit(false)}
                        className="px-2.5 py-1.5 rounded-lg border border-subtle text-xs text-ink-muted hover:text-ink-primary cursor-pointer"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      data-testid="timed-exam-submit-btn"
                      onClick={() => {
                        if (answeredCount < questions.length) setConfirmSubmit(true);
                        else finishExam(questions, answersById, elapsedById, presetId);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer"
                      style={{ backgroundColor: 'var(--course-accent)' }}
                    >
                      <Send className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Submit Exam</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {phase === 'debrief' && gradeResult && (
            <UniversalTimedExamDebrief
              gradeResult={gradeResult}
              sentMissedCount={sentMissedCount}
              onSendAllMissed={handleSendAllMissed}
              onNewExam={() => { submittedRef.current = false; setPhase('setup'); setConfirmSubmit(false); }}
              onClose={onClose}
            />
          )}
        </div>
      </div>
    </div>
  );
});

export default UniversalTimedExamModal;
