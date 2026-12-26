import { memo, useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight, CheckCircle2, Compass, RotateCcw, SkipForward, Sparkles, Target, X,
} from 'lucide-react';
import { useCourseHubState } from '../../context/courseHubContext';
import type { MathCourseId, MathCourseProgress, MathCourseSpec, MathModuleSpec, MathProblem } from '../../types/course';
import {
  computePlacementRecommendations,
  estimateThetaEap,
  normalizeModuleDifficulty,
  selectNextCatItem,
  shouldTerminateCat,
  type CatItem,
  type CatResponse,
} from '../../utils/diagnostics/irtCatEngine';
import { verifyMathProblemAnswer } from '../../utils/math/mathAnswerVerifier';
import { fetchCourseIrtStats, type ItemIrtStat } from '../../utils/storage/supabaseCommunityClient';
import { MathInlineText } from './MathInlineText';

export interface AdaptivePlacementModalProps {
  readonly isOpen: boolean;
  readonly course: MathCourseSpec;
  readonly progress: MathCourseProgress;
  readonly onSelectModule: (moduleId: string) => void;
  readonly onClose: () => void;
}

interface CourseCatItem extends CatItem {
  readonly problem: MathProblem;
  readonly module: MathModuleSpec;
  readonly usedLiveIrt: boolean;
}

const MIN_LIVE_IRT_ATTEMPTS = 10;
const CAT_MIN_ITEMS = 5;
const CAT_MAX_ITEMS = 8;
const CAT_SE_THRESHOLD = 0.45;

function isQuickCatProblem(problem: MathProblem): boolean {
  const kind = problem.answerSpec.kind;
  return kind === 'numeric' || kind === 'choice' || kind === 'complex' || kind === 'keyword';
}

function buildCourseCatBank(
  course: MathCourseSpec,
  liveStats: Readonly<Record<string, ItemIrtStat>>,
): readonly CourseCatItem[] {
  const items: CourseCatItem[] = [];
  const totalModules = course.modules.length;
  course.modules.forEach((mod, modIdx) => {
    const eligible = mod.problems.filter(isQuickCatProblem);
    eligible.forEach((problem, probIdx) => {
      const stat = liveStats[problem.id];
      const hasLiveIrt = Boolean(
        stat && Number.isFinite(stat.totalAttempts) &&
        stat.totalAttempts >= MIN_LIVE_IRT_ATTEMPTS && Number.isFinite(stat.irtDifficultyLogit),
      );
      const difficulty = hasLiveIrt
        ? Math.max(-2.5, Math.min(2.5, stat.irtDifficultyLogit))
        : normalizeModuleDifficulty(modIdx, totalModules, probIdx, eligible.length);
      items.push({
        id: problem.id, moduleId: mod.id, moduleNumber: mod.number,
        difficulty, problem, module: mod, usedLiveIrt: hasLiveIrt,
      });
    });
  });
  return items;
}

export const AdaptivePlacementModal = memo(function AdaptivePlacementModal({
  isOpen,
  course,
  progress,
  onSelectModule,
  onClose,
}: AdaptivePlacementModalProps) {
  const { markMathProblemPassed, markMathTrapPassed, selectMathModule } = useCourseHubState();
  const [liveStats, setLiveStats] = useState<Readonly<Record<string, ItemIrtStat>>>({});
  const [responses, setResponses] = useState<readonly CatResponse[]>([]);
  const [selectedChoice, setSelectedChoice] = useState('');
  const [answerText, setAnswerText] = useState('');
  const [parseNotice, setParseNotice] = useState<string | null>(null);
  const [sessionDone, setSessionDone] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    fetchCourseIrtStats(course.courseId)
      .then((stats) => { if (!cancelled) setLiveStats(stats); })
      .catch(() => { /* Smoothly falls back to normalized module-order difficulty */ });
    const onKeyDown = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      cancelled = true;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [course.courseId, isOpen, onClose]);

  const catBank = useMemo(() => buildCourseCatBank(course, liveStats), [course, liveStats]);
  const liveCalibratedCount = useMemo(() => catBank.filter((i) => i.usedLiveIrt).length, [catBank]);
  const effectiveMaxItems = Math.min(CAT_MAX_ITEMS, catBank.length);
  const effectiveMinItems = Math.min(CAT_MIN_ITEMS, effectiveMaxItems);

  const estimate = useMemo(() => estimateThetaEap(responses), [responses]);
  const answeredIds = useMemo(() => new Set(responses.map((r) => r.itemId)), [responses]);
  const currentItem = useMemo(() => {
    if (sessionDone || catBank.length === 0) return null;
    return selectNextCatItem(catBank, answeredIds, estimate.theta);
  }, [answeredIds, catBank, estimate.theta, sessionDone]);

  const recommendation = useMemo(
    () =>
      computePlacementRecommendations(
        course.modules.map((m) => ({ id: m.id, number: m.number, title: m.title, shortTitle: m.shortTitle })),
        estimate.theta,
        estimate.se,
      ),
    [course.modules, estimate.se, estimate.theta],
  );
  const moduleById = useMemo(() => new Map(course.modules.map((m) => [m.id, m] as const)), [course.modules]);

  const handleRestart = useCallback(() => {
    setResponses([]);
    setSelectedChoice('');
    setAnswerText('');
    setParseNotice(null);
    setSessionDone(false);
  }, []);

  const recordAndAdvance = useCallback(
    (item: CourseCatItem, correct: boolean) => {
      const nextResponses: CatResponse[] = [
        ...responses,
        { itemId: item.id, moduleId: item.moduleId, difficulty: item.difficulty, correct },
      ];
      const nextEst = estimateThetaEap(nextResponses);
      const nextAnswered = new Set(nextResponses.map((r) => r.itemId));
      const noMoreItems = selectNextCatItem(catBank, nextAnswered, nextEst.theta) === null;
      const done = noMoreItems || shouldTerminateCat(
        nextResponses, nextEst.se, effectiveMinItems, effectiveMaxItems, CAT_SE_THRESHOLD,
      );
      setResponses(nextResponses);
      setSelectedChoice('');
      setAnswerText('');
      setParseNotice(null);
      if (done) setSessionDone(true);
    },
    [catBank, effectiveMaxItems, effectiveMinItems, responses],
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!currentItem) return;
    const raw = currentItem.problem.answerSpec.kind === 'choice' ? selectedChoice : answerText.trim();
    if (!raw) return;
    const result = verifyMathProblemAnswer(currentItem.problem, raw);
    if (!result.passed && result.errorCode === 'parse-error') {
      setParseNotice(result.feedback);
      return;
    }
    recordAndAdvance(currentItem, result.passed);
  };

  const handleApplyPlacement = () => {
    const mathCourseId = course.courseId as MathCourseId;
    const passedProblems = new Set(progress.completedProblemIds);
    const passedTraps = new Set(progress.passedTrapIds);

    for (const modId of recommendation.placeOutModuleIds) {
      const mod = moduleById.get(modId);
      if (!mod) continue;
      for (const p of mod.problems) {
        if (!passedProblems.has(p.id)) markMathProblemPassed(mathCourseId, p.id, 'verified');
      }
      for (const t of mod.traps) {
        if (!passedTraps.has(t.id)) markMathTrapPassed(mathCourseId, t.id);
      }
    }
    if (recommendation.frontierModuleId) {
      selectMathModule(mathCourseId, recommendation.frontierModuleId);
      onSelectModule(recommendation.frontierModuleId);
    }
    onClose();
  };

  if (!isOpen) return null;

  const isChoice = currentItem?.problem.answerSpec.kind === 'choice';
  const choices = currentItem?.problem.answerSpec.kind === 'choice' ? currentItem.problem.answerSpec.choices : [];
  const questionNumber = Math.min(responses.length + 1, Math.max(1, effectiveMaxItems));
  const correctCount = responses.filter((r) => r.correct).length;
  const frontierMod = recommendation.frontierModuleId ? moduleById.get(recommendation.frontierModuleId) ?? null : null;
  const placeOutModules = recommendation.placeOutModuleIds
    .map((id) => moduleById.get(id))
    .filter((m): m is MathModuleSpec => Boolean(m));
  const precisionPct = Math.round(
    Math.max(0, Math.min(100, ((1.25 - estimate.se) / (1.25 - CAT_SE_THRESHOLD)) * 100)),
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="5-Minute Adaptive Placement Diagnostic"
      data-testid="adaptive-placement-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-strong bg-surface-panel shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-subtle flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-ink-muted">
              <Compass className="w-3.5 h-3.5" style={{ color: 'var(--course-accent)' }} aria-hidden="true" />
              <span>5-Min Adaptive Placement · 1PL IRT CAT</span>
              {liveCalibratedCount > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[11px]">
                  Live IRT ({liveCalibratedCount})
                </span>
              )}
            </div>
            <h2 className="text-base font-semibold text-ink-primary truncate mt-0.5">{course.title}</h2>
          </div>
          <button
            type="button"
            aria-label="Close placement diagnostic"
            data-testid="adaptive-placement-close-btn"
            onClick={onClose}
            className="p-1.5 rounded-lg text-ink-muted hover:text-ink-primary hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-5 space-y-5">
          {catBank.length === 0 ? (
            <div className="text-sm text-ink-secondary py-6 text-center">
              No diagnostic items are available for this course yet.
            </div>
          ) : sessionDone || !currentItem ? (
            <div data-testid="adaptive-placement-results" className="space-y-5">
              <div className="rounded-xl border border-subtle bg-surface-canvas p-4 space-y-3">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="space-y-0.5">
                    <div className="text-[11px] font-mono uppercase tracking-wider text-emerald-300 inline-flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Placement Complete</span>
                    </div>
                    <h3 className="text-base font-semibold text-ink-primary">Estimated Course Readiness</h3>
                  </div>
                  <div className="text-right">
                    <div
                      data-testid="adaptive-placement-readiness-pct"
                      className="text-2xl font-bold font-mono tabular-nums"
                      style={{ color: 'var(--course-accent)' }}
                    >
                      {recommendation.readinessPct}%
                    </div>
                    <div className="text-[11px] font-mono text-ink-muted tabular-nums">
                      θ = {estimate.theta.toFixed(2)} ± {estimate.se.toFixed(2)} · {correctCount}/{responses.length} correct
                    </div>
                  </div>
                </div>
                <div className="h-2 rounded-full bg-white/[0.07] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${recommendation.readinessPct}%`, backgroundColor: 'var(--course-accent)' }}
                  />
                </div>
                <p className="text-xs text-ink-muted">
                  Uses a conservative lower confidence bound (θ − 0.5·SE = {recommendation.conservativeTheta.toFixed(2)}) so foundation topics are never over-skipped.
                </p>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-mono uppercase tracking-wider text-ink-muted">
                  Recommended to Place Out ({placeOutModules.length})
                </div>
                {placeOutModules.length === 0 ? (
                  <div className="rounded-lg border border-subtle bg-surface-canvas/70 px-3.5 py-2.5 text-xs text-ink-secondary">
                    None — starting from Module 1 gives you the strongest foundation.
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {placeOutModules.map((mod) => (
                      <div
                        key={mod.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" aria-hidden="true" />
                          <span className="font-mono text-emerald-300 shrink-0">{String(mod.number).padStart(2, '0')}</span>
                          <span className="font-medium text-ink-primary truncate">{mod.shortTitle}</span>
                        </div>
                        <span className="text-[11px] font-mono text-emerald-300 shrink-0">Place Out</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {frontierMod && (
                <div className="space-y-2">
                  <div className="text-xs font-mono uppercase tracking-wider text-ink-muted">
                    Recommended Starting Frontier Module
                  </div>
                  <div
                    data-testid="adaptive-placement-frontier"
                    className="rounded-xl border border-strong bg-surface-elevated p-3.5 flex items-start gap-2.5"
                  >
                    <Target className="w-4 h-4 mt-0.5 shrink-0" style={{ color: 'var(--course-accent)' }} aria-hidden="true" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-ink-primary">
                        Topic {String(frontierMod.number).padStart(2, '0')} · {frontierMod.shortTitle}
                      </div>
                      <p className="text-xs text-ink-secondary mt-0.5 line-clamp-2">{frontierMod.summary}</p>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 flex-wrap pt-2 border-t border-subtle">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    data-testid="adaptive-placement-keep-btn"
                    className="px-3 py-2 rounded-lg text-xs font-medium text-ink-secondary hover:text-ink-primary border border-subtle hover:border-strong transition-colors cursor-pointer"
                  >
                    Keep Current Progress
                  </button>
                  <button
                    type="button"
                    onClick={handleRestart}
                    className="px-2.5 py-2 rounded-lg text-xs text-ink-muted hover:text-ink-primary inline-flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Retake</span>
                  </button>
                </div>
                <button
                  type="button"
                  data-testid="adaptive-placement-apply-btn"
                  onClick={handleApplyPlacement}
                  style={{ backgroundColor: 'var(--course-accent)', color: 'var(--course-accent-fg)' }}
                  className="px-4 py-2 rounded-lg text-xs font-semibold hover:brightness-110 inline-flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <span>Apply Placement &amp; Jump to Frontier</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs font-mono text-ink-muted tabular-nums">
                  <span data-testid="adaptive-placement-progress">
                    Question {questionNumber} of {effectiveMinItems}–{effectiveMaxItems} · Precision SE {estimate.se.toFixed(2)}
                  </span>
                  <span>Topic {String(currentItem.moduleNumber).padStart(2, '0')}</span>
                </div>
                <div className="h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${Math.max(12, precisionPct)}%`, backgroundColor: 'var(--course-accent)' }}
                  />
                </div>
              </div>

              <div className="rounded-xl border border-subtle bg-surface-canvas p-4 space-y-2.5">
                <div className="text-xs font-semibold text-ink-primary">{currentItem.problem.title}</div>
                <p className="text-xs sm:text-sm text-ink-secondary leading-relaxed">
                  <MathInlineText text={currentItem.problem.prompt} />
                </p>
                {currentItem.problem.givenBullets && currentItem.problem.givenBullets.length > 0 && (
                  <ul className="list-disc pl-4 space-y-1 text-xs text-ink-muted">
                    {currentItem.problem.givenBullets.map((b, idx) => (
                      <li key={idx}><MathInlineText text={b} /></li>
                    ))}
                  </ul>
                )}
                {currentItem.problem.givenTable && (
                  <div className="overflow-x-auto pt-1">
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-subtle text-ink-muted">
                          {currentItem.problem.givenTable.headers.map((h, idx) => (
                            <th key={idx} className="text-left py-1 pr-3 font-medium">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {currentItem.problem.givenTable.rows.map((row, rIdx) => (
                          <tr key={rIdx} className="border-b border-subtle/50 text-ink-secondary">
                            {row.map((cell, cIdx) => (
                              <td key={cIdx} className="py-1 pr-3 font-mono">{cell}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {isChoice ? (
                <div className="space-y-1.5">
                  {choices.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => { setSelectedChoice(c.id); setParseNotice(null); }}
                      className={`w-full text-left px-3.5 py-2.5 rounded-lg border text-xs sm:text-sm transition-colors cursor-pointer ${
                        selectedChoice === c.id
                          ? 'border-[var(--course-accent)] bg-white/[0.08] text-ink-primary'
                          : 'border-strong bg-surface-canvas text-ink-secondary hover:border-white/25'
                      }`}
                    >
                      <MathInlineText text={c.label} />
                    </button>
                  ))}
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-ink-secondary">
                    {currentItem.problem.inputLabel}
                    {currentItem.problem.unitHint && (
                      <span className="ml-1.5 text-ink-muted font-mono">({currentItem.problem.unitHint})</span>
                    )}
                  </label>
                  <input
                    type="text"
                    autoFocus
                    value={answerText}
                    onChange={(e) => { setAnswerText(e.target.value); setParseNotice(null); }}
                    placeholder={currentItem.problem.inputPlaceholder || 'Enter your answer…'}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-surface-canvas border border-strong text-sm font-mono text-ink-primary focus:outline-none focus:border-[var(--course-accent)]"
                  />
                </div>
              )}

              {parseNotice && <p className="text-xs text-amber-300">{parseNotice}</p>}

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-subtle">
                <button
                  type="button"
                  data-testid="adaptive-placement-skip-btn"
                  onClick={() => recordAndAdvance(currentItem, false)}
                  className="px-3 py-2 rounded-lg text-xs text-ink-muted hover:text-ink-primary bg-white/[0.04] hover:bg-white/[0.08] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <SkipForward className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Not Sure / Skip</span>
                </button>
                <button
                  type="submit"
                  data-testid="adaptive-placement-submit-btn"
                  disabled={isChoice ? !selectedChoice : !answerText.trim()}
                  style={{ backgroundColor: 'var(--course-accent)', color: 'var(--course-accent-fg)' }}
                  className="px-4 py-2 rounded-lg text-xs font-semibold hover:brightness-110 disabled:opacity-40 inline-flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <span>Submit Answer</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
});

export default AdaptivePlacementModal;
