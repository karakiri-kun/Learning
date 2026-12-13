import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, XCircle } from 'lucide-react';
import { isMathCourseId } from '../../data/courses/mathCourses';
import { PROBABILITY_MODULES } from '../../data/courses/probability';
import type { CourseId, MathCourseProgress, MathMasteryTier, MathModuleSpec } from '../../types/course';
import { recordCompletedMockExam } from '../../utils/diagnostics/mockExamHistory';
import { recordCramDrillOutcome } from '../../utils/math/cramAdaptiveCalibration';
import { loadCramBktStore, recordBktAttemptInStore, saveCramBktStore } from '../../utils/math/cramBktMastery';
import { verifyMathProblemAnswer } from '../../utils/math/mathAnswerVerifier';
import {
  buildProceduralMockExam,
  type ProceduralCramMockExamItem,
} from '../../utils/math/proceduralCourseAdapter';
import {
  buildProbabilityMockExam,
  summarizeMockExamResults,
} from '../../utils/math/probabilityCramEngine';
import {
  loadPersistedMockSession,
  savePersistedMockSession,
} from '../../utils/math/probabilityMockStorage';
import { formatSecondsClock } from '../../utils/planner/plannerDateAndDefaults';
import { MathInlineText } from './MathInlineText';
import {
  ProbabilityCramMockGivenData,
  ProbabilityCramMockSetup,
  ProbabilityCramMockSummary,
  type MockExamGenerationMode,
} from './ProbabilityCramMockViews';

export interface MockAttemptMeta {
  moduleId: string;
  kind: 'problem' | 'trap';
  errorCode?: string;
}

interface ProbabilityCramMockExamProps {
  courseId?: CourseId;
  progress: MathCourseProgress;
  modules?: readonly MathModuleSpec[];
  storageKey?: string;
  isVisible?: boolean;
  externalDraftValue?: { text: string; seq: number } | null;
  onActivePhaseChange?: (active: boolean) => void;
  onMarkProblemPassed: (problemId: string, tier?: MathMasteryTier) => void;
  onMarkTrapPassed: (trapId: string, tier?: MathMasteryTier) => void;
  onRecordAttempt: (itemId: string, passed: boolean, meta?: MockAttemptMeta) => void;
  onLaunchRemediation: (moduleId: string, itemId: string, kind: 'problem' | 'trap') => void;
}

type MockPhase = 'setup' | 'active' | 'summary';

function resolveBaseItemId(item: ProceduralCramMockExamItem): string {
  return item.kind === 'trap' ? item.trap.id : item.problem.id;
}

export const ProbabilityCramMockExam = memo(function ProbabilityCramMockExam({
  courseId = 'probability',
  progress,
  modules,
  storageKey,
  isVisible = true,
  externalDraftValue,
  onActivePhaseChange,
  onMarkProblemPassed,
  onMarkTrapPassed,
  onRecordAttempt,
  onLaunchRemediation,
}: ProbabilityCramMockExamProps) {
  const resolvedModules = modules ?? PROBABILITY_MODULES;
  const initialSession = useMemo(
    () => loadPersistedMockSession(storageKey, resolvedModules),
    [resolvedModules, storageKey]
  );
  const [phase, setPhase] = useState<MockPhase>(() => initialSession?.phase ?? 'setup');
  const [examSize, setExamSize] = useState<6 | 10>(() => initialSession?.examSize ?? 6);
  const [examMode, setExamMode] = useState<MockExamGenerationMode>('procedural');
  const [items, setItems] = useState<ProceduralCramMockExamItem[]>(() => initialSession?.items ?? []);
  const [currentIndex, setCurrentIndex] = useState(() => initialSession?.currentIndex ?? 0);
  const [remainingSeconds, setRemainingSeconds] = useState(() => initialSession?.remainingSeconds ?? 15 * 60);
  const [inputDraft, setInputDraft] = useState('');
  const [selectedChoiceId, setSelectedChoiceId] = useState('');
  const [draftsByItemId, setDraftsByItemId] = useState<Record<string, string>>({});
  const [confirmEndExam, setConfirmEndExam] = useState(false);
  const [feedback, setFeedback] = useState<{ passed: boolean; message: string } | null>(null);
  const [passedByItemId, setPassedByItemId] = useState<Record<string, boolean>>(() => initialSession?.passedByItemId ?? {});
  const [answeredIds, setAnsweredIds] = useState<Record<string, boolean>>(() => initialSession?.answeredIds ?? {});

  useEffect(() => {
    if (phase !== 'active' || !isVisible) return;
    const timer = window.setInterval(() => setRemainingSeconds((prev) => Math.max(0, prev - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [isVisible, phase]);

  useEffect(() => {
    if (phase === 'active' && remainingSeconds === 0) setPhase('summary');
  }, [phase, remainingSeconds]);

  const wasActiveRef = useRef(false);
  useEffect(() => {
    onActivePhaseChange?.(phase === 'active');
    if (phase === 'active') {
      wasActiveRef.current = true;
    } else if (phase === 'summary' && wasActiveRef.current && items.length > 0) {
      wasActiveRef.current = false;
      const summaryNow = summarizeMockExamResults(items, passedByItemId);
      recordCompletedMockExam({
        courseId, examSize, items, passedByItemId, answeredIds,
        weakModuleIds: summaryNow.weaknesses.map((w) => w.moduleId),
      });
    }
  }, [answeredIds, courseId, examSize, items, onActivePhaseChange, passedByItemId, phase]);

  useEffect(() => {
    if (phase === 'active' && externalDraftValue?.text) setInputDraft(externalDraftValue.text);
  }, [externalDraftValue, phase]);

  useEffect(() => {
    savePersistedMockSession(
      { phase, examSize, items, currentIndex, remainingSeconds, passedByItemId, answeredIds },
      storageKey
    );
  }, [phase, examSize, items, currentIndex, remainingSeconds, passedByItemId, answeredIds, storageKey]);

  const startMockExam = (size: 6 | 10, mode: MockExamGenerationMode = examMode) => {
    const seed = Math.floor(Date.now()) % 1_000_000;
    const generated: ProceduralCramMockExamItem[] =
      mode === 'procedural'
        ? buildProceduralMockExam({ courseId, modules: resolvedModules, size, seed })
        : [];
    const finalItems: ProceduralCramMockExamItem[] =
      generated.length > 0
        ? generated
        : buildProbabilityMockExam({
            size,
            seed: seed % 100_000,
            progress,
            modules: resolvedModules,
            courseId: isMathCourseId(courseId) ? courseId : undefined,
          });
    setExamMode(mode);
    setExamSize(size);
    setItems(finalItems);
    setCurrentIndex(0);
    setRemainingSeconds(size === 6 ? 15 * 60 : 30 * 60);
    setInputDraft(''); setSelectedChoiceId(''); setDraftsByItemId({});
    setConfirmEndExam(false); setFeedback(null); setPassedByItemId({}); setAnsweredIds({});
    setPhase('active');
  };

  const currentItem = items[currentIndex] ?? null;

  const navigateToIndex = (nextIdx: number) => {
    if (nextIdx < 0 || nextIdx >= items.length || nextIdx === currentIndex) return;
    if (currentItem) {
      const currentVal =
        currentItem.kind === 'trap' || currentItem.problem.answerSpec.kind === 'choice'
          ? selectedChoiceId
          : inputDraft;
      setDraftsByItemId((prev) => ({ ...prev, [currentItem.id]: currentVal }));
    }
    const nextItem = items[nextIdx];
    const saved = draftsByItemId[nextItem.id] ?? '';
    const nextIsChoice = nextItem.kind === 'trap' || nextItem.problem.answerSpec.kind === 'choice';
    setCurrentIndex(nextIdx);
    setInputDraft(nextIsChoice ? '' : saved);
    setSelectedChoiceId(nextIsChoice ? saved : '');
    setFeedback(null);
    setConfirmEndExam(false);
  };

  const syncProceduralMockBkt = (item: ProceduralCramMockExamItem, passed: boolean, isNumeric: boolean) => {
    if (!item.proceduralMeta) return;
    const nextBkt = recordBktAttemptInStore(loadCramBktStore(), {
      conceptId: item.proceduralMeta.conceptId,
      stageId: item.proceduralMeta.stageId,
      isCorrect: passed,
      isNumericInput: isNumeric,
    });
    saveCramBktStore(nextBkt);
    if (isMathCourseId(courseId)) {
      recordCramDrillOutcome({
        courseId, stageId: item.proceduralMeta.stageId, cardId: item.proceduralMeta.conceptId,
        conceptLabel: item.kind === 'trap' ? item.trap.title : item.problem.title,
        relatedItemId: resolveBaseItemId(item), isCorrect: passed, isTransfer: passed,
      });
    }
  };

  const handleSubmitAnswer = () => {
    if (!currentItem) return;
    const meta: MockAttemptMeta = { moduleId: currentItem.moduleId, kind: currentItem.kind };
    const firstAttempt = !answeredIds[currentItem.id];
    const baseItemId = resolveBaseItemId(currentItem);

    if (currentItem.kind === 'trap') {
      if (!selectedChoiceId) return;
      const passed = selectedChoiceId === currentItem.trap.correctChoiceId;
      syncProceduralMockBkt(currentItem, passed, false);
      onRecordAttempt(baseItemId, passed, { ...meta, ...(passed ? {} : { errorCode: 'wrong-choice' }) });
      if (firstAttempt) setPassedByItemId((prev) => ({ ...prev, [currentItem.id]: passed }));
      setAnsweredIds((prev) => ({ ...prev, [currentItem.id]: true }));
      if (passed) onMarkTrapPassed(baseItemId, firstAttempt ? 'verified' : 'assisted');
      setFeedback({
        passed,
        message: passed ? `Correct — ${currentItem.trap.examRule}` : `Missed — ${currentItem.trap.explanation}`,
      });
      return;
    }

    const isChoice = currentItem.problem.answerSpec.kind === 'choice';
    const answer = isChoice ? selectedChoiceId : inputDraft.trim();
    if (!answer) return;
    const outcome = verifyMathProblemAnswer(currentItem.problem, answer);
    syncProceduralMockBkt(currentItem, outcome.passed, !isChoice);
    onRecordAttempt(baseItemId, outcome.passed, { ...meta, ...(outcome.errorCode ? { errorCode: outcome.errorCode } : {}) });
    if (firstAttempt) setPassedByItemId((prev) => ({ ...prev, [currentItem.id]: outcome.passed }));
    setAnsweredIds((prev) => ({ ...prev, [currentItem.id]: true }));
    if (outcome.passed) onMarkProblemPassed(baseItemId, firstAttempt ? 'verified' : 'assisted');
    setFeedback({
      passed: outcome.passed,
      message: outcome.formatTip ? `${outcome.feedback} ${outcome.formatTip}` : outcome.feedback,
    });
  };

  const handleNextOrFinish = () => {
    if (currentIndex < items.length - 1) navigateToIndex(currentIndex + 1);
    else { setConfirmEndExam(false); setPhase('summary'); }
  };

  const summary = useMemo(() => summarizeMockExamResults(items, passedByItemId), [items, passedByItemId]);

  if (phase === 'setup') return <ProbabilityCramMockSetup onStart={startMockExam} />;
  if (phase === 'summary') {
    return (
      <ProbabilityCramMockSummary
        summary={summary}
        examSize={examSize}
        onRestart={(size) => startMockExam(size, examMode)}
        onLaunchRemediation={(modId, itemId, kind) =>
          onLaunchRemediation(modId, itemId.replace(/::proc-\d+$/, ''), kind)
        }
      />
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
          {confirmEndExam ? (
            <span className="inline-flex items-center gap-1.5">
              <button
                type="button"
                data-testid="cram-mock-confirm-end-btn"
                onClick={() => {
                  setConfirmEndExam(false);
                  setPhase('summary');
                }}
                className="text-rose-300 hover:text-rose-200 font-semibold underline underline-offset-2 whitespace-nowrap"
              >
                Confirm End?
              </button>
              <button
                type="button"
                onClick={() => setConfirmEndExam(false)}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] whitespace-nowrap"
              >
                Cancel
              </button>
            </span>
          ) : (
            <button
              type="button"
              data-testid="cram-mock-end-btn"
              onClick={() => setConfirmEndExam(true)}
              className="text-[var(--text-muted)] hover:text-[var(--text-primary)] underline underline-offset-2 whitespace-nowrap"
            >
              End Exam
            </button>
          )}
        </div>
      </div>

      {/* Skip & Review Question Strip */}
      <div className="flex items-center gap-1 flex-wrap" aria-label="Jump to question">
        {items.map((item, idx) => {
          const isCurrent = idx === currentIndex;
          const isDone = Boolean(answeredIds[item.id]);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigateToIndex(idx)}
              aria-current={isCurrent ? 'step' : undefined}
              className={`px-2 py-0.5 text-[11px] font-mono tabular-nums rounded-[3px] border transition-colors ${
                isCurrent
                  ? 'border-[var(--course-accent)] text-[var(--text-primary)] bg-white/[0.1]'
                  : isDone
                    ? 'border-emerald-500/30 text-emerald-300 bg-emerald-500/[0.08]'
                    : 'border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              Q{idx + 1}
            </button>
          );
        })}
      </div>

      {/* Prompt + Given Parameters / Table (mask theorem/week titles until submitted) */}
      <div className="space-y-2.5">
        <h3 className="text-[15px] font-semibold text-[var(--text-primary)] leading-snug">
          {feedback
            ? currentItem.kind === 'trap'
              ? currentItem.trap.title
              : currentItem.problem.title
            : `Question ${currentIndex + 1} — ${currentItem.kind === 'trap' ? 'Conceptual Check' : 'Calculation'}`}
        </h3>
        <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
          <MathInlineText
            text={currentItem.kind === 'trap' ? currentItem.trap.statement : currentItem.problem.prompt}
          />
        </p>

        {currentItem.kind === 'problem' && (
          <ProbabilityCramMockGivenData problem={currentItem.problem} revealed={Boolean(feedback)} />
        )}
      </div>

      {/* Answer Controls */}
      {isChoiceItem ? (
        <div
          role="radiogroup"
          aria-label="Answer choices"
          onKeyDown={(e) => {
            const num = Number(e.key);
            if (num >= 1 && num <= choices.length) {
              setSelectedChoiceId(choices[num - 1].id);
            } else if (e.key === 'Enter') {
              e.preventDefault();
              if (feedback) handleNextOrFinish();
              else handleSubmitAnswer();
            }
          }}
          className="space-y-2"
        >
          {choices.map((c) => {
            const selected = selectedChoiceId === c.id;
            return (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={selected}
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
                if (feedback) handleNextOrFinish();
                else handleSubmitAnswer();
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
          role="status"
          aria-live="polite"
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
            <div data-testid="cram-mock-derivation" className="pt-2 border-t border-white/10 space-y-1.5 text-[var(--text-secondary)]">
              <div className="text-[11px] font-mono text-[var(--text-muted)]">Worked Derivation</div>
              <ol className="list-decimal pl-4 space-y-1">
                {currentItem.problem.derivationSteps.map((step, idx) => (
                  <li key={idx}><MathInlineText text={step} /></li>
                ))}
              </ol>
              <p className="pt-1 text-emerald-300 font-medium">Key takeaway: <MathInlineText text={currentItem.problem.takeaway} /></p>
            </div>
          )}
        </div>
      )}
      <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
        <div className="flex items-center gap-2">
          <button type="button" data-testid="cram-mock-prev-btn" disabled={currentIndex === 0} onClick={() => navigateToIndex(currentIndex - 1)} className="px-2.5 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-white/[0.04] hover:bg-white/[0.08] disabled:opacity-35 disabled:cursor-not-allowed rounded-[4px] inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors">
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" /><span>Prev</span>
          </button>
          <button
            type="button"
            data-testid="cram-mock-submit-btn"
            disabled={isChoiceItem ? !selectedChoiceId : !inputDraft.trim()}
            onClick={handleSubmitAnswer}
            style={isAnswered ? undefined : { backgroundColor: 'var(--course-accent)' }}
            className={
              isAnswered
                ? 'px-3.5 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-white/[0.06] hover:bg-white/[0.11] disabled:opacity-45 disabled:cursor-not-allowed rounded-[4px] whitespace-nowrap shrink-0 transition-colors'
                : 'px-4 py-2 text-xs font-semibold text-[#0B0D11] hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed rounded-[4px] whitespace-nowrap shrink-0 transition-all'
            }
          >
            {isAnswered ? 'Try Again (Unscored)' : 'Submit Answer'}
          </button>
        </div>
        <button
          type="button"
          data-testid="cram-mock-next-btn"
          onClick={handleNextOrFinish}
          style={isAnswered ? { backgroundColor: 'var(--course-accent)', color: 'var(--course-accent-fg)' } : undefined}
          className={
            isAnswered
              ? 'tactile-primary px-4 py-2 text-xs font-semibold hover:brightness-110 rounded-[4px] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all'
              : 'px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] bg-white/[0.06] hover:bg-white/[0.11] rounded-[4px] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors'
          }
        >
          <span>{currentIndex < items.length - 1 ? 'Next Question' : 'View Breakdown'}</span><ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
});
