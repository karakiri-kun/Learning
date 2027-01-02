import {
  getCourseById,
  getMathModuleIdSet,
  isCatalogMathCourseId,
  isValidCourseId,
} from '../data/courseSummaryCatalog.ts';
import type { CourseId } from '../types/course.ts';
import type { InteractiveLabId } from './labRegistry.ts';

export type RoutableCodeTab = 'lesson' | 'courses' | 'mastery' | 'quirk';
export type RoutableMathTab = 'home' | 'today' | 'cram' | 'roadmap' | 'bank' | 'reference';
export type RoutableCramSubTab = 'spine' | 'tree' | 'mock';
export type RoutableChessTab = 'import' | 'analytics' | 'board' | 'puzzles' | 'pvp';
export type RoutableChessAnalyticsSubTab = 'profile' | 'compare';
export type RoutableFinanceTab = 'overview' | 'ledger' | 'goals' | 'debt' | 'forecast' | 'stress' | 'dossier';
export type RoutableScheduleTab = 'today' | 'calendar' | 'plan';

export interface WorkbenchUrlRoute {
  labId?: InteractiveLabId;
  chessRoomCode?: string;
  chessTab?: RoutableChessTab;
  chessSubTab?: RoutableChessAnalyticsSubTab;
  financeTab?: RoutableFinanceTab;
  scheduleTab?: RoutableScheduleTab;
  courseId?: CourseId;
  lessonId?: number;
  moduleId?: string;
  tab?: RoutableCodeTab;
  mathTab?: RoutableMathTab;
  cramSub?: RoutableCramSubTab;
  view?: 'lesson';
  itemId?: string;
}

const VALID_CODE_TABS = new Set<string>(['lesson', 'courses', 'mastery', 'quirk']);
const VALID_MATH_TABS = new Set<string>(['home', 'today', 'cram', 'roadmap', 'bank', 'reference']);
const VALID_CRAM_SUB_TABS = new Set<string>(['spine', 'tree', 'mock']);
const VALID_CHESS_TABS = new Set<string>(['import', 'analytics', 'board', 'puzzles', 'pvp']);
const VALID_CHESS_SUB_TABS = new Set<string>(['profile', 'compare']);
const VALID_FINANCE_TABS = new Set<string>(['overview', 'ledger', 'goals', 'debt', 'forecast', 'stress', 'dossier']);
const VALID_SCHEDULE_TABS = new Set<string>(['today', 'calendar', 'plan']);

function isValidMathModuleForCourse(courseId: CourseId, moduleId: string): boolean {
  return isCatalogMathCourseId(courseId) && getMathModuleIdSet(courseId).has(moduleId);
}

/**
 * Parses a workbench pathname + query string into structured route fields.
 * Supports:
 *   /course/:courseId
 *   /course/:courseId/lesson/:lessonId
 *   /course/:courseId/module/:moduleId
 *   ?tab=lesson|courses|mastery|quirk (code courses)
 *   ?tab=home|today|cram|roadmap|bank|reference (math courses)
 */
export function parseWorkbenchUrl(pathname: string, search = ''): WorkbenchUrlRoute {
  const cleanPath = pathname.replace(/\/+$/, '') || '/';
  const segments = cleanPath.split('/').filter(Boolean);
  const route: WorkbenchUrlRoute = {};

  if (segments[0] === 'labs' && segments[1] === 'chess') {
    route.labId = 'chess-workbench';
    if (search) {
      const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
      const rawRoom = params.get('room')?.trim().toUpperCase();
      if (rawRoom && /^[A-Z0-9]{4,12}$/.test(rawRoom)) {
        route.chessRoomCode = rawRoom;
      }
      const rawTab = params.get('tab')?.trim().toLowerCase();
      if (rawTab && VALID_CHESS_TABS.has(rawTab)) {
        route.chessTab = rawTab as RoutableChessTab;
      }
      const rawSub = params.get('sub')?.trim().toLowerCase();
      if (rawSub && VALID_CHESS_SUB_TABS.has(rawSub)) {
        route.chessSubTab = rawSub as RoutableChessAnalyticsSubTab;
      }
    }
    return route;
  }

  if (segments[0] === 'labs' && segments[1] === 'finance') {
    route.labId = 'finance-workbench';
    if (search) {
      const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
      const rawTab = params.get('tab')?.trim().toLowerCase();
      if (rawTab && VALID_FINANCE_TABS.has(rawTab)) {
        route.financeTab = rawTab as RoutableFinanceTab;
      } else {
        route.financeTab = 'overview';
      }
    } else {
      route.financeTab = 'overview';
    }
    return route;
  }

  if (segments[0] === 'labs' && segments[1] === 'schedule') {
    route.labId = 'schedule-workbench';
    if (search) {
      const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
      const rawTab = params.get('tab')?.trim().toLowerCase();
      if (rawTab && VALID_SCHEDULE_TABS.has(rawTab)) {
        route.scheduleTab = rawTab as RoutableScheduleTab;
      } else {
        route.scheduleTab = 'today';
      }
    } else {
      route.scheduleTab = 'today';
    }
    return route;
  }

  if (segments[0] === 'course' && segments[1] && isValidCourseId(segments[1])) {
    route.courseId = segments[1];

    if (segments[2] === 'lesson' && segments[3]) {
      const parsedLesson = Number.parseInt(segments[3], 10);
      if (Number.isInteger(parsedLesson) && parsedLesson >= 1 && parsedLesson <= 64) {
        route.lessonId = parsedLesson;
      }
      if (segments[4] && VALID_CODE_TABS.has(segments[4])) {
        route.tab = segments[4] as RoutableCodeTab;
      }
    } else if (segments[2] === 'module' && segments[3]) {
      if (isValidMathModuleForCourse(route.courseId, segments[3])) {
        route.moduleId = segments[3];
      }
      if (segments[4] && VALID_MATH_TABS.has(segments[4])) {
        route.mathTab = segments[4] as RoutableMathTab;
      }
    } else if (segments[2] && VALID_CODE_TABS.has(segments[2])) {
      route.tab = segments[2] as RoutableCodeTab;
    } else if (
      segments[2] &&
      getCourseById(route.courseId).labMode === 'math' &&
      VALID_MATH_TABS.has(segments[2])
    ) {
      route.mathTab = segments[2] as RoutableMathTab;
    }
  }

  if (search) {
    const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
    const rawCourse = params.get('course');
    if (!route.courseId && rawCourse && isValidCourseId(rawCourse)) {
      route.courseId = rawCourse;
    }
    const rawModule = params.get('module');
    if (!route.moduleId && route.courseId && rawModule && isValidMathModuleForCourse(route.courseId, rawModule)) {
      route.moduleId = rawModule;
    }
    const rawTab = params.get('tab');
    if (rawTab) {
      const isMathCourse = Boolean(route.courseId && getCourseById(route.courseId).labMode === 'math');
      if (isMathCourse && VALID_MATH_TABS.has(rawTab)) {
        route.mathTab = rawTab as RoutableMathTab;
      } else if (VALID_CODE_TABS.has(rawTab)) {
        route.tab = rawTab as RoutableCodeTab;
      }
    }
    const rawSub = params.get('sub');
    if (rawSub && route.mathTab === 'cram' && VALID_CRAM_SUB_TABS.has(rawSub)) {
      route.cramSub = rawSub as RoutableCramSubTab;
    }
    const rawView = params.get('view');
    if (rawView === 'lesson') {
      route.view = 'lesson';
    }
    const rawItem = params.get('item');
    if (rawItem && /^[a-z0-9_-]{3,80}$/i.test(rawItem)) {
      route.itemId = rawItem;
    }
  }

  return route;
}

/**
 * Serializes current workbench state into a clean canonical URL path + query string.
 */
export function buildWorkbenchUrl(params: {
  labId?: InteractiveLabId;
  chessRoomCode?: string;
  chessTab?: RoutableChessTab;
  chessSubTab?: RoutableChessAnalyticsSubTab;
  financeTab?: RoutableFinanceTab;
  scheduleTab?: RoutableScheduleTab;
  courseId?: CourseId;
  lessonId?: number;
  moduleId?: string;
  tab?: string;
  mathTab?: RoutableMathTab;
  cramSub?: RoutableCramSubTab;
  view?: 'lesson';
  itemId?: string;
}): string {
  const { labId, chessRoomCode, chessTab, chessSubTab, financeTab, scheduleTab, courseId, lessonId, moduleId, tab, mathTab, cramSub, view, itemId } = params;
  if (labId === 'schedule-workbench') {
    const query = new URLSearchParams();
    if (scheduleTab && scheduleTab !== 'today' && VALID_SCHEDULE_TABS.has(scheduleTab)) {
      query.set('tab', scheduleTab);
    }
    const qs = query.toString();
    return qs ? `/labs/schedule?${qs}` : '/labs/schedule';
  }
  if (labId === 'finance-workbench') {
    const query = new URLSearchParams();
    if (financeTab && financeTab !== 'overview' && VALID_FINANCE_TABS.has(financeTab)) {
      query.set('tab', financeTab);
    }
    const qs = query.toString();
    return qs ? `/labs/finance?${qs}` : '/labs/finance';
  }
  if (labId === 'chess-workbench') {
    const query = new URLSearchParams();
    if (chessTab && chessTab !== 'import' && VALID_CHESS_TABS.has(chessTab)) {
      query.set('tab', chessTab);
    }
    if (chessTab === 'analytics' && chessSubTab === 'compare') {
      query.set('sub', 'compare');
    }
    if (chessRoomCode) {
      query.set('room', chessRoomCode);
    }
    const qs = query.toString();
    return qs ? `/labs/chess?${qs}` : '/labs/chess';
  }
  if (!courseId) {
    return '/';
  }
  const course = getCourseById(courseId);

  let pathname = `/course/${courseId}`;
  if (course.labMode === 'rustc' && typeof lessonId === 'number' && Number.isInteger(lessonId)) {
    pathname += `/lesson/${lessonId}`;
  } else if (course.labMode === 'math' && moduleId && isValidMathModuleForCourse(courseId, moduleId)) {
    pathname += `/module/${moduleId}`;
  }

  const query = new URLSearchParams();
  if (
    course.labMode === 'rustc' &&
    tab &&
    tab !== 'lesson' &&
    VALID_CODE_TABS.has(tab)
  ) {
    query.set('tab', tab);
  } else if (course.labMode === 'math') {
    const candidateMathTab = mathTab ?? (tab && VALID_MATH_TABS.has(tab) ? tab : undefined);
    if (candidateMathTab && candidateMathTab !== 'today' && VALID_MATH_TABS.has(candidateMathTab)) {
      query.set('tab', candidateMathTab);
    }
    if (candidateMathTab === 'cram' && cramSub && cramSub !== 'spine' && VALID_CRAM_SUB_TABS.has(cramSub)) {
      query.set('sub', cramSub);
    }
    if (itemId && /^[a-z0-9_-]{3,80}$/i.test(itemId)) {
      query.set('item', itemId);
    } else if (view === 'lesson') {
      query.set('view', 'lesson');
    }
  }

  const qs = query.toString();
  return qs ? `${pathname}?${qs}` : pathname;
}

/**
 * Computes a descriptive browser document.title for the active course & unit.
 */
export function buildWorkbenchDocumentTitle(params: {
  courseId: CourseId;
  lessonTitle?: string;
  displayLessonNumber?: number;
  moduleTitle?: string;
  moduleNumber?: number;
}): string {
  const course = getCourseById(params.courseId);
  if (course.labMode === 'rustc' && params.lessonTitle) {
    const prefix = params.displayLessonNumber ? `Topic ${params.displayLessonNumber}: ` : '';
    return `${prefix}${params.lessonTitle} · ${course.shortTitle} | Mastery Workbench`;
  }
  if (course.labMode === 'math' && params.moduleTitle) {
    const prefix = params.moduleNumber ? `M${params.moduleNumber}: ` : '';
    return `${prefix}${params.moduleTitle} · ${course.shortTitle} | Mastery Workbench`;
  }
  return `${course.title} | Mastery Workbench`;
}

/**
 * Synchronizes the browser location bar without reloading the SPA.
 */
export function syncBrowserUrl(nextUrl: string, mode: 'push' | 'replace' = 'push'): void {
  if (typeof window === 'undefined' || !window.history) return;
  const currentUrl = `${window.location.pathname}${window.location.search}`;
  if (currentUrl === nextUrl) return;
  try {
    if (mode === 'replace') {
      window.history.replaceState(null, '', nextUrl);
    } else {
      window.history.pushState(null, '', nextUrl);
    }
  } catch {
    // Ignore restricted iframe history policies cleanly
  }
}
