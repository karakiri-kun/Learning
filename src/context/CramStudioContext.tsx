import { createContext, useContext, type ReactNode } from 'react';
import type { MathCourseId, MathCourseProgress } from '../types/course';
import type { MathCramPack } from '../types/mathCramPack';

export interface CramStudioContextValue {
  readonly pack: MathCramPack;
  readonly courseId: MathCourseId;
  readonly progress: MathCourseProgress;
  readonly completedProblemSet: ReadonlySet<string>;
  readonly passedTrapSet: ReadonlySet<string>;
}

const CramStudioContext = createContext<CramStudioContextValue | null>(null);

export function CramStudioProvider({
  value,
  children,
}: {
  value: CramStudioContextValue;
  children: ReactNode;
}) {
  return <CramStudioContext.Provider value={value}>{children}</CramStudioContext.Provider>;
}

export function useCramStudioContext(): CramStudioContextValue | null {
  return useContext(CramStudioContext);
}
