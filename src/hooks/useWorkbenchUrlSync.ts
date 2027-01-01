import { useEffect, useRef } from 'react';
import {
  FIRST_MATH_MODULE_SUMMARY,
  getCourseById,
} from '../data/courseSummaryCatalog';
import {
  getCachedCourseModuleCatalog,
  loadCourseModuleCatalog,
} from '../data/courseModuleCatalogLoader';
import {
  getDefaultMathModuleId,
  isMathCourseId,
  resolveMathCourseIdForModule,
  type MathCourseId,
} from '../data/courses/mathCourseMeta';
import { getCourseDisplayLessonNumber } from './progress/courseDisplayMeta';
import {
  buildWorkbenchDocumentTitle,
  buildWorkbenchUrl,
  parseWorkbenchUrl,
  syncBrowserUrl,
} from '../utils/urlRouter';
import type { CourseId, MathCourseProgress } from '../types/course';
import { getInteractiveLabById, type InteractiveLabId } from '../utils/labRegistry';
import type { LeftPaneTab } from '../components/LessonPane';

interface UseWorkbenchUrlSyncParams {
  isHomeView?: boolean;
  isRustLobby?: boolean;
  activeLabId?: InteractiveLabId | null;
  activeCourseId: CourseId;
  activeLessonId: number;
  activeLessonTitle: string;
  leftPaneTab: LeftPaneTab;
  mathProgressByCourse: Readonly<Record<MathCourseId, MathCourseProgress>>;
  unlockedLessonIds: readonly number[];
  hasPendingUpgrade?: boolean;
  onSelectCourse: (courseId: CourseId) => void;
  onSelectLesson: (lessonId: number) => void;
  onSelectMathModule: (courseId: MathCourseId, moduleId: string) => void;
  onPaneTabChange: (tab: LeftPaneTab) => void;
}

function resolveActiveMathModuleId(
  courseId: CourseId,
  mathProgressByCourse: Readonly<Record<MathCourseId, MathCourseProgress>>
): string {
  const mathId: MathCourseId = isMathCourseId(courseId) ? courseId : 'probability';
  return mathProgressByCourse[mathId]?.activeModuleId ?? getDefaultMathModuleId(mathId);
}

/**
 * Bidirectional synchronization between workbench state and browser History API:
 * - Hydrates deep-linked `/course/:courseId/...` URLs on mount
 * - Pushes clean URLs on course / lesson / module / tab changes
 * - Handles browser Back & Forward via `popstate`
 * - Updates `document.title` in a single pass to reflect active course & unit
 */
export function useWorkbenchUrlSync({
  isHomeView = false,
  isRustLobby = false,
  activeLabId = null,
  activeCourseId,
  activeLessonId,
  activeLessonTitle,
  leftPaneTab,
  mathProgressByCourse,
  unlockedLessonIds,
  hasPendingUpgrade = false,
  onSelectCourse,
  onSelectLesson,
  onSelectMathModule,
  onPaneTabChange,
}: UseWorkbenchUrlSyncParams) {
  const hasHydratedUrlRef = useRef(false);
  const pendingHydrateCourseIdRef = useRef<CourseId | null>(null);
  const pendingPopstateUrlRef = useRef<string | null>(null);
  const pendingDeepLinkLessonIdRef = useRef<number | null>(null);
  const callbacksRef = useRef({
    activeCourseId,
    activeLessonId,
    mathProgressByCourse,
    leftPaneTab,
    unlockedLessonIds,
    hasPendingUpgrade,
    onSelectCourse,
    onSelectLesson,
    onSelectMathModule,
    onPaneTabChange,
  });
  callbacksRef.current = {
    activeCourseId,
    activeLessonId,
    mathProgressByCourse,
    leftPaneTab,
    unlockedLessonIds,
    hasPendingUpgrade,
    onSelectCourse,
    onSelectLesson,
    onSelectMathModule,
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
      if (isPopstate) {
        pendingPopstateUrlRef.current = `${window.location.pathname}${window.location.search}`;
      }
      const cb = callbacksRef.current;
      if (parsed.courseId) {
        if (!isPopstate && parsed.courseId !== cb.activeCourseId) {
          pendingHydrateCourseIdRef.current = parsed.courseId;
        }
        cb.onSelectCourse(parsed.courseId);
      }
      if (parsed.moduleId) {
        const targetMathCourse =
          parsed.courseId && isMathCourseId(parsed.courseId)
            ? parsed.courseId
            : resolveMathCourseIdForModule(parsed.moduleId);
        cb.onSelectMathModule(targetMathCourse, parsed.moduleId);
      }
      if (parsed.lessonId) {
        if (cb.unlockedLessonIds.includes(parsed.lessonId)) {
          pendingDeepLinkLessonIdRef.current = null;
          cb.onSelectLesson(parsed.lessonId);
        } else if (!isPopstate) {
          pendingDeepLinkLessonIdRef.current = parsed.lessonId;
        }
      }
      if (parsed.tab && (isPopstate || !cb.hasPendingUpgrade)) {
        cb.onPaneTabChange(parsed.tab);
      } else if (isPopstate || cb.hasPendingUpgrade) {
        cb.onPaneTabChange('lesson');
      }
    };

    if (!hasHydratedUrlRef.current) {
      hasHydratedUrlRef.current = true;
      applyRouteFromLocation(false);
    }

    const handlePopstate = () => {
      applyRouteFromLocation(true);
      window.setTimeout(() => {
        if (pendingPopstateUrlRef.current !== null) {
          pendingPopstateUrlRef.current = null;
          const cb = callbacksRef.current;
          const parsedPop = parseWorkbenchUrl(window.location.pathname, window.location.search);
          if (parsedPop.labId) return;
          const activeMathMod = resolveActiveMathModuleId(
            cb.activeCourseId,
            cb.mathProgressByCourse
          );
          const currentUrl = buildWorkbenchUrl({
            courseId: cb.activeCourseId,
            lessonId: cb.activeLessonId,
            moduleId: activeMathMod,
            tab: cb.leftPaneTab,
            mathTab: parsedPop.courseId === cb.activeCourseId ? parsedPop.mathTab : undefined,
            cramSub: parsedPop.courseId === cb.activeCourseId ? parsedPop.cramSub : undefined,
            view: parsedPop.courseId === cb.activeCourseId ? parsedPop.view : undefined,
            itemId: parsedPop.courseId === cb.activeCourseId ? parsedPop.itemId : undefined,
          });
          syncBrowserUrl(currentUrl, 'replace');
        }
      }, 0);
    };
    window.addEventListener('popstate', handlePopstate);
    return () => window.removeEventListener('popstate', handlePopstate);
  }, []);

  // Fulfill a deep-linked lesson once cloud sync hydrates unlockedLessonIds
  useEffect(() => {
    const pendingLessonId = pendingDeepLinkLessonIdRef.current;
    if (pendingLessonId !== null && unlockedLessonIds.includes(pendingLessonId)) {
      pendingDeepLinkLessonIdRef.current = null;
      callbacksRef.current.onSelectLesson(pendingLessonId);
    }
  }, [unlockedLessonIds]);

  const activeMathModuleId = resolveActiveMathModuleId(activeCourseId, mathProgressByCourse);

  // Push / replace URL & update document.title whenever active workbench route changes
  useEffect(() => {
    if (typeof window === 'undefined' || !hasHydratedUrlRef.current) return;
    if (pendingHydrateCourseIdRef.current !== null) {
      if (activeCourseId !== pendingHydrateCourseIdRef.current) return;
      pendingHydrateCourseIdRef.current = null;
    }
    if (activeLabId) {
      const currentParsed = parseWorkbenchUrl(window.location.pathname, window.location.search);
      const isSameLab = currentParsed.labId === activeLabId;
      const targetUrl = buildWorkbenchUrl({
        labId: activeLabId,
        chessRoomCode: isSameLab ? currentParsed.chessRoomCode : undefined,
        chessTab: isSameLab ? currentParsed.chessTab : undefined,
        chessSubTab: isSameLab ? currentParsed.chessSubTab : undefined,
        financeTab: isSameLab ? currentParsed.financeTab : undefined,
      });
      if (`${window.location.pathname}${window.location.search}` !== targetUrl) {
        syncBrowserUrl(targetUrl, 'push');
      }
      const labDescriptor = getInteractiveLabById(activeLabId);
      if (!/^\[\d{2}:\d{2}/.test(document.title) && labDescriptor) {
        document.title = `${labDescriptor.title} | Mastery Workbench`;
      }
      return;
    }
    if (isHomeView) {
      if (window.location.pathname !== '/' && window.location.pathname !== '') {
        syncBrowserUrl('/', 'push');
      }
      if (!/^\[\d{2}:\d{2}/.test(document.title)) {
        document.title = 'Home | Mastery Workbench';
      }
      return;
    }

    const currentParsed = parseWorkbenchUrl(window.location.pathname, window.location.search);

    const nextUrl = buildWorkbenchUrl({
      courseId: activeCourseId,
      lessonId: isRustLobby && activeCourseId === 'rust' ? undefined : activeLessonId,
      moduleId: activeMathModuleId,
      tab: isRustLobby && activeCourseId === 'rust' ? undefined : leftPaneTab,
      mathTab: currentParsed.courseId === activeCourseId ? currentParsed.mathTab : undefined,
      cramSub: currentParsed.courseId === activeCourseId ? currentParsed.cramSub : undefined,
      view: currentParsed.courseId === activeCourseId ? currentParsed.view : undefined,
      itemId: currentParsed.courseId === activeCourseId ? currentParsed.itemId : undefined,
    });

    if (pendingPopstateUrlRef.current !== null) {
      pendingPopstateUrlRef.current = null;
    } else {
      const isRootPath = window.location.pathname === '/' || window.location.pathname === '';
      syncBrowserUrl(nextUrl, isRootPath ? 'replace' : 'push');
    }

    if (/^\[\d{2}:\d{2}/.test(document.title)) {
      return;
    }

    const course = getCourseById(activeCourseId);
    if (isRustLobby && activeCourseId === 'rust') {
      document.title = 'Rust Language | Mastery Workbench';
    } else if (
      activeCourseId === 'rust' &&
      activeLessonId === 1 &&
      (leftPaneTab === 'lesson' || leftPaneTab === 'plan')
    ) {
      document.title = 'Mastery Workbench';
    } else if (course.labMode === 'rustc') {
      document.title = buildWorkbenchDocumentTitle({
        courseId: activeCourseId,
        lessonTitle: activeLessonTitle,
        displayLessonNumber: getCourseDisplayLessonNumber(activeLessonId, activeCourseId),
      });
    } else if (course.labMode === 'math' && isMathCourseId(activeCourseId)) {
      const cachedCatalog = getCachedCourseModuleCatalog();
      if (cachedCatalog) {
        const activeMod = cachedCatalog.getMathPlannerModuleById(activeCourseId, activeMathModuleId);
        document.title = buildWorkbenchDocumentTitle({
          courseId: activeCourseId,
          moduleNumber: activeMod.number,
          moduleTitle: activeMod.shortTitle,
        });
      } else {
        const fallbackMod = FIRST_MATH_MODULE_SUMMARY[activeCourseId];
        document.title = buildWorkbenchDocumentTitle({
          courseId: activeCourseId,
          moduleNumber: fallbackMod.number,
          moduleTitle: fallbackMod.shortTitle,
        });
        void loadCourseModuleCatalog().then((api) => {
          if (/^\[\d{2}:\d{2}/.test(document.title)) return;
          const activeMod = api.getMathPlannerModuleById(activeCourseId, activeMathModuleId);
          document.title = buildWorkbenchDocumentTitle({
            courseId: activeCourseId,
            moduleNumber: activeMod.number,
            moduleTitle: activeMod.shortTitle,
          });
        });
      }
    } else {
      document.title = buildWorkbenchDocumentTitle({ courseId: activeCourseId });
    }
  }, [
    isHomeView,
    isRustLobby,
    activeLabId,
    activeCourseId,
    activeLessonId,
    activeLessonTitle,
    leftPaneTab,
    activeMathModuleId,
  ]);
}
