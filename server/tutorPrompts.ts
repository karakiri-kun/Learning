export { buildSpecLockedSystemPrompt } from '../src/utils/specGuard.ts';
export {
  sanitizeActiveDrill,
  sanitizeActiveTask,
  sanitizeDrillConfig,
  sanitizeLearnerProgress,
  sanitizeQuirkHistory,
  sanitizeRules,
  type QuirkHistoryTurn,
} from './prompts/sanitizers.ts';
export { buildTutorUserPrompt, findCrossLessonReferenceNotes } from './prompts/templates.ts';
export { parseStreamedCoachOutput } from './prompts/streamParsers.ts';
export {
  buildDeterministicCheckCodeFallback,
  buildDeterministicExplainFallback,
  buildDeterministicQuirkFallback,
} from './prompts/offlineFallbacks.ts';
