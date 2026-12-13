import { memo, useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Coffee,
  GitBranch,
  Timer,
} from 'lucide-react';
import { useCramStudioContext } from '../../context/CramStudioContext';
import type { GuidedStageLessonSpec } from '../../data/courses/probability/cramLessonsData';
import {
  getCourseWeakCalibrationRecords,
  inferCourseIdFromStageId,
  loadCramCalibrationStore,
  subscribeCramCalibration,
  type CramConceptCalibrationRecord,
} from '../../utils/math/cramAdaptiveCalibration';
import type { ProbabilityCramReadiness } from '../../utils/math/probabilityCramEngine';
import { formatSecondsClock } from '../../utils/planner/plannerDateAndDefaults';
import { ProbabilityCramStageBody } from './ProbabilityCramStageBody';

interface ProbabilityCramSpineViewProps {
  readiness: ProbabilityCramReadiness;
  activeItemId?: string;
  completedProblemSet: ReadonlySet<string>;
  passedTrapSet: ReadonlySet<string>;
  masteryTierByItemId?: Readonly<Record<string, 'assisted' | 'verified'>>;
  completedGuidedStageSet: ReadonlySet<string>;
  guidedLessons?: Readonly<Record<string, GuidedStageLessonSpec>>;
  finderTitle?: string;
  stageBudgetMinutes?: Readonly<Record<number, number>>;
  fastTrackEnabled?: boolean;
  defaultBreakMin?: number;
  timerPhase: string;
  timerIsRunning: boolean;
  timerActiveTitle: string | null;
  timerRemainingSeconds: number;
  firstGlobalUnsolvedTrap: { moduleId: string; trapId: string } | null;
  onStartGuidedLesson: (stageId: string, initialStepIdx?: number) => void;
  onLaunchItem: (moduleId: string, itemId: string, kind: 'problem' | 'trap') => void;
  onStartStageTimer: (stageNumber: number, title: string, durationMinutes: number, firstModuleId: string) => void;
  onTriggerBreak?: (afterStageNumber: number) => void;
  onOpenMock: () => void;
  onOpenTree: () => void;
}

export const ProbabilityCramSpineView = memo(function ProbabilityCramSpineView({
  readiness,
  activeItemId,
  completedProblemSet,
  passedTrapSet,
  masteryTierByItemId,
  completedGuidedStageSet,
  guidedLessons: guidedLessonsProp,
  finderTitle: finderTitleProp,
  stageBudgetMinutes,
  fastTrackEnabled = false,
  defaultBreakMin = 15,
  timerPhase,
  timerIsRunning,
  timerActiveTitle,
  timerRemainingSeconds,
  firstGlobalUnsolvedTrap,
  onStartGuidedLesson,
  onLaunchItem,
  onStartStageTimer,
  onTriggerBreak,
  onOpenMock,
  onOpenTree,
}: ProbabilityCramSpineViewProps) {
  const studioCtx = useCramStudioContext();
  const guidedLessons = guidedLessonsProp ?? studioCtx?.pack.guidedLessons ?? {};
  const finderTitle = finderTitleProp ?? studioCtx?.pack.finderTitle ?? 'Formula Finder & 60s Blitz';
  const [expandedStageId, setExpandedStageId] = useState<string>('');

  const currentStageNumber = readiness.nextTarget?.stageNumber ?? 5;
  const currentSummary =
    readiness.stages.find((s) => s.stage.stageNumber === currentStageNumber) ?? readiness.stages[0];

  const currentStage = currentSummary.stage;
  const courseId = studioCtx?.courseId ?? inferCourseIdFromStageId(currentStage.id);
  const [weakDrillRecords, setWeakDrillRecords] = useState<readonly CramConceptCalibrationRecord[]>(
    () => getCourseWeakCalibrationRecords(loadCramCalibrationStore(), courseId)
  );

  useEffect(() => {
    setWeakDrillRecords(getCourseWeakCalibrationRecords(loadCramCalibrationStore(), courseId));
    return subscribeCramCalibration((store) => {
      setWeakDrillRecords(getCourseWeakCalibrationRecords(store, courseId));
    });
  }, [courseId]);

  const currentGuidedDone = completedGuidedStageSet.has(currentStage.id);
  const currentFirstAnchor =
    currentStage.anchors.find((a) =>
      a.kind === 'trap' ? !passedTrapSet.has(a.itemId) : !completedProblemSet.has(a.itemId)
    ) ?? null;
  const currentFirstTrapId = currentStage.examTrapIds.find((id) => !passedTrapSet.has(id));
  const currentTrapMod = currentFirstTrapId
    ? currentFirstTrapId.replace(/-t\d+$/, '')
    : currentStage.moduleIds[0];

  const currentStageTimerTitle = `1-Day Cram Stage ${currentStage.stageNumber}: ${currentStage.title}`;
  const isCurrentTimerActive =
    timerPhase !== 'idle' && timerActiveTitle === currentStageTimerTitle;

  const currentAnchorsDone = currentSummary.anchorsDone >= currentSummary.anchorsTotal;
  const currentTrapsDone = currentSummary.trapsDone >= currentSummary.trapsTotal;
  const activeStepIndex: 1 | 2 | 3 = !currentGuidedDone && guidedLessons[currentStage.id]
    ? 1
    : !currentAnchorsDone && currentStage.stageNumber < 5
      ? 2
      : 3;

  const primaryCta = (() => {
    if (!currentGuidedDone && guidedLessons[currentStage.id]) {
      return {
        label: `Start Stage ${currentStage.stageNumber}: Guided Lesson`,
        onClick: () => onStartGuidedLesson(currentStage.id),
      };
    }
    if (currentStage.stageNumber === 5) {
      return {
        label: 'Start Timed Mock Exam',
        onClick: onOpenMock,
      };
    }
    if (currentFirstAnchor) {
      const verb = currentSummary.anchorsDone > 0 ? 'Continue Core Practice' : 'Start Core Practice';
      return {
        label: `${verb}: ${currentFirstAnchor.label}`,
        onClick: () =>
          onLaunchItem(currentFirstAnchor.moduleId, currentFirstAnchor.itemId, currentFirstAnchor.kind),
      };
    }
    if (readiness.nextTarget && readiness.nextTarget.stageNumber === currentStage.stageNumber) {
      const nt = readiness.nextTarget;
      return {
        label: nt.kind === 'trap' ? 'Start Quick Trap Check' : `Retry Cold: ${nt.label}`,
        onClick: () => onLaunchItem(nt.moduleId, nt.itemId, nt.kind),
      };
    }
    if (currentFirstTrapId && !fastTrackEnabled) {
      return {
        label: 'Start Quick Trap Check',
        onClick: () => onLaunchItem(currentTrapMod, currentFirstTrapId, 'trap'),
      };
    }
    if (readiness.nextTarget) {
      const nt = readiness.nextTarget;
      return {
        label: `Continue Stage ${nt.stageNumber}: ${nt.label}`,
        onClick: () => onLaunchItem(nt.moduleId, nt.itemId, nt.kind),
      };
    }
    return {
      label: 'Start Timed Mock Exam',
      onClick: onOpenMock,
    };
  })();

  const hasStageStarted = currentGuidedDone || currentSummary.completedPct > 0;

  return (
    <div className="space-y-8">
      {/* Tier 2: Elevated Focus Hero Card (EXACTLY ONE primary CTA, flat non-button stepper) */}
      <section
        aria-label={`Current Focus: Stage ${currentStage.stageNumber}`}
        data-testid="cram-current-stage-hero"
        className="rounded-xl bg-[var(--surface-elevated)] border border-[var(--border-strong)] p-6 space-y-5 shadow-lg"
      >
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="space-y-1.5 min-w-0">
            <div className="text-[11px] font-mono uppercase tracking-wider flex items-center gap-2 flex-wrap">
              <span className="font-semibold" style={{ color: 'var(--course-accent)' }}>
                {hasStageStarted ? `In Progress · Stage ${currentStage.stageNumber}` : `Up Next · Stage ${currentStage.stageNumber}`}
              </span>
              {isCurrentTimerActive && (
                <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-amber-300 tabular-nums normal-case tracking-normal">
                  {timerIsRunning ? 'Timer' : 'Paused'} · {formatSecondsClock(timerRemainingSeconds)}
                </span>
              )}
            </div>
            <h3 className="text-xl font-semibold text-[var(--text-primary)] tracking-tight">
              {currentStage.title}
            </h3>
          </div>

          <span className="text-xs font-mono tabular-nums text-[var(--text-muted)] shrink-0">
            ~{stageBudgetMinutes?.[currentStage.stageNumber] ?? currentStage.durationMinutes} min
            {fastTrackEnabled ? ' · Fast Track' : ''}
          </span>
        </div>

        {/* Flat, non-clickable inline step indicator (zero button-like boxes) */}
        <ol
          aria-label="Stage steps"
          className="flex items-center gap-x-5 gap-y-2 flex-wrap text-xs"
        >
          <li
            className={`inline-flex items-center gap-1.5 ${
              currentGuidedDone
                ? 'text-emerald-400'
                : activeStepIndex === 1
                  ? 'text-[var(--text-primary)] font-medium'
                  : 'text-[var(--text-muted)]'
            }`}
          >
            {currentGuidedDone ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Circle
                className="w-3 h-3 shrink-0"
                style={activeStepIndex === 1 ? { color: 'var(--course-accent)', fill: 'var(--course-accent)' } : undefined}
                aria-hidden="true"
              />
            )}
            <span>Guided Lesson (5 min)</span>
          </li>

          {currentStage.stageNumber < 5 ? (
            <>
              <li
                className={`inline-flex items-center gap-1.5 ${
                  currentAnchorsDone
                    ? 'text-emerald-400'
                    : activeStepIndex === 2
                      ? 'text-[var(--text-primary)] font-medium'
                      : 'text-[var(--text-muted)]'
                }`}
              >
                {currentAnchorsDone ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Circle
                    className="w-3 h-3 shrink-0"
                    style={activeStepIndex === 2 ? { color: 'var(--course-accent)', fill: 'var(--course-accent)' } : undefined}
                    aria-hidden="true"
                  />
                )}
                <span>
                  Core Practice
                  {(activeStepIndex === 2 || currentSummary.anchorsDone > 0) && !currentAnchorsDone
                    ? ` (${currentSummary.anchorsDone}/${currentSummary.anchorsTotal})`
                    : ''}
                </span>
              </li>

              {currentSummary.trapsTotal > 0 && (
                <li
                  className={`inline-flex items-center gap-1.5 ${
                    currentTrapsDone
                      ? 'text-emerald-400'
                      : activeStepIndex === 3
                        ? 'text-[var(--text-primary)] font-medium'
                        : 'text-[var(--text-muted)]'
                  }`}
                >
                  {currentTrapsDone ? (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <Circle
                      className="w-3 h-3 shrink-0"
                      style={activeStepIndex === 3 ? { color: 'var(--course-accent)', fill: 'var(--course-accent)' } : undefined}
                      aria-hidden="true"
                    />
                  )}
                  <span>Exam Trap Check</span>
                </li>
              )}
            </>
          ) : (
            <li
              className={`inline-flex items-center gap-1.5 ${
                activeStepIndex === 3
                  ? 'text-[var(--text-primary)] font-medium'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              <Circle
                className="w-3 h-3 shrink-0"
                style={activeStepIndex === 3 ? { color: 'var(--course-accent)', fill: 'var(--course-accent)' } : undefined}
                aria-hidden="true"
              />
              <span>Full Timed Mock Exam</span>
            </li>
          )}
        </ol>

        {/* Clean zero-pill Live Calibration summary when unresolved drill misses exist */}
        {weakDrillRecords.length > 0 && (
          <div
            data-testid="cram-spine-calibration-note"
            className="pt-3 border-t border-[var(--border-subtle)] flex items-baseline justify-between gap-3 flex-wrap text-xs"
          >
            <span className="text-amber-200/95 min-w-0">
              <strong className="font-semibold text-amber-300">Calibrated to your misses:</strong>{' '}
              {weakDrillRecords
                .slice(0, 3)
                .map((r) => r.conceptLabel)
                .join(', ')}
              {weakDrillRecords.length > 3 ? ` +${weakDrillRecords.length - 3} more` : ''}{' '}
              <span className="text-[var(--text-muted)]">
                — weighted into Cold Recall &amp; Mock Exam
              </span>
            </span>
            <button
              type="button"
              onClick={() => onStartGuidedLesson(weakDrillRecords[0].stageId, 3)}
              className="text-amber-300 hover:text-amber-200 font-medium whitespace-nowrap shrink-0 transition-colors"
            >
              Re-drill Weak Spot →
            </button>
          </div>
        )}

        {/* Single Dominant Primary CTA */}
        <div className="pt-1">
          <button
            type="button"
            data-testid="cram-next-roi-btn"
            onClick={primaryCta.onClick}
            style={{ backgroundColor: 'var(--course-accent)', color: 'var(--course-accent-fg)' }}
            className="px-5 py-2.5 rounded-md text-[13.5px] font-semibold hover:brightness-110 inline-flex items-center gap-2 whitespace-nowrap transition-all"
          >
            <span>{primaryCta.label}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Tier 3: Quiet Roadmap (All 5 stages, inspectable on demand) */}
      <div className="space-y-2">
        <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)] px-1">
          Today’s Roadmap
        </div>
        {readiness.stages.map((summary) => {
          const { stage, completedPct } = summary;
          const isCurrent = stage.id === currentStage.id;
          const isOpen = expandedStageId === stage.id;
          const isCleared = completedPct === 100;
          const showBreakBefore = stage.stageNumber === 3 || stage.stageNumber === 5;

          return (
            <div key={stage.id} className="space-y-2">
              {showBreakBefore && (
                <div className="px-3 py-1.5 text-[11px] font-mono text-[var(--text-muted)] flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5">
                    <Coffee className="w-3.5 h-3.5 text-amber-400/75 shrink-0" aria-hidden="true" />
                    <span>{defaultBreakMin} min break · Step away &amp; consolidate</span>
                  </span>
                  {onTriggerBreak && (
                    <button
                      type="button"
                      onClick={() => onTriggerBreak(stage.stageNumber - 1)}
                      className="text-[11px] text-emerald-300/90 hover:text-emerald-200 transition-colors"
                    >
                      Start Break →
                    </button>
                  )}
                </div>
              )}
              <section
                className={`rounded-xl border px-4 py-3 space-y-2 transition-colors ${
                  isCurrent
                    ? 'bg-[var(--surface-panel)] border-white/[0.12]'
                    : 'bg-[var(--surface-panel)]/70 border-[var(--border-subtle)]'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {isCleared ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                    ) : (
                      <span
                        className={`w-5 h-5 rounded-full text-[11px] font-mono inline-flex items-center justify-center shrink-0 ${
                          isCurrent
                            ? 'text-[var(--text-primary)] bg-white/[0.12] font-semibold'
                            : 'text-[var(--text-muted)] bg-white/[0.04]'
                        }`}
                      >
                        {stage.stageNumber}
                      </span>
                    )}
                    <div className="min-w-0">
                      <div
                        className={`text-sm truncate ${
                          isCurrent
                            ? 'font-medium text-[var(--text-primary)]'
                            : 'font-normal text-[var(--text-secondary)]'
                        }`}
                      >
                        {stage.title}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-[11.5px] font-mono tabular-nums text-[var(--text-muted)]">
                      {isCleared ? (
                        <span className="text-emerald-400">Cleared</span>
                      ) : isCurrent ? (
                        <span style={{ color: 'var(--course-accent)' }}>Current</span>
                      ) : completedPct > 0 ? (
                        `${completedPct}%`
                      ) : (
                        `~${stageBudgetMinutes?.[stage.stageNumber] ?? stage.durationMinutes} min`
                      )}
                    </span>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      data-testid={`cram-stage-toggle-${stage.id}`}
                      onClick={() => setExpandedStageId(isOpen ? '' : stage.id)}
                      className="px-2 py-1 rounded-md text-xs text-[var(--text-muted)] hover:text-white hover:bg-white/[0.06] inline-flex items-center gap-1 transition-colors"
                    >
                      <span>{isOpen ? 'Hide' : 'Inspect'}</span>
                      {isOpen ? (
                        <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <ProbabilityCramStageBody
                    summary={summary}
                    budgetMinutes={stageBudgetMinutes?.[stage.stageNumber]}
                    activeItemId={activeItemId}
                    completedProblemSet={completedProblemSet}
                    passedTrapSet={passedTrapSet}
                    masteryTierByItemId={masteryTierByItemId}
                    completedGuidedStageSet={completedGuidedStageSet}
                    guidedLessons={guidedLessons}
                    firstGlobalUnsolvedTrap={firstGlobalUnsolvedTrap}
                    onStartGuidedLesson={onStartGuidedLesson}
                    onLaunchItem={onLaunchItem}
                    onStartStageTimer={onStartStageTimer}
                    onOpenMock={onOpenMock}
                    onOpenTree={onOpenTree}
                  />
                )}
              </section>
            </div>
          );
        })}
      </div>

      {/* Tier 3 Footer: Demoted Optional Study Tools (secondary tier, never competing with the Focus Card) */}
      <footer className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3 flex-wrap">
        <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
          Optional Study Tools
        </span>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            data-testid="cram-tool-tree"
            onClick={onOpenTree}
            className="px-3 py-1.5 rounded-md text-xs text-[var(--text-secondary)] hover:text-white bg-white/[0.04] hover:bg-white/[0.08] inline-flex items-center gap-1.5 transition-colors"
          >
            <GitBranch className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{finderTitle}</span>
          </button>
          <button
            type="button"
            data-testid="cram-tool-mock"
            onClick={onOpenMock}
            className="px-3 py-1.5 rounded-md text-xs text-[var(--text-secondary)] hover:text-white bg-white/[0.04] hover:bg-white/[0.08] inline-flex items-center gap-1.5 transition-colors"
          >
            <Timer className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Skip to Timed Mock Exam</span>
          </button>
        </div>
      </footer>
    </div>
  );
});
