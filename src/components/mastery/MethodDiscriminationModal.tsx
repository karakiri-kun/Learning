import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Clock, Layers, RefreshCw, Send, Sparkles, XCircle } from 'lucide-react';
import type { CourseId } from '../../types/course';
import { recordFsrsReviewEvent } from '../../utils/fsrs/fsrsRuntime';
import {
  DISCRIMINATION_COURSE_ORDER,
  scoreDiscriminationRound,
  selectDiscriminationRound,
  type MethodDiscriminationItem,
} from '../../utils/mastery/methodDiscriminationBank';
import { MathInlineText } from '../math/MathInlineText';
import { Button } from '../ui/Button';
import { OverlayShell } from '../ui/OverlayShell';

export interface MethodDiscriminationModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialCourse?: CourseId | 'all';
  roundSize?: number;
  onSendMissedToFsrs?: (missed: readonly MethodDiscriminationItem[]) => void;
}

const COURSE_LABELS: Readonly<Record<CourseId, string>> = {
  rust: 'Rust',
  ieee754: 'IEEE 754',
  probability: 'Probability',
  'linear-algebra': 'Linear Algebra',
  'engineering-math': 'Eng. Math',
  'signals-systems': 'Signals',
  microprocessor: 'Microproc.',
  'german-reading': 'German',
};

const DIAGNOSIS_SECONDS = 10;

export const MethodDiscriminationModal = memo(function MethodDiscriminationModal({
  isOpen,
  onClose,
  initialCourse = 'all',
  roundSize = 8,
  onSendMissedToFsrs,
}: MethodDiscriminationModalProps) {
  const [courseFilter, setCourseFilter] = useState<CourseId | 'all'>(initialCourse);
  const [timerEnabled, setTimerEnabled] = useState(false);
  const [seed, setSeed] = useState<number>(() => (Date.now() % 90000) + 1000);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [finished, setFinished] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(DIAGNOSIS_SECONDS);
  const [sentToFsrsCount, setSentToFsrsCount] = useState<number | null>(null);

  const effectiveCount = courseFilter === 'all' ? roundSize : Math.min(roundSize, 5);
  const roundItems = useMemo(
    () => selectDiscriminationRound(courseFilter, effectiveCount, seed),
    [courseFilter, effectiveCount, seed]
  );

  const current = roundItems[index];
  const currentAnswer = current ? answers[current.id] : undefined;
  const isAnswered = currentAnswer !== undefined;

  const startFreshRound = useCallback((nextFilter: CourseId | 'all', nextSeed?: number) => {
    setCourseFilter(nextFilter);
    setSeed(nextSeed ?? ((Date.now() % 90000) + Math.floor(Math.random() * 997) + 1));
    setIndex(0);
    setAnswers({});
    setFinished(false);
    setSecondsLeft(DIAGNOSIS_SECONDS);
    setSentToFsrsCount(null);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setCourseFilter(initialCourse);
    setIndex(0);
    setAnswers({});
    setFinished(false);
    setSecondsLeft(DIAGNOSIS_SECONDS);
    setSentToFsrsCount(null);
  }, [isOpen, initialCourse]);

  useEffect(() => {
    if (!isOpen || !timerEnabled || finished || isAnswered || !current) return;
    setSecondsLeft(DIAGNOSIS_SECONDS);
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          setAnswers((ans) => (ans[current.id] === undefined ? { ...ans, [current.id]: -1 } : ans));
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isOpen, timerEnabled, finished, isAnswered, current]);

  const handleSelectOption = useCallback(
    (optionIdx: number) => {
      if (!current || isAnswered || finished) return;
      setAnswers((prev) => ({ ...prev, [current.id]: optionIdx }));
    },
    [current, isAnswered, finished]
  );

  const handleNext = useCallback(() => {
    if (!isAnswered || finished) return;
    if (index + 1 < roundItems.length) {
      setIndex((i) => i + 1);
      setSecondsLeft(DIAGNOSIS_SECONDS);
    } else {
      setFinished(true);
    }
  }, [finished, index, isAnswered, roundItems.length]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (finished) return;
      if (!isAnswered && (event.key === '1' || event.key === '2' || event.key === '3' || event.key === '4')) {
        event.preventDefault();
        handleSelectOption(Number(event.key) - 1);
        return;
      }
      if (isAnswered && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        handleNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [finished, handleNext, handleSelectOption, isAnswered, isOpen, onClose]);

  const score = useMemo(() => scoreDiscriminationRound(roundItems, answers), [roundItems, answers]);

  const handleSendMissedToFsrs = () => {
    if (score.missedItems.length === 0 || sentToFsrsCount !== null) return;
    for (const item of score.missedItems) {
      recordFsrsReviewEvent({ courseId: item.courseId, itemId: item.id, rating: 1, force: true });
    }
    onSendMissedToFsrs?.(score.missedItems);
    setSentToFsrsCount(score.missedItems.length);
  };

  if (!isOpen) return null;

  const pillClass = (active: boolean) =>
    `rounded-full px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
      active
        ? 'bg-sky-500/20 text-sky-200 border border-sky-400/40'
        : 'bg-surface-elevated text-ink-muted hover:text-ink-primary border border-transparent'
    }`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Method-Discrimination Trainer"
      data-testid="method-discrimination-backdrop"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 px-4 pt-10 sm:pt-14 backdrop-blur-sm"
      onClick={onClose}
    >
      <div className="w-full max-w-2xl" onClick={(event) => event.stopPropagation()}>
        <OverlayShell
          title="Which Method Applies Here?"
          icon={<Layers className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />}
          headerExtra={
            <button
              type="button"
              data-testid="method-drill-timer-toggle"
              aria-pressed={timerEnabled}
              onClick={() => {
                setTimerEnabled((prev) => !prev);
                setSecondsLeft(DIAGNOSIS_SECONDS);
              }}
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-mono transition-colors ${
                timerEnabled
                  ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                  : 'border-subtle bg-surface-elevated text-ink-muted hover:text-ink-primary'
              }`}
            >
              <Clock className="w-3 h-3" aria-hidden="true" />
              <span>10s Timer: {timerEnabled ? 'On' : 'Off'}</span>
            </button>
          }
          onClose={onClose}
          closeAriaLabel="Close Method-Discrimination Trainer"
          data-testid="method-discrimination-modal"
          className="max-h-[84vh]"
        >
          <div
            className="flex items-center gap-1.5 overflow-x-auto border-b border-subtle bg-surface-panel/70 px-3.5 py-2 shrink-0"
            role="tablist"
            aria-label="Course filter"
          >
            <button
              type="button"
              role="tab"
              aria-selected={courseFilter === 'all'}
              data-testid="method-filter-all"
              onClick={() => startFreshRound('all')}
              className={pillClass(courseFilter === 'all')}
            >
              All 8 Courses
            </button>
            {DISCRIMINATION_COURSE_ORDER.map((cid) => (
              <button
                key={cid}
                type="button"
                role="tab"
                aria-selected={courseFilter === cid}
                data-testid={`method-filter-${cid}`}
                onClick={() => startFreshRound(cid)}
                className={pillClass(courseFilter === cid)}
              >
                {COURSE_LABELS[cid]}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {!finished && current ? (
              <>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md border border-subtle bg-surface-elevated px-2 py-0.5 font-mono text-[11px] text-ink-secondary">
                      {COURSE_LABELS[current.courseId]}
                    </span>
                    <span className="font-mono text-ink-muted">
                      Item {index + 1} / {roundItems.length}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {timerEnabled && !isAnswered && (
                      <span
                        data-testid="method-drill-countdown"
                        className={`font-mono text-xs font-semibold tabular-nums ${
                          secondsLeft <= 3 ? 'text-rose-300' : 'text-amber-300'
                        }`}
                      >
                        {secondsLeft}s
                      </span>
                    )}
                    <span className="font-mono text-ink-muted tabular-nums">
                      Score {score.correct}/{score.answered}
                    </span>
                  </div>
                </div>

                {timerEnabled && !isAnswered && (
                  <div className="h-1 rounded-full bg-white/[0.08] overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${secondsLeft <= 3 ? 'bg-rose-400' : 'bg-amber-400'}`}
                      style={{ width: `${(secondsLeft / DIAGNOSIS_SECONDS) * 100}%` }}
                    />
                  </div>
                )}

                <div
                  data-testid="method-drill-stem"
                  className="rounded-xl border border-subtle bg-surface-panel p-4 text-sm leading-relaxed text-ink-primary"
                >
                  <MathInlineText text={current.stem} />
                </div>

                <div className="grid grid-cols-1 gap-2">
                  {current.options.map((option, optIdx) => {
                    const isCorrectOpt = optIdx === current.correctIndex;
                    const isSelectedOpt = currentAnswer === optIdx;
                    const stateClass = !isAnswered
                      ? 'border-subtle bg-surface-panel hover:bg-surface-elevated hover:border-strong text-ink-primary'
                      : isCorrectOpt
                        ? 'border-emerald-400/60 bg-emerald-500/12 text-emerald-100'
                        : isSelectedOpt
                          ? 'border-rose-400/60 bg-rose-500/12 text-rose-100'
                          : 'border-subtle/50 bg-surface-panel/50 text-ink-muted opacity-70';

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        disabled={isAnswered}
                        data-testid={`method-option-${optIdx}`}
                        onClick={() => handleSelectOption(optIdx)}
                        className={`w-full text-left rounded-xl border px-3.5 py-2.5 text-sm flex items-center gap-3 transition-colors ${stateClass}`}
                      >
                        <kbd className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border border-strong bg-surface-elevated font-mono text-[11px] font-semibold text-ink-secondary">
                          {optIdx + 1}
                        </kbd>
                        <span className="flex-1 min-w-0">
                          <MathInlineText text={option} />
                        </span>
                        {isAnswered && isCorrectOpt && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                        )}
                        {isAnswered && isSelectedOpt && !isCorrectOpt && (
                          <XCircle className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {isAnswered && (
                  <div
                    data-testid="method-drill-feedback"
                    className={`rounded-xl border p-3.5 space-y-2 text-xs ${
                      currentAnswer === current.correctIndex
                        ? 'border-emerald-400/40 bg-emerald-500/10'
                        : 'border-rose-400/40 bg-rose-500/10'
                    }`}
                  >
                    <div className="font-semibold text-ink-primary flex items-center gap-1.5">
                      {currentAnswer === current.correctIndex ? (
                        <><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" /><span>Correct Diagnosis</span></>
                      ) : currentAnswer === -1 ? (
                        <><Clock className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" /><span>Time&apos;s Up — Review the Structural Cue</span></>
                      ) : (
                        <><XCircle className="w-3.5 h-3.5 text-rose-400" aria-hidden="true" /><span>Missed — Contrast the Structural Cue</span></>
                      )}
                    </div>
                    <p className="text-ink-primary leading-relaxed">
                      <span className="font-semibold text-emerald-300">Structural Cue: </span>
                      <MathInlineText text={current.structuralCue} />
                    </p>
                    <p className="text-ink-secondary leading-relaxed">
                      <span className="font-semibold text-amber-300">Why the Tempting Distractor Fails: </span>
                      <MathInlineText text={current.distractorTrap} />
                    </p>
                    <div className="pt-1 flex justify-end">
                      <Button variant="primary" size="sm" data-testid="method-drill-next" onClick={handleNext}>
                        <span>{index + 1 < roundItems.length ? 'Next Item' : 'View Debrief'}</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div data-testid="method-drill-summary" className="space-y-4">
                <div className="rounded-xl border border-subtle bg-surface-panel p-4 flex items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Method-Discrimination Debrief</span>
                    </div>
                    <p className="text-lg font-semibold text-ink-primary">
                      {score.correct} / {score.total} Diagnosed Correctly ({score.accuracyPct}%)
                    </p>
                  </div>
                  <Button variant="secondary" size="sm" data-testid="method-drill-restart" onClick={() => startFreshRound(courseFilter)}>
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>New Sprint</span>
                  </Button>
                </div>

                {score.missedItems.length > 0 ? (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-secondary">
                        Missed Items ({score.missedItems.length})
                      </h3>
                      <Button
                        variant={sentToFsrsCount !== null ? 'secondary' : 'primary'}
                        size="sm"
                        disabled={sentToFsrsCount !== null}
                        data-testid="method-drill-send-fsrs"
                        onClick={handleSendMissedToFsrs}
                      >
                        <Send className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{sentToFsrsCount !== null ? `Sent ${sentToFsrsCount} to FSRS Deck` : 'Send Missed to FSRS Deck'}</span>
                      </Button>
                    </div>
                    <ul className="space-y-2">
                      {score.missedItems.map((item) => (
                        <li key={item.id} className="rounded-xl border border-subtle bg-surface-panel/70 p-3 space-y-1 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[11px] text-ink-muted">{COURSE_LABELS[item.courseId]}</span>
                            <span className="font-semibold text-emerald-300">{item.options[item.correctIndex]}</span>
                          </div>
                          <p className="text-ink-primary"><MathInlineText text={item.structuralCue} /></p>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-100">
                    Clean sweep! You identified the right structural method on every item in this sprint.
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-subtle bg-surface-panel px-3.5 py-2 text-[11px] text-ink-muted shrink-0">
            <span>Keys: 1–4 choose · Enter next · Esc close</span>
            <span>Contrastive Method Trainer</span>
          </div>
        </OverlayShell>
      </div>
    </div>
  );
});

export default MethodDiscriminationModal;
