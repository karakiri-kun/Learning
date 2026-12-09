import { useCallback, useContext, useDeferredValue, useMemo } from 'react';
import { DEFAULT_LESSONS } from '../data/curriculum';
import { getAdjacentLessons } from '../data/lessonRegistry';
import {
  computeLiveGuideDirective,
  resolveGuideSurfaces,
  type GuideAction,
  type GuideFocalPane,
  type LiveGuideDirective,
} from '../utils/interactiveGuideEngine';
import { focusUnifiedGuideComposer } from '../utils/guideSpotlight';
import type { EnforcementMode, ScheduledStudyBlock } from '../types/workbench';
import {
  WorkbenchStoreContext,
  useRequiredSlice,
  type WorkbenchRootState,
} from './workbenchSlices';

export interface ActiveGuidePlanSummary {
  isConfigured: boolean;
  dailyMinutes: number;
  todayFocusedMinutes: number;
  todayCompletedBlocks: number;
  todayTotalBlocks: number;
  nextTodayBlock: ScheduledStudyBlock | null;
  timerPhase: 'idle' | 'focus' | 'break';
  timerRemainingSeconds: number;
  timerIsRunning: boolean;
  activeBlockTitle: string | null;
  enforcementMode: EnforcementMode;
  onPauseTimer: () => void;
  onResumeTimer: () => void;
  onLaunchNextBlock: () => void;
  onOpenPlanTab: () => void;
}

const selectActiveGuideRawState = (s: WorkbenchRootState) => ({
  activeLesson: s.progress.activeLesson,
  totalLessons: DEFAULT_LESSONS.length,
  activeTaskId: s.progress.activeTaskMeta.id,
  completedTaskIds: s.progress.completedTaskIds,
  staleTaskIds: s.progress.staleTaskIds,
  activeLessonGateStatus: s.progress.activeLessonGateStatus,
  unlockedLessonIds: s.progress.gateSnapshot.unlockedLessonIds,
  isRunningRust: s.runner.isRunningRust,
  executeResult: s.runner.executeResult,
  isOutputStale: s.ui.isOutputStale,
  diagnostics: s.ui.diagnostics,
  taskVerification: s.verifier.taskVerification,
  activeDrill: s.progress.activeDrill,
  drillCheckResult: s.coach.drillCheckResult,
  currentCode: s.progress.currentCode,
  leftPaneTab: s.nav.leftPaneTab,
  isPlanConfigured: s.planner.state.isConfigured,
  planDailyMinutes: s.planner.state.config.dailyMinutes,
  planEnforcementMode: s.planner.state.config.enforcementMode,
  todayFocusedMinutes: s.planner.metrics.todayFocusedMinutes,
  todayCompletedBlocks: s.planner.metrics.todayCompletedCount,
  todayTotalBlocks: s.planner.blocks.filter((b) => b.date === s.planner.metrics.todayKey).length,
  nextTodayBlock:
    s.planner.blocks.find(
      (b) => b.date === s.planner.metrics.todayKey && b.status !== 'completed'
    ) ?? null,
  timerPhase: s.planner.state.timer.phase,
  timerRemainingSeconds: s.planner.state.timer.remainingSeconds,
  timerIsRunning: s.planner.state.timer.isRunning,
  activeBlockTitle: s.planner.state.timer.activeBlockTitle,
  isMentorOpen: s.ui.isMentorOpen,
  isDesktop: s.layout.isDesktop,
  focusMode: s.layout.focusMode,
  setMobilePane: s.nav.setMobilePane,
  onLoadMiniTask: s.actions.handleLoadMiniTask,
  onRunRust: s.runner.runRust,
  onExplainError: s.handlers.handleExplainError,
  onCheckDrillCode: s.handlers.handleCheckDrillCode,
  onStartLessonMasteryPredict: s.nav.handleStartLessonMasteryPredict,
  onStartLessonMasteryDrill: s.nav.handleStartLessonMasteryDrill,
  onStartSynthesisSprint: s.nav.handleStartSynthesisSprint,
  onStartSynthesisDrill: s.nav.handleStartSynthesisDrill,
  onReviewMissedQueue: s.nav.handleReviewMissedQueue,
  onNextLesson: s.nav.handleNextLesson,
  onLeftPaneTabChange: s.actions.handleGuardedLeftPaneTabChange,
  onOpenPlanTab: s.actions.handleOpenPlanTab,
  onApplyMaxVelocityAutopilot: s.planner.applyMaxVelocityAutopilot,
  onLaunchPlannedBlock: s.actions.handleLaunchPlannedBlock,
  onPauseTimer: s.planner.pauseTimer,
  onResumeTimer: s.planner.resumeTimer,
  onToggleMentor: s.handlers.handleToggleMentor,
});

export function useActiveGuideState(): {
  directive: LiveGuideDirective;
  focalPane: GuideFocalPane;
  leftPaneTab: 'lesson' | 'courses' | 'mastery' | 'plan' | 'quirk';
  isDesktop: boolean;
  focusMode: 'split' | 'focus-left' | 'focus-editor';
  isRunningRust: boolean;
  activeLessonId: number;
  planSummary: ActiveGuidePlanSummary;
  executeAction: (action: GuideAction) => void;
} {
  const s = useRequiredSlice('useActiveGuideState', selectActiveGuideRawState);
  const deferredCode = useDeferredValue(s.currentCode);

  const directive = useMemo(() => {
    const { next } = getAdjacentLessons(s.activeLesson.id);
    const isNextLessonUnlocked = Boolean(
      next && s.unlockedLessonIds.includes(next.id)
    );

    return computeLiveGuideDirective({
      activeLesson: s.activeLesson,
      totalLessons: s.totalLessons,
      activeTaskId: s.activeTaskId,
      completedTaskIds: s.completedTaskIds,
      staleTaskIds: s.staleTaskIds,
      activeLessonGateStatus: s.activeLessonGateStatus,
      nextLessonId: next ? next.id : null,
      nextLessonTitle: next ? next.title : null,
      isNextLessonUnlocked,
      isRunningRust: s.isRunningRust,
      executeResult: s.executeResult,
      isOutputStale: s.isOutputStale,
      diagnostics: s.diagnostics,
      taskVerification: s.taskVerification,
      activeDrill: s.activeDrill,
      drillCheckResult: s.drillCheckResult,
      currentCode: deferredCode,
      leftPaneTab: s.leftPaneTab,
      isPlanConfigured: s.isPlanConfigured,
      nextTodayBlock: s.nextTodayBlock,
      timerPhase: s.timerPhase,
      todayCompletedBlocks: s.todayCompletedBlocks,
      todayTotalBlocks: s.todayTotalBlocks,
    });
  }, [
    s.activeLesson,
    s.totalLessons,
    s.activeTaskId,
    s.completedTaskIds,
    s.staleTaskIds,
    s.activeLessonGateStatus,
    s.unlockedLessonIds,
    s.isRunningRust,
    s.executeResult,
    s.isOutputStale,
    s.diagnostics,
    s.taskVerification,
    s.activeDrill,
    s.drillCheckResult,
    deferredCode,
    s.leftPaneTab,
    s.isPlanConfigured,
    s.nextTodayBlock,
    s.timerPhase,
    s.todayCompletedBlocks,
    s.todayTotalBlocks,
  ]);

  const executeAction = useCallback(
    (action: GuideAction) => {
      switch (action.kind) {
        case 'load-task': {
          const targetTask =
            (action.taskId
              ? s.activeLesson.miniTasks.find((t) => t.id === action.taskId)
              : null) ?? s.activeLesson.miniTasks[0];
          if (targetTask) {
            if (s.leftPaneTab !== 'lesson') {
              s.onLeftPaneTabChange('lesson');
            }
            s.onLoadMiniTask(targetTask);
            if (!s.isDesktop) {
              s.setMobilePane('editor');
            }
          }
          return;
        }
        case 'run-code': {
          if (!s.isRunningRust) {
            s.onRunRust();
            if (!s.isDesktop) {
              s.setMobilePane('output');
            }
          }
          return;
        }
        case 'explain-error': {
          s.onExplainError();
          if (!s.isDesktop) {
            s.setMobilePane('output');
          }
          return;
        }
        case 'check-code': {
          s.onCheckDrillCode();
          if (!s.isDesktop) {
            s.setMobilePane('output');
          }
          return;
        }
        case 'open-predict': {
          s.onStartLessonMasteryPredict(
            action.lessonId ?? s.activeLesson.id,
            action.microSkillId
          );
          return;
        }
        case 'open-drill': {
          s.onStartLessonMasteryDrill(
            action.lessonId ?? s.activeLesson.id,
            action.microSkillId
          );
          return;
        }
        case 'open-synthesis-sprint': {
          s.onStartSynthesisSprint(action.lessonId ?? s.activeLesson.id);
          return;
        }
        case 'open-synthesis-drill': {
          s.onStartSynthesisDrill(action.lessonId ?? s.activeLesson.id);
          return;
        }
        case 'review-missed': {
          s.onReviewMissedQueue();
          return;
        }
        case 'next-lesson': {
          s.onNextLesson();
          return;
        }
        case 'open-lesson-tab': {
          s.onLeftPaneTabChange('lesson');
          if (!s.isDesktop) {
            s.setMobilePane('lesson');
          }
          return;
        }
        case 'open-plan': {
          s.onOpenPlanTab();
          return;
        }
        case 'start-autopilot': {
          s.onApplyMaxVelocityAutopilot();
          return;
        }
        case 'launch-next-block': {
          if (s.nextTodayBlock) {
            s.onLaunchPlannedBlock(s.nextTodayBlock);
          } else {
            s.onOpenPlanTab();
          }
          return;
        }
        case 'open-mentor': {
          if (!s.isDesktop) {
            s.setMobilePane('lesson');
          }
          focusUnifiedGuideComposer();
          return;
        }
        case 'focus-editor': {
          if (!s.isDesktop) {
            s.setMobilePane('editor');
          }
          requestAnimationFrame(() => {
            const editorEl = document.querySelector<HTMLElement>(
              '[role="textbox"][aria-label="Rust code editor"]'
            );
            editorEl?.focus();
          });
          return;
        }
      }
    },
    [s]
  );

  const onLaunchNextBlock = useCallback(() => {
    if (s.nextTodayBlock) {
      s.onLaunchPlannedBlock(s.nextTodayBlock);
    } else {
      s.onOpenPlanTab();
    }
  }, [s]);

  const planSummary = useMemo<ActiveGuidePlanSummary>(
    () => ({
      isConfigured: s.isPlanConfigured,
      dailyMinutes: s.planDailyMinutes,
      todayFocusedMinutes: s.todayFocusedMinutes,
      todayCompletedBlocks: s.todayCompletedBlocks,
      todayTotalBlocks: s.todayTotalBlocks,
      nextTodayBlock: s.nextTodayBlock,
      timerPhase: s.timerPhase,
      timerRemainingSeconds: s.timerRemainingSeconds,
      timerIsRunning: s.timerIsRunning,
      activeBlockTitle: s.activeBlockTitle,
      enforcementMode: s.planEnforcementMode,
      onPauseTimer: s.onPauseTimer,
      onResumeTimer: s.onResumeTimer,
      onLaunchNextBlock,
      onOpenPlanTab: s.onOpenPlanTab,
    }),
    [
      onLaunchNextBlock,
      s.activeBlockTitle,
      s.isPlanConfigured,
      s.nextTodayBlock,
      s.onOpenPlanTab,
      s.onPauseTimer,
      s.onResumeTimer,
      s.planDailyMinutes,
      s.planEnforcementMode,
      s.timerIsRunning,
      s.timerPhase,
      s.timerRemainingSeconds,
      s.todayCompletedBlocks,
      s.todayFocusedMinutes,
      s.todayTotalBlocks,
    ]
  );

  const focalPane = useMemo(() => resolveGuideSurfaces(directive).focalPane, [directive]);

  return {
    directive,
    focalPane,
    leftPaneTab: s.leftPaneTab,
    isDesktop: s.isDesktop,
    focusMode: s.focusMode,
    isRunningRust: s.isRunningRust,
    activeLessonId: s.activeLesson.id,
    planSummary,
    executeAction,
  };
}

const selectGuideFocalRawState = (s: WorkbenchRootState) => ({
  activeLesson: s.progress.activeLesson,
  activeTaskId: s.progress.activeTaskMeta.id,
  completedTaskIds: s.progress.completedTaskIds,
  staleTaskIds: s.progress.staleTaskIds,
  activeLessonGateStatus: s.progress.activeLessonGateStatus,
  unlockedLessonIds: s.progress.gateSnapshot.unlockedLessonIds,
  isRunningRust: s.runner.isRunningRust,
  executeResult: s.runner.executeResult,
  isOutputStale: s.ui.isOutputStale,
  diagnostics: s.ui.diagnostics,
  taskVerification: s.verifier.taskVerification,
  activeDrill: s.progress.activeDrill,
  drillCheckResult: s.coach.drillCheckResult,
  leftPaneTab: s.nav.leftPaneTab,
});

/**
 * Lightweight focal-pane selector for `CodeLabWorkspace` that excludes 1-second timer
 * ticks and per-keystroke `currentCode` updates.
 */
export function useGuideFocalPane(): GuideFocalPane {
  const s = useRequiredSlice('useGuideFocalPane', selectGuideFocalRawState);
  return useMemo(() => {
    const { next: nextLesson } = getAdjacentLessons(s.activeLesson.id);
    const directive = computeLiveGuideDirective({
      activeLesson: s.activeLesson,
      totalLessons: DEFAULT_LESSONS.length,
      activeTaskId: s.activeTaskId,
      completedTaskIds: s.completedTaskIds,
      staleTaskIds: s.staleTaskIds,
      activeLessonGateStatus: s.activeLessonGateStatus,
      nextLessonId: nextLesson?.id ?? null,
      nextLessonTitle: nextLesson?.title ?? null,
      isNextLessonUnlocked: nextLesson ? s.unlockedLessonIds.includes(nextLesson.id) : false,
      isRunningRust: s.isRunningRust,
      executeResult: s.executeResult,
      isOutputStale: s.isOutputStale,
      diagnostics: s.diagnostics,
      taskVerification: s.taskVerification,
      activeDrill: s.activeDrill,
      drillCheckResult: s.drillCheckResult,
      currentCode: '',
      leftPaneTab: s.leftPaneTab,
      isPlanConfigured: false,
    });
    return resolveGuideSurfaces(directive).focalPane;
  }, [s]);
}

export function useHasWorkbenchStore(): boolean {
  return Boolean(useContext(WorkbenchStoreContext));
}
