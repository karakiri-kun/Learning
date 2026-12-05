import { createContext, useContext, type ReactNode } from 'react';
import { COURSE_CATALOG } from '../data/courseCatalog';
import { DEFAULT_PROBABILITY_PROGRESS, useCourseHub } from '../hooks/useCourseHub';

export type CourseHubState = ReturnType<typeof useCourseHub>;

const noop = () => {};

const FALLBACK_COURSE_HUB_STATE: CourseHubState = {
  activeCourseId: 'rust',
  activeCourse: COURSE_CATALOG[0],
  selectCourse: noop,
  probabilityProgress: DEFAULT_PROBABILITY_PROGRESS,
  selectProbabilityModule: noop,
  markProbabilityProblemPassed: noop,
  markProbabilityTrapPassed: noop,
  recordProbabilityAttempt: noop,
  resetMathProgress: noop,
};

const CourseHubContext = createContext<CourseHubState>(FALLBACK_COURSE_HUB_STATE);

export function CourseHubProvider({ children }: { children: ReactNode }) {
  const hub = useCourseHub();
  return <CourseHubContext.Provider value={hub}>{children}</CourseHubContext.Provider>;
}

export function useCourseHubState(): CourseHubState {
  return useContext(CourseHubContext);
}
