import { useEffect, useRef } from 'react';
import {
  getCourseById,
  getMathPlannerModuleById,
  IEEE754_MODULE_IDS,
  LINALG_MODULE_IDS,
  SIGNALS_MODULE_IDS,
} from '../data/courseCatalog';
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
  isHomeView?: boolean;
  isRustLobby?: boolean;
  activeCourseId: CourseId;
  activeLessonId: number;
  activeLessonTitle: string;
  leftPaneTab: LeftPaneTab;
  activeProbabilityModuleId: string;
  activeSignalsModuleId?: string;
  activeLinalgModuleId?: string;
  activeIeee754ModuleId?: string;
  unlockedLessonIds: readonly number[];
  hasPendingUpgrade?: boolean;
  onSelectCourse: (courseId: CourseId) => void;
  onSelectLesson: (lessonId: number) => void;
  onSelectProbabilityModule: (moduleId: string) => void;
  onSelectSignalsModule?: (moduleId: string) => void;
  onSelectLinalgModule?: (moduleId: string) => void;
  onSelectIeee754Module?: (moduleId: string) => void;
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
  isHomeView = false,
  isRustLobby = false,
  activeCourseId,
  activeLessonId,
  activeLessonTitle,
  leftPaneTab,
  activeProbabilityModuleId,
  activeSignalsModuleId = SIGNALS_MODULE_IDS[0] ?? 'sns-m1',
  activeLinalgModuleId = LINALG_MODULE_IDS[0] ?? 'la-m1',
  activeIeee754ModuleId = IEEE754_MODULE_IDS[0] ?? 'ieee-m1',
  unlockedLessonIds,
  hasPendingUpgrade = false,
  onSelectCourse,
  onSelectLesson,
  onSelectProbabilityModule,
  onSelectSignalsModule,
  onSelectLinalgModule,
  onSelectIeee754Module,
  onPaneTabChange,
}: UseWorkbenchUrlSyncParams) {
  const hasHydratedUrlRef = useRef(false);
  const pendingHydrateCourseIdRef = useRef<CourseId | null>(null);
  const pendingPopstateUrlRef = useRef<string | null>(null);
  const pendingDeepLinkLessonIdRef = useRef<number | null>(null);
  const callbacksRef = useRef({
    activeCourseId,
    activeLessonId,
    activeProbabilityModuleId,
    activeSignalsModuleId,
    activeLinalgModuleId,
    activeIeee754ModuleId,
    leftPaneTab,
    unlockedLessonIds,
    hasPendingUpgrade,
    onSelectCourse,
    onSelectLesson,
    onSelectProbabilityModule,
    onSelectSignalsModule,
    onSelectLinalgModule,
    onSelectIeee754Module,
    onPaneTabChange,
  });
  callbacksRef.current = {
    activeCourseId,
    activeLessonId,
    activeProbabilityModuleId,
    activeSignalsModuleId,
    activeLinalgModuleId,
    activeIeee754ModuleId,
    leftPaneTab,
    unlockedLessonIds,
    hasPendingUpgrade,
    onSelectCourse,
    onSelectLesson,
    onSelectProbabilityModule,
    onSelectSignalsModule,
    onSelectLinalgModule,
    onSelectIeee754Module,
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
        if (parsed.courseId === 'signals-systems' || SIGNALS_MODULE_IDS.includes(parsed.moduleId)) {
          cb.onSelectSignalsModule?.(parsed.moduleId);
        } else if (parsed.courseId === 'linear-algebra' || LINALG_MODULE_IDS.includes(parsed.moduleId)) {
          cb.onSelectLinalgModule?.(parsed.moduleId);
        } else if (parsed.courseId === 'ieee754' || IEEE754_MODULE_IDS.includes(parsed.moduleId)) {
          cb.onSelectIeee754Module?.(parsed.moduleId);
        } else {
          cb.onSelectProbabilityModule(parsed.moduleId);
        }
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
          const activeMathMod =
            cb.activeCourseId === 'signals-systems'
              ? cb.activeSignalsModuleId
              : cb.activeCourseId === 'linear-algebra'
                ? cb.activeLinalgModuleId
                : cb.activeCourseId === 'ieee754'
                  ? cb.activeIeee754ModuleId
                  : cb.activeProbabilityModuleId;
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

  // Push / replace URL & update document.title whenever active workbench route changes
  useEffect(() => {
    if (typeof window === 'undefined' || !hasHydratedUrlRef.current) return;
    if (pendingHydrateCourseIdRef.current !== null) {
      if (activeCourseId !== pendingHydrateCourseIdRef.current) return;
      pendingHydrateCourseIdRef.current = null;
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

    const activeMathModuleId =
      activeCourseId === 'signals-systems'
        ? activeSignalsModuleId
        : activeCourseId === 'linear-algebra'
          ? activeLinalgModuleId
          : activeCourseId === 'ieee754'
            ? activeIeee754ModuleId
            : activeProbabilityModuleId;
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
    } else if (course.labMode === 'math') {
      const mathCourseId =
        activeCourseId === 'signals-systems'
          ? 'signals-systems'
          : activeCourseId === 'linear-algebra'
            ? 'linear-algebra'
            : activeCourseId === 'ieee754'
              ? 'ieee754'
              : 'probability';
      const activeMod = getMathPlannerModuleById(mathCourseId, activeMathModuleId);
      document.title = buildWorkbenchDocumentTitle({
        courseId: activeCourseId,
        moduleNumber: activeMod.number,
        moduleTitle: activeMod.shortTitle,
      });
    } else {
      document.title = buildWorkbenchDocumentTitle({ courseId: activeCourseId });
    }
  }, [
    isHomeView,
    isRustLobby,
    activeCourseId,
    activeLessonId,
    activeLessonTitle,
    leftPaneTab,
    activeProbabilityModuleId,
    activeSignalsModuleId,
    activeLinalgModuleId,
    activeIeee754ModuleId,
  ]);
}
