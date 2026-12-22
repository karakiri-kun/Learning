import {
  FADED_EXAMPLE_CHECKS,
  type FadedExampleCheck,
  type FadedExampleCheckChoice,
} from '../../data/courses/fadedExampleChecksData.ts';

export type { FadedExampleCheck, FadedExampleCheckChoice };

export function getFadedExampleCheck(moduleId: string): FadedExampleCheck | null {
  return FADED_EXAMPLE_CHECKS[moduleId] ?? null;
}
