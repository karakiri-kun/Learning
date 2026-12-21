import type {
  ActiveDrillContext,
  ActiveTaskSpecContext,
  CurriculumRules,
  LessonSpec,
  RustExecuteResult,
  TutorResponse,
} from '../types/workbench.ts';
import {
  buildDeterministicCheckCodeFallback,
  buildDeterministicExplainFallback,
  buildDeterministicQuirkFallback,
  type DeterministicCheckCodeFallbackInput,
} from '../../shared/offlineFallbacks.ts';

/**
 * Delegates directly to the shared deterministic `explain-error` fallback engine
 * in `/shared/offlineFallbacks.ts` so client and server share a single source of truth.
 */
export const buildClientOfflineExplainFallback: (
  lesson: LessonSpec,
  compilerStderr?: string
) => TutorResponse = buildDeterministicExplainFallback;

/**
 * Delegates directly to the shared deterministic `ask-quirk` fallback engine
 * in `/shared/offlineFallbacks.ts` so Quirk Chat stays helpful even while waking/offline.
 */
export const buildClientOfflineQuirkFallback: (
  lesson: LessonSpec,
  userQuestion: string,
  code: string
) => TutorResponse = buildDeterministicQuirkFallback;

/**
 * Delegates directly to the shared deterministic `check-code` fallback engine
 * in `/shared/offlineFallbacks.ts` so client and server share a single source of truth.
 */
export function buildClientOfflineCheckCodeFallback(
  params: DeterministicCheckCodeFallbackInput & {
    lesson: LessonSpec;
    code?: string;
    userCode?: string;
    rules?: CurriculumRules;
    execResult?: RustExecuteResult | null;
    executeResult?: RustExecuteResult | null;
    activeDrill?: ActiveDrillContext | null;
    activeTask?: ActiveTaskSpecContext | null;
  }
): TutorResponse {
  return buildDeterministicCheckCodeFallback(params);
}
