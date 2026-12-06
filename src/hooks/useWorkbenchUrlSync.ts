import { useEffect, useRef } from 'react';
import {
  getCourseById,
  SIGNALS_MODULE_IDS,
} from '../data/courseCatalog';
import { getMathModuleById } from '../data/courses/mathCourses';
import { getCourseDisplayLessonNumber } from './progress/courseLessonScope';
import {
  buildWorkbenchDocumentTitle,
  buildWorkbenchUrl,
  parseWorkbenchUrl,
  syncBrowserUrl,
} from '../utils/urlRouter';
import type { CourseId } from '../types/course';
import type { LeftPaneTab } from '../components/LessonPane';

interface UseWorkbenchUrlSyncParams {
  activeCourseId: CourseId;
  activeLessonId: number;
  activeLessonTitle: string;
  leftPaneTab: LeftPaneTab;
  activeProbabilityModuleId: string;
  activeSignalsModuleId?: string;
  unlockedLessonIds: readonly number[];
  hasPendingUpgrade?: boolean;
  onSelectCourse: (courseId: CourseId) => void;
  onSelectLesson: (lessonId: number) => void;
  onSelectProbabilityModule: (moduleId: string) => void;
  onSelectSignalsModule?: (moduleId: string) => void;
  onPaneTabChange: (tab: LeftPaneTab) => void;
}

/**
 * Bidirectional synchronization between workbench state and browser History API:
 * - Hydrates deep-linked `/course/:courseId/...` URLs on mount
 * - Pushes clean URLs on course / lesson / module / tab changes
 * - Handles browser Back & Forward via `popstate`
 * - Updates `document.title` in a single pass to reflect active course & unit
 */
export function useWorkbenchUrlSync({
  activeCourseId,
  activeLessonId,
  activeLessonTitle,
  leftPaneTab,
  activeProbabilityModuleId,
  activeSignalsModuleId = SIGNALS_MODULE_IDS[0] ?? 'sns-m1',
  unlockedLessonIds,
  hasPendingUpgrade = false,
  onSelectCourse,
  onSelectLesson,
  onSelectProbabilityModule,
  onSelectSignalsModule,
  onPaneTabChange,
}: UseWorkbenchUrlSyncParams) {
  const hasHydratedUrlRef = useRef(false);
  const isApplyingPopstateRef = useRef(false);
  const callbacksRef = useRef({
    unlockedLessonIds,
    hasPendingUpgrade,
    onSelectCourse,
    onSelectLesson,
    onSelectProbabilityModule,
    onSelectSignalsModule,
    onPaneTabChange,
  });
  callbacksRef.current = {
    unlockedLessonIds,
    hasPendingUpgrade,
    onSelectCourse,
    onSelectLesson,
    onSelectProbabilityModule,
    onSelectSignalsModule,
    onPaneTabChange,
  };

  // Initial URL hydration + browser Back/Forward popstate handler
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const applyRouteFromLocation = (isPopstate: boolean) => {
      const parsed = parseWorkbenchUrl(window.location.pathname, window.location.search);
      if (!parsed.courseId && !parsed.tab && !parsed.lessonId && !parsed.moduleId) {
        return;
      }
      isApplyingPopstateRef.current = true;
      const cb = callbacksRef.current;
      if (parsed.courseId) {
        cb.onSelectCourse(parsed.courseId);
      }
      if (parsed.moduleId) {
        if (parsed.courseId === 'signals-systems' || parsed.moduleId.startsWith('sns-')) {
          cb.onSelectSignalsModule?.(parsed.moduleId);
        } else {
          cb.onSelectProbabilityModule(parsed.moduleId);
        }
      }
      if (parsed.lessonId && cb.unlockedLessonIds.includes(parsed.lessonId)) {
        cb.onSelectLesson(parsed.lessonId);
      }
      if (parsed.tab && (isPopstate || !cb.hasPendingUpgrade)) {
        cb.onPaneTabChange(parsed.tab);
      } else if (isPopstate || cb.hasPendingUpgrade) {
        cb.onPaneTabChange('lesson');
      }
      window.setTimeout(() => {
        isApplyingPopstateRef.current = false;
      }, 0);
    };

    if (!hasHydratedUrlRef.current) {
      hasHydratedUrlRef.current = true;
      applyRouteFromLocation(false);
    }

    const handlePopstate = () => applyRouteFromLocation(true);
    window.addEventListener('popstate', handlePopstate);
    return () => window.removeEventListener('popstate', handlePopstate);
  }, []);

  // Push / replace URL & update document.title whenever active workbench route changes
  useEffect(() => {
    if (typeof window === 'undefined' || !hasHydratedUrlRef.current) return;

    const activeMathModuleId =
      activeCourseId === 'signals-systems' ? activeSignalsModuleId : activeProbabilityModuleId;

    const nextUrl = buildWorkbenchUrl({
      courseId: activeCourseId,
      lessonId: activeLessonId,
      moduleId: activeMathModuleId,
      tab: leftPaneTab,
    });

    if (!isApplyingPopstateRef.current) {
      const isRootPath = window.location.pathname === '/' || window.location.pathname === '';
      syncBrowserUrl(nextUrl, isRootPath ? 'replace' : 'push');
    }

    // Do not clobber an active focus timer countdown ([MM:SS Focus] ...) in document.title
    if (/^\[\d{2}:\d{2}/.test(document.title)) {
      return;
    }

    const course = getCourseById(activeCourseId);
    if (
      activeCourseId === 'rust' &&
      activeLessonId === 1 &&
      (leftPaneTab === 'lesson' || leftPaneTab === 'plan')
    ) {
      document.title = 'Rust Beginner Workbench';
    } else if (course.labMode === 'rustc') {
      document.title = buildWorkbenchDocumentTitle({
        courseId: activeCourseId,
        lessonTitle: activeLessonTitle,
        displayLessonNumber: getCourseDisplayLessonNumber(activeLessonId, activeCourseId),
      });
    } else if (course.labMode === 'math') {
      const mathCourseId = activeCourseId === 'signals-systems' ? 'signals-systems' : 'probability';
      const activeMod = getMathModuleById(mathCourseId, activeMathModuleId);
      document.title = buildWorkbenchDocumentTitle({
        courseId: activeCourseId,
        moduleNumber: activeMod.number,
        moduleTitle: activeMod.shortTitle,
      });
    } else {
      document.title = buildWorkbenchDocumentTitle({ courseId: activeCourseId });
    }
  }, [
    activeCourseId,
    activeLessonId,
    activeLessonTitle,
    leftPaneTab,
    activeProbabilityModuleId,
    activeSignalsModuleId,
  ]);
}
