export {
  BAYESIAN_PRIOR_MEAN,
  BAYESIAN_PRIOR_WEIGHT,
  buildLegacySolvedDrillId,
  buildSolvedDrillId,
  computeSkillMasteryScore,
  DEFAULT_MASTERY_STATS,
  DIFFICULTY_TIER_KEYS,
  getDrillEvidenceWeight,
  getMissedRecallCooldownRemainingMs,
  getPredictEvidenceWeight,
  getWeakMasterySkills,
  LOW_BREADTH_MASTERY_CAP,
  MC_ONLY_MASTERY_CAP,
  MIN_DISTINCT_ITEMS_FOR_FULL_MASTERY,
  MISSED_CLEARANCE_TARGET,
  MISSED_INITIAL_COOLDOWN_MS,
  MISSED_REVIEW_COOLDOWN_MS,
  NON_AUTO_SKILL_KEYS,
  resolveDrillConstituentSkills,
  resolveDrillSkillFocus,
  resolveTaskSkillFocus,
  type SkillMasteryScore,
  type SkillMasteryTier,
} from './mastery/masteryModel.ts';

export { pickCuratedOfflineDrill } from '../data/mastery/camp/campCuratedCodingDrills.ts';

export { sanitizeMasteryStats } from './mastery/masterySanitizer.ts';

export {
  appendMicroSkillSample,
  backfillMicroSkillMastery,
  evaluateLessonAtomicMicroSkillGate,
  getWeakMicroSkills,
  resolveDrillMicroSkill,
  resolveQuestionMicroSkill,
  VALID_MICRO_SKILL_IDS,
} from './mastery/microSkillBackfill.ts';

export {
  recordCompletedSprint,
  recordDrillPassOutcome,
  recordMasteryOutcome,
  recordTaskCompletionEvidence,
  type CompletedSprintScope,
} from './mastery/masteryScoring.ts';

export {
  buildCumulativeLessonRange,
  clampLessonIdToUnlocked,
  evaluateCurriculumGates,
  evaluateLessonMasteryGate,
  getRequiredSynthesisLessonBreadth,
  isSynthesisCheckpointLesson,
  MASTERY_GATE_MIN_DRILLS_PER_LESSON,
  MASTERY_GATE_MIN_PREDICT_PER_LESSON,
  MASTERY_GATE_MIN_SKILL_PCT,
  reconcileGatedCompletedLessons,
  SYNTHESIS_CHECKPOINT_LESSON_IDS,
  SYNTHESIS_GATE_MIN_COMBINED_DRILLS,
  SYNTHESIS_GATE_MIN_SPRINT_PCT,
  SYNTHESIS_GATE_MIN_SPRINT_ROUNDS,
  type EvaluateMasteryGateInput,
} from './mastery/masteryGate.ts';

export {
  filterPredictQuestions,
  getAvailableSkillsForScope,
  getAvailableTiersForScope,
  isSkillRelevantToLessons,
  rankPredictQuestions,
  reconcileDrillConfigForLessons,
  reconcilePredictFilterState,
  recordSeenPredictQuestion,
  resolveNextPredictIndex,
  type AvailableSkillOption,
  type AvailableTierOption,
  type PredictFilterOptions,
} from './mastery/predictFilters.ts';

export {
  classifyRustcOutcome,
  evaluatePredictionAnswer,
  reconcilePredictionWithRustc,
  verifyPredictionAgainstRustc,
} from './mastery/predictVerification.ts';

export {
  AI_PREDICT_QUESTIONS_STORAGE_KEY,
  loadStoredAiPredictQuestions,
  MAX_STORED_AI_PREDICT_QUESTIONS,
  persistAiPredictQuestions,
  sanitizeStoredAiPredictQuestions,
} from './mastery/aiPredictStorage.ts';

export {
  computeAdaptiveProblemTarget,
  type AdaptiveProblemFocusTag,
  type AdaptiveProblemTarget,
  type AdaptiveTargetInput,
} from './mastery/adaptiveTarget.ts';

export {
  buildSprintDeck,
  computeSprintSummary,
  finalizeSprintRounds,
  formatCountdown,
} from './mastery/sprintEngine.ts';

export {
  CAMP_FRONTIER_STORAGE_KEY,
  CAMP_SESSION_ROUNDS,
  DEFAULT_CAMP_FRONTIER,
  evaluateExactRecallAnswer,
  formatCampDifficultyBadge,
  getCampRoundDurationSec,
  getCampRoundLabel,
  getDepthTitle,
  isActiveProofKind,
  isCodingCampKind,
  isInteractiveCampKind,
  normalizeExactRecallValue,
  type CampDebriefSummary,
  type CampFrontierProgress,
  type CampFrontierTransition,
  type CampReadinessSummary,
  type CampRoundKind,
  type CampRoundOutcome,
  type CampRoundPlan,
  type CampSessionState,
} from './mastery/camp/campTypes.ts';

export {
  loadCampFrontier,
  persistCampFrontier,
  sanitizeCampFrontier,
} from './mastery/camp/campFrontierSanitizer.ts';

export {
  applyCampSessionToFrontier,
  buildCampDebrief,
} from './mastery/camp/campFrontierStorage.ts';

export {
  computeCampReadiness,
  createInitialCampSession,
  selectPriorityNuance,
} from './mastery/camp/campReadiness.ts';

export {
  advanceCampAfterRound,
  CAMP_CONCEPT_AXES,
  CAMP_EDGE_PRESSURE_ANGLES,
  pickFallbackCampChallenge,
  planNextCampRound,
  synthesizeCombinatorialEdge,
  type CampConceptAxis,
  type CampPressureAngle,
} from './mastery/camp/campRoundPlanner.ts';
