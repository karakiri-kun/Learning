import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { COURSE_CATALOG } from '../data/courseCatalog';
import {
  DEFAULT_IEEE754_PROGRESS,
  DEFAULT_LINALG_PROGRESS,
  DEFAULT_PROBABILITY_PROGRESS,
  DEFAULT_SIGNALS_PROGRESS,
  useCourseHub,
} from '../hooks/useCourseHub';

export type CourseHubState = ReturnType<typeof useCourseHub> & {
  isPlannerDrawerOpen: boolean;
  openPlannerDrawer: () => void;
  closePlannerDrawer: () => void;
  togglePlannerDrawer: () => void;
};

const noop = () => {};

const FALLBACK_COURSE_HUB_STATE: CourseHubState = {
  activeCourseId: 'rust',
  activeCourse: COURSE_CATALOG[0],
  selectCourse: noop,
  mathProgressByCourse: {
    probability: DEFAULT_PROBABILITY_PROGRESS,
    'signals-systems': DEFAULT_SIGNALS_PROGRESS,
    'linear-algebra': DEFAULT_LINALG_PROGRESS,
    ieee754: DEFAULT_IEEE754_PROGRESS,
  },
  selectMathModule: noop,
  markMathProblemPassed: noop,
  markMathTrapPassed: noop,
  setMathItemConfidence: noop,
  markMathCramMilestone: noop,
  recordMathAttempt: noop,
  mathLaunchIntent: null,
  launchMathModuleItem: noop,
  clearMathLaunchIntent: noop,
  probabilityProgress: DEFAULT_PROBABILITY_PROGRESS,
  selectProbabilityModule: noop,
  markProbabilityProblemPassed: noop,
  markProbabilityTrapPassed: noop,
  recordProbabilityAttempt: noop,
  signalsProgress: DEFAULT_SIGNALS_PROGRESS,
  selectSignalsModule: noop,
  markSignalsProblemPassed: noop,
  markSignalsTrapPassed: noop,
  recordSignalsAttempt: noop,
  linalgProgress: DEFAULT_LINALG_PROGRESS,
  ieee754Progress: DEFAULT_IEEE754_PROGRESS,
  applyMergedCloudCourseState: noop,
  applyImportedCourseState: noop,
  resetMathProgress: noop,
  isPlannerDrawerOpen: false,
  openPlannerDrawer: noop,
  closePlannerDrawer: noop,
  togglePlannerDrawer: noop,
};

const CourseHubContext = createContext<CourseHubState>(FALLBACK_COURSE_HUB_STATE);

export function CourseHubProvider({ children }: { children: ReactNode }) {
  const hub = useCourseHub();
  const [isPlannerDrawerOpen, setIsPlannerDrawerOpen] = useState(false);

  const openPlannerDrawer = useCallback(() => setIsPlannerDrawerOpen(true), []);
  const closePlannerDrawer = useCallback(() => setIsPlannerDrawerOpen(false), []);
  const togglePlannerDrawer = useCallback(() => setIsPlannerDrawerOpen((prev) => !prev), []);

  const value = useMemo<CourseHubState>(
    () => ({
      ...hub,
      isPlannerDrawerOpen,
      openPlannerDrawer,
      closePlannerDrawer,
      togglePlannerDrawer,
    }),
    [hub, isPlannerDrawerOpen, openPlannerDrawer, closePlannerDrawer, togglePlannerDrawer]
  );

  return <CourseHubContext.Provider value={value}>{children}</CourseHubContext.Provider>;
}

export function useCourseHubState(): CourseHubState {
  return useContext(CourseHubContext);
}
