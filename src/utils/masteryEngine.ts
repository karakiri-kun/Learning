export {
  buildSolvedDrillId,
  computeSkillMasteryScore,
  DEFAULT_MASTERY_STATS,
  DIFFICULTY_TIER_KEYS,
  getWeakMasterySkills,
  MISSED_CLEARANCE_TARGET,
  MISSED_REVIEW_COOLDOWN_MS,
  NON_AUTO_SKILL_KEYS,
  recordCompletedSprint,
  recordDrillPassOutcome,
  recordMasteryOutcome,
  recordTaskCompletionEvidence,
  resolveDrillSkillFocus,
  sanitizeMasteryStats,
  type SkillMasteryScore,
} from './mastery/masteryScoring.ts';

export {
  classifyRustcOutcome,
  evaluatePredictionAnswer,
  filterPredictQuestions,
  getAvailableSkillsForScope,
  getAvailableTiersForScope,
  isSkillRelevantToLessons,
  rankPredictQuestions,
  reconcileDrillConfigForLessons,
  reconcilePredictFilterState,
  reconcilePredictionWithRustc,
  recordSeenPredictQuestion,
  resolveNextPredictIndex,
  verifyPredictionAgainstRustc,
  type AvailableSkillOption,
  type AvailableTierOption,
  type PredictFilterOptions,
} from './mastery/predictEngine.ts';

export {
  buildSprintDeck,
  computeSprintSummary,
  finalizeSprintRounds,
  formatCountdown,
} from './mastery/sprintEngine.ts';
