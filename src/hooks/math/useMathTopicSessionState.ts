import { useCallback, useState } from 'react';
import type { CourseId, MathModuleSpec } from '../../types/course';
import { COURSE_RELEASE_MANIFEST } from '../../utils/governance/releaseManifest';
import type { LessonChapterId } from '../../utils/math/foundationsEngine';
import {
  getActiveItemStepLabel,
  type ActiveMathLabItem,
} from '../../utils/math/mathLabProceduralResolver';
import {
  buildTopicMemoryKey,
  loadTopicSessionMemory,
  markTopicLessonSeenRevision,
  saveTopicSessionMemory,
  setTopicLessonChapter,
} from '../../utils/topicFocusMode';

interface MountedPanes {
  moduleId: string;
  lesson: boolean;
  lab: boolean;
}

interface LessonPracticeSummary {
  nextProblem?: { id: string };
  nextTrap?: { id: string };
}

interface UseMathTopicSessionStateParams {
  courseId: CourseId;
  activeModule: MathModuleSpec;
  activeItem: ActiveMathLabItem;
  activeItemId: string;
  cramFocusView: 'studio' | 'lesson' | 'lab';
  setCramFocusView: (view: 'studio' | 'lesson' | 'lab') => void;
  lessonSummary: LessonPracticeSummary;
  syncFocusUrl: (moduleId: string, itemId?: string, view?: 'lesson') => void;
  onSelectProblem: (moduleId: string, problemId: string) => void;
  onSelectTrap: (moduleId: string, trapId: string) => void;
}

export function useMathTopicSessionState({
  courseId,
  activeModule,
  activeItem,
  activeItemId,
  cramFocusView,
  setCramFocusView,
  lessonSummary,
  syncFocusUrl,
  onSelectProblem,
  onSelectTrap,
}: UseMathTopicSessionStateParams) {
  const [topicMemory, setTopicMemory] = useState(() => loadTopicSessionMemory());
  const [returnFromProblemLabel, setReturnFromProblemLabel] = useState<string | null>(null);
  const [restartLessonFromStart, setRestartLessonFromStart] = useState(false);
  const [lessonLaunchNonce, setLessonLaunchNonce] = useState(0);
  const [mountedPanes, setMountedPanes] = useState<MountedPanes>(() => ({
    moduleId: activeModule.id,
    lesson: cramFocusView === 'lesson',
    lab: cramFocusView === 'lab',
  }));

  const currentCourseRevision = COURSE_RELEASE_MANIFEST[courseId]?.contentRevision ?? 0;
  const topicMemoryKey = buildTopicMemoryKey(courseId, activeModule.id);
  const initialLessonChapter = restartLessonFromStart
    ? undefined
    : (topicMemory.lastLessonChapterByKey[topicMemoryKey] as LessonChapterId | undefined);

  const showBrowse = cramFocusView === 'studio';
  const showLesson = cramFocusView === 'lesson';
  const showSolve = cramFocusView === 'lab';
  const mountLesson =
    !showBrowse && (showLesson || (mountedPanes.moduleId === activeModule.id && mountedPanes.lesson));
  const mountLab =
    !showBrowse && (showSolve || (mountedPanes.moduleId === activeModule.id && mountedPanes.lab));

  const handleLessonMounted = useCallback(() => {
    setTopicMemory((prev) => {
      const next = markTopicLessonSeenRevision(prev, topicMemoryKey, currentCourseRevision);
      if (next !== prev) saveTopicSessionMemory(next);
      return next;
    });
  }, [currentCourseRevision, topicMemoryKey]);

  const resetForModule = useCallback((moduleId: string, view: 'studio' | 'lesson' | 'lab') => {
    setReturnFromProblemLabel(null);
    if (view !== 'lesson') {
      setRestartLessonFromStart(false);
    }
    setMountedPanes({ moduleId, lesson: view === 'lesson', lab: view === 'lab' });
  }, []);

  const markPaneOpened = useCallback(
    (
      moduleId: string,
      pane: 'lesson' | 'lab',
      clearReturn = true,
      options?: { restartFromStart?: boolean }
    ) => {
      if (clearReturn) setReturnFromProblemLabel(null);
      if (pane === 'lesson') {
        const shouldRestart = Boolean(options?.restartFromStart);
        setRestartLessonFromStart(shouldRestart);
        if (shouldRestart) {
          setLessonLaunchNonce((n) => n + 1);
        }
      } else {
        setRestartLessonFromStart(false);
      }
      setMountedPanes((prev) =>
        prev.moduleId === moduleId
          ? { ...prev, [pane]: true }
          : { moduleId, lesson: pane === 'lesson', lab: pane === 'lab' }
      );
    },
    []
  );

  const handleOpenLessonFromLab = useCallback(() => {
    setRestartLessonFromStart(false);
    setReturnFromProblemLabel(getActiveItemStepLabel(activeItem, activeModule).itemLabel);
    setMountedPanes({ moduleId: activeModule.id, lesson: true, lab: true });
    setCramFocusView('lesson');
    syncFocusUrl(activeModule.id, undefined, 'lesson');
  }, [activeItem, activeModule, setCramFocusView, syncFocusUrl]);

  const handleExitToStudio = useCallback(() => {
    resetForModule(activeModule.id, 'studio');
    setCramFocusView('studio');
    syncFocusUrl(activeModule.id, undefined);
  }, [activeModule.id, resetForModule, setCramFocusView, syncFocusUrl]);

  const handleLessonChapterChange = useCallback(
    (ch: LessonChapterId) => {
      setRestartLessonFromStart(false);
      setTopicMemory((prev) => {
        const next = setTopicLessonChapter(prev, topicMemoryKey, ch);
        if (next !== prev) saveTopicSessionMemory(next);
        return next;
      });
    },
    [topicMemoryKey]
  );

  const handleLessonStartPractice = useCallback(() => {
    setRestartLessonFromStart(false);
    setTopicMemory((prev) => {
      const next = markTopicLessonSeenRevision(prev, topicMemoryKey, currentCourseRevision);
      if (next !== prev) saveTopicSessionMemory(next);
      return next;
    });
    if (returnFromProblemLabel) {
      setReturnFromProblemLabel(null);
      setMountedPanes({ moduleId: activeModule.id, lesson: true, lab: true });
      setCramFocusView('lab');
      syncFocusUrl(activeModule.id, activeItemId);
      return;
    }
    setMountedPanes({ moduleId: activeModule.id, lesson: true, lab: true });
    if (lessonSummary.nextProblem) {
      onSelectProblem(activeModule.id, lessonSummary.nextProblem.id);
    } else if (lessonSummary.nextTrap) {
      onSelectTrap(activeModule.id, lessonSummary.nextTrap.id);
    } else if (activeModule.problems[0]) {
      onSelectProblem(activeModule.id, activeModule.problems[0].id);
    }
  }, [
    activeItemId,
    activeModule,
    currentCourseRevision,
    lessonSummary.nextProblem,
    lessonSummary.nextTrap,
    onSelectProblem,
    onSelectTrap,
    returnFromProblemLabel,
    setCramFocusView,
    syncFocusUrl,
    topicMemoryKey,
  ]);

  return {
    topicMemory,
    initialLessonChapter,
    restartLessonFromStart,
    lessonLaunchNonce,
    returnFromProblemLabel,
    showBrowse,
    showLesson,
    showSolve,
    mountLesson,
    mountLab,
    resetForModule,
    markPaneOpened,
    handleOpenLessonFromLab,
    handleExitToStudio,
    handleLessonMounted,
    handleLessonChapterChange,
    handleLessonStartPractice,
  };
}
