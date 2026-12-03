import type { DrillDifficulty, DrillSkillFocus } from './tutor.ts';

export type PredictOutcomeCategory = 'compiles' | 'compile-error' | 'runtime-panic';

export interface PredictChoice {
  id: string;
  label: string;
  category: PredictOutcomeCategory;
}

export interface PredictQuestion {
  id: string;
  title: string;
  lessons: number[];
  skillFocus: Exclude<DrillSkillFocus, 'auto'>;
  difficulty: DrillDifficulty;
  specRefs: string[];
  code: string;
  prompt: string;
  choices: PredictChoice[];
  correctChoiceId: string;
  expectedOutcome: PredictOutcomeCategory;
  explanation: string;
  propertyTakeaway: string;
  microSkillId?: string;
  compilerVerified?: boolean;
  source?: 'curated' | 'ai';
}

export interface SprintRoundResult {
  questionId: string;
  title: string;
  skillFocus: Exclude<DrillSkillFocus, 'auto'>;
  difficulty?: DrillDifficulty;
  specRefs: string[];
  selectedChoiceId: string | null;
  correctChoiceId: string;
  correct: boolean;
  timedOut: boolean;
  elapsedSec: number;
  propertyTakeaway: string;
}

export interface SprintSummary {
  correctCount: number;
  totalCount: number;
  accuracyPct: number;
  totalElapsedSec: number;
  avgSecondsPerRound: number;
  gradeLabel: 'Spec Fluent' | 'Solid Foundation' | 'Needs Review';
  missedQuestionIds: string[];
  missedProperties: Array<{
    questionId: string;
    title: string;
    skillFocus: Exclude<DrillSkillFocus, 'auto'>;
    specRefs: string[];
    propertyTakeaway: string;
    timedOut?: boolean;
  }>;
}

export type MasteryEvidenceModality =
  | 'predict'
  | 'sprint'
  | 'fix-bug'
  | 'scratch-challenge'
  | 'task-independent'
  | 'task-assisted';

export interface SkillOutcomeSample {
  /** 1 = correct/pass, 0 = miss/fail */
  ok: 0 | 1;
  /** Difficulty & modality evidence weight (0.25..2.4). */
  w: number;
  /** Optional item identifier ('q-id', 'drill:...', 'task:l1-t1') for breadth & anti-farming guards. */
  itemId?: string;
  /** Optional modality tag for diagnostics. */
  modality?: MasteryEvidenceModality;
}

export interface SkillMasteryEntry {
  answered: number;
  correct: number;
  /** Rolling window of up to 10 most recent binary outcomes (v1 backwards-compatible mirror). */
  recentOutcomes?: number[];
  /** Rolling window of up to 10 weighted evidence samples (difficulty, modality, item uniqueness). */
  recentSamples?: SkillOutcomeSample[];
  /** Distinct passed item IDs (Predict questions, drills, independent tasks) for this skill. */
  distinctPassedIds?: string[];
  /** Epoch ms of the most recent practice on this skill (used for stability-scaled forgetting decay). */
  lastPracticedAt?: number;
  /** Count of distinct AI drills passed for this skill. */
  drillsPassed?: number;
  /** Count of distinct guided lesson tasks passed independently (0 hints) for this skill. */
  independentTasksPassed?: number;
  /** Count of distinct guided lesson tasks passed with hints for this skill. */
  assistedTasksPassed?: number;
}

export interface MissedQuestionProgress {
  consecutiveCorrect: number;
  nextReviewAt: number;
  lastMissedAt: number;
}

export type TaskIndependenceLevel = 'independent' | 'hint-assisted' | 'manual';

export interface TaskMasteryEvidence {
  independence: TaskIndependenceLevel;
  attempts: number;
  hintsUsed: number;
  completedAt: number;
  /** Curriculum lesson contentRevision at which this task was verified by rustc. */
  verifiedRevision?: number;
}

export interface DrillPassRecord {
  id: string;
  mode: 'scratch-challenge' | 'fix-bug';
  lessonIds: number[];
  skillFocus: Exclude<DrillSkillFocus, 'auto'>;
  microSkillId?: string;
  difficulty?: DrillDifficulty;
  passedAt: number;
  compilerVerified: boolean;
}

export interface CumulativeSprintRecord {
  id: string;
  /** Lessons actually covered by questions in this Sprint or Training Camp session. */
  lessonIds: number[];
  accuracyPct: number;
  correctCount: number;
  totalCount: number;
  source: 'sprint' | 'camp';
  passedAt: number;
}

export interface MasteryStats {
  totalAnswered: number;
  totalCorrect: number;
  missedQuestionIds: string[];
  bySkill: Record<string, SkillMasteryEntry>;
  /** 42-key atomic sub-lesson Knowledge Component mastery map ('kc-l1-1'..'kc-l14-3'). */
  byMicroSkill?: Record<string, SkillMasteryEntry>;
  bestSprintPct: number | null;
  sprintsCompleted: number;
  /** Spaced-clearance state per missed Predict question (requires 2 separate correct recalls). */
  missedProgress?: Record<string, MissedQuestionProgress>;
  /** Persisted IDs of recently seen/answered Predict questions across page refreshes. */
  seenQuestionIds?: string[];
  /** Persisted IDs of Predict questions answered correctly (used to verify lesson mastery honestly). */
  passedQuestionIds?: string[];
  /** Distinct AI drills verified as passing (`mode:title`). */
  solvedDrillIds?: string[];
  /** Structured per-drill pass records capturing lesson scope & rustc verification for Mastery Gates. */
  drillPassHistory?: DrillPassRecord[];
  /** Structured multi-lesson Sprint / Training Camp exam records for Cumulative Synthesis Gates. */
  cumulativeSprintHistory?: CumulativeSprintRecord[];
  /** Per-guided-task completion evidence distinguishing independent recall from hints/manual toggles. */
  taskMastery?: Record<string, TaskMasteryEvidence>;
}

export type MasterySubTab = 'camp' | 'predict' | 'sprint' | 'drills';

export interface MasteryNavigationRequest {
  seq: number;
  subTab: 'predict' | 'sprint' | 'drills';
  lessonIds?: number[];
  skillFocus?: DrillSkillFocus;
  microSkillId?: string;
  missedOnly?: boolean;
  /** When true, highlights and pre-configures Combined 1..K Synthesis mode in Sprint or Drills. */
  synthesisUpToLessonId?: number;
}

export type MasteryGateActionKind =
  | 'load-task'
  | 'review-missed'
  | 'lesson-predict'
  | 'lesson-drill'
  | 'synthesis-sprint'
  | 'synthesis-drill';

export interface MasteryGateCriterion {
  id: string;
  label: string;
  detail: string;
  passed: boolean;
  currentText: string;
  targetText: string;
  actionKind?: MasteryGateActionKind;
  actionLabel?: string;
  taskId?: string;
  microSkillId?: string;
}

export interface LessonMasteryGateStatus {
  lessonId: number;
  isUnlocked: boolean;
  /** Stage A: all 3 guided mini-tasks verified by rustc at current revision (no manual bypass). */
  guidedTasksPassed: boolean;
  verifiedTaskCount: number;
  totalTaskCount: number;
  /** Stage B: Lesson K deep mastery (recall, primary skill >= 80%, coding drill, 0 missed). */
  lessonMasteryPassed: boolean;
  /** Stage C: Combined 1..K synthesis (required on cognitive-boundary checkpoint lessons [3, 5, 8, 10, 12, 14]). */
  requiresSynthesis: boolean;
  synthesisPassed: boolean;
  /** True when Stage A + Stage B + (Stage C if checkpoint) are all satisfied and primary skill is non-stale. */
  gatePassed: boolean;
  /** True when all structural proof (Stage A + non-decayed Stage B >= 80% + Stage C) is earned, preserving unlock persistence across forgetting decay. */
  structuralGatePassed?: boolean;
  primarySkill: Exclude<DrillSkillFocus, 'auto'>;
  primarySkillPct: number;
  structuralSkillPct?: number;
  primarySkillStale: boolean;
  passedPredictCount: number;
  requiredPredictCount: number;
  unresolvedLessonMissCount: number;
  lessonDrillCount: number;
  requiredLessonDrillCount: number;
  /** Sub-lesson atomic micro-skills ('kc-l{k}-1..3') verified via Stage A + Stage B proof. */
  verifiedMicroSkillIds?: string[];
  /** Sub-lesson atomic micro-skills verified independently in Stage B (Predict or rustc coding drill). */
  stageBVerifiedMicroSkillIds?: string[];
  requiredMicroSkillBreadth?: number;
  unverifiedMicroSkillIds?: string[];
  nextTargetMicroSkillId?: string;
  nextTargetMicroSkillCode?: string;
  /** Stage C (1..K) cumulative synthesis metrics */
  synthesisBestSprintPct: number | null;
  synthesisSprintPassed: boolean;
  synthesisCombinedDrillCount: number;
  synthesisUnresolvedMissCount: number;
  /** Actionable itemized criteria split by stage for transparent UI rendering. */
  guidedCriteria: MasteryGateCriterion[];
  lessonMasteryCriteria: MasteryGateCriterion[];
  synthesisCriteria: MasteryGateCriterion[];
  /** Concise single-line reason shown on locked downstream lessons. */
  unlockRequirementSummary: string;
}

export interface CurriculumGateSnapshot {
  /** Highest lesson ID currently unlocked (always >= 1). */
  maxUnlockedLessonId: number;
  /** Ordered list of unlocked lesson IDs (contiguous 1..maxUnlockedLessonId). */
  unlockedLessonIds: number[];
  /** Ordered list of locked lesson IDs ((maxUnlockedLessonId + 1)..14). */
  lockedLessonIds: number[];
  /** Contiguous verified completed lessons under the Mastery Gate Standard. */
  verifiedCompletedLessons: number[];
  /** Structurally verified lessons whose primary skill currently has an overdue retention review. */
  staleReviewLessonIds?: number[];
  /** Per-lesson detailed gate evaluation keyed by lessonId. */
  byLessonId: Record<number, LessonMasteryGateStatus>;
}
