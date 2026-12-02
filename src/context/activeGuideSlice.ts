import { useCallback, useContext, useMemo } from 'react';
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
import {
  WorkbenchStoreContext,
  useRequiredSlice,
  type WorkbenchRootState,
} from './workbenchSlices';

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
  isOutputStale: s.isOutputStale,
  diagnostics: s.diagnostics,
  taskVerification: s.verifier.taskVerification,
  activeDrill: s.progress.activeDrill,
  drillCheckResult: s.coach.drillCheckResult,
  currentCode: s.progress.currentCode,
  leftPaneTab: s.nav.leftPaneTab,
  isPlanConfigured: s.planner.state.isConfigured,
  isMentorOpen: s.isMentorOpen,
  isDesktop: s.layout.isDesktop,
  setMobilePane: s.nav.setMobilePane,
  onLoadMiniTask: s.handleLoadMiniTask,
  onRunRust: s.runner.runRust,
  onExplainError: s.handlers.handleExplainError,
  onCheckDrillCode: s.handlers.handleCheckDrillCode,
  onStartLessonMasteryPredict: s.nav.handleStartLessonMasteryPredict,
  onStartLessonMasteryDrill: s.nav.handleStartLessonMasteryDrill,
  onStartSynthesisSprint: s.nav.handleStartSynthesisSprint,
  onStartSynthesisDrill: s.nav.handleStartSynthesisDrill,
  onReviewMissedQueue: s.nav.handleReviewMissedQueue,
  onNextLesson: s.nav.handleNextLesson,
  onLeftPaneTabChange: s.handleGuardedLeftPaneTabChange,
  onOpenPlanTab: s.handleOpenPlanTab,
  onToggleMentor: s.handlers.handleToggleMentor,
});

export function useActiveGuideState(): {
  directive: LiveGuideDirective;
  focalPane: GuideFocalPane;
  leftPaneTab: 'lesson' | 'courses' | 'mastery' | 'plan' | 'quirk';
  isDesktop: boolean;
  isRunningRust: boolean;
  executeAction: (action: GuideAction) => void;
} {
  const s = useRequiredSlice('useActiveGuideState', selectActiveGuideRawState);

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
      currentCode: s.currentCode,
      leftPaneTab: s.leftPaneTab,
      isPlanConfigured: s.isPlanConfigured,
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
    s.currentCode,
    s.leftPaneTab,
    s.isPlanConfigured,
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
          s.onStartLessonMasteryPredict(action.lessonId ?? s.activeLesson.id);
          return;
        }
        case 'open-drill': {
          s.onStartLessonMasteryDrill(action.lessonId ?? s.activeLesson.id);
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
        case 'open-mentor': {
          s.onLeftPaneTabChange('lesson');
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

  const focalPane = useMemo(() => resolveGuideSurfaces(directive).focalPane, [directive]);

  return {
    directive,
    focalPane,
    leftPaneTab: s.leftPaneTab,
    isDesktop: s.isDesktop,
    isRunningRust: s.isRunningRust,
    executeAction,
  };
}

export function useHasWorkbenchStore(): boolean {
  return Boolean(useContext(WorkbenchStoreContext));
}
