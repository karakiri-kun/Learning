import type { MathModuleSpec } from '../../types/course.ts';
import {
  MATH_TOPIC_INTUITION_BY_MODULE,
  type MathTopicIntuition,
} from '../../data/courses/mathTopicIntuitionData.ts';
import { buildFallbackMathTopicIntuition } from './mathTopicIntuitionLoader.ts';

export { MATH_TOPIC_INTUITION_BY_MODULE };
export type { MathTopicIntuition };
export {
  buildFallbackMathTopicIntuition,
  getCachedMathTopicIntuition,
  isMathTopicIntuitionsLoaded,
  loadMathTopicIntuition,
  loadMathTopicIntuitions,
} from './mathTopicIntuitionLoader.ts';

export function getMathTopicIntuition(module: MathModuleSpec): MathTopicIntuition {
  const curated = MATH_TOPIC_INTUITION_BY_MODULE[module.id];
  if (curated) return curated;

  return buildFallbackMathTopicIntuition(module);
}
