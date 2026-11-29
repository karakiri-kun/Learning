export interface SpecRow {
  item: string;
  specDetail: string;
  rangeOrRule: string;
}

export interface SyntaxPiece {
  code: string;
  label: string;
  meaning: string;
}

export interface GlossaryTerm {
  term: string;
  plainEnglish: string;
  example?: string;
}

export interface MiniTask {
  id: string;
  /** Immutable semantic task slug that stays constant even if lessons are renumbered. */
  slug?: string;
  stepNumber: number;
  level: 'Warm-up' | 'Hands-on' | 'Fix the Error';
  title: string;
  goal: string;
  hint: string;
  starterCode: string;
  expectedCue: string;
}

export interface LessonTopicCheck {
  /** Returns true when comment-stripped Rust code exercises this lesson's core constructs. */
  match: (strippedCode: string) => boolean;
  /** Plain-English guidance shown to AI repair loops when a generated drill drifts off-topic. */
  mismatchReason: string;
}

export type CurriculumTrackId = 'rust-core' | 'expressions-bits' | 'ieee-754';

export interface LessonSpec {
  id: number;
  /** Immutable semantic slug (e.g. 'rust-bool', 'ieee-levels') preserved across curriculum renumberings. */
  slug: string;
  /** Monotonic content revision bumped whenever this lesson's concepts or guided tasks materially upgrade. */
  contentRevision: number;
  shortLabel: string;
  title: string;
  track?: CurriculumTrackId;
  sections: string[];
  summary: string;
  everydayAnalogy: string;
  syntaxBreakdownTitle: string;
  syntaxBreakdown: SyntaxPiece[];
  howToCode: string[];
  compilerMentalModel: string;
  glossaryTerms: GlossaryTerm[];
  referenceNotes: string[];
  specTableHeading: string;
  specTable: SpecRow[];
  starterCode: string;
  miniTasks: MiniTask[];
  /** Canonical mastery skill domain credited when tasks in this lesson are verified. */
  primarySkill: Exclude<DrillSkillFocus, 'auto'>;
  /** Additional mastery skills practiced in this lesson (used to derive SKILL_FOCUS_META.lessons dynamically). */
  secondarySkills?: readonly Exclude<DrillSkillFocus, 'auto'>[];
  /** Default AI tutor guidance note for this lesson (automatically populates DEFAULT_CURRICULUM_RULES.lessonNotes). */
  coachNote: string;
  /** Keyword matcher used for cross-lesson Rust Reference retrieval in Ask-a-Quirk chat. */
  crossLessonKeywords: RegExp;
  /** Deterministic code-topic relevance guard used for AI Fix-Bug drills & Predict quizzes. */
  topicCheck: LessonTopicCheck;
}

export interface CurriculumRules {
  version: number;
  allowedSyntax: string[];
  forbiddenConcepts: string[];
  lessonNotes: Record<number, string>;
}

export type RustExecutionBackend = 'local-rustc' | 'rust-playground';

export interface RustRuntimeInfo {
  rustEdition: string;
  executionBackend: RustExecutionBackend;
}

export interface RustExecuteResult {
  success: boolean;
  stdout: string;
  stderr: string;
  durationMs: number;
  error?: string;
  cached?: boolean;
  edition?: string;
  backend?: RustExecutionBackend;
}

export interface RustcDiagnostic {
  severity: 'error' | 'warning';
  code: string | null;
  message: string;
  line: number | null;
  column?: number | null;
  endColumn?: number | null;
  detail?: string | null;
  help?: string | null;
}

export type TutorMode =
  | 'explain-error'
  | 'scratch-challenge'
  | 'fix-bug'
  | 'check-code'
  | 'ask-quirk'
  | 'predict-quiz';

export type DrillDifficulty = 'standard' | 'edge-case' | 'spec-deep-dive';

export type DrillSkillFocus =
  | 'auto'
  | 'mutability-shadowing'
  | 'numeric-overflow-casts'
  | 'unicode-scalars'
  | 'tuple-shape-unit'
  | 'array-types-bounds'
  | 'operators-precedence-logic'
  | 'ieee754-formats-bits'
  | 'compound-nesting';

export interface DrillConfig {
  lessonIds: number[];
  difficulty: DrillDifficulty;
  skillFocus: DrillSkillFocus;
  /** Optional diagnostic misconception or property takeaway for AI to probe via an isomorphic transfer problem. */
  targetMisconception?: string;
}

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

export interface MasteryNavigationRequest {
  seq: number;
  subTab: 'predict' | 'sprint' | 'drills';
  lessonIds?: number[];
  skillFocus?: DrillSkillFocus;
  missedOnly?: boolean;
  /** When true, highlights and pre-configures Combined 1..K Synthesis mode in Sprint or Drills. */
  synthesisUpToLessonId?: number;
}

export interface MasteryGateCriterion {
  id: string;
  label: string;
  detail: string;
  passed: boolean;
  currentText: string;
  targetText: string;
  actionKind?:
    | 'load-task'
    | 'review-missed'
    | 'lesson-predict'
    | 'lesson-drill'
    | 'synthesis-sprint'
    | 'synthesis-drill';
  actionLabel?: string;
  taskId?: string;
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

export interface DrillVerificationHarness {
  /** Exact normalized stdout expected from running the learner's solution in rustc. */
  expectedStdout?: string;
  /** Safe, single-statement Rust `assert!` / `assert_eq!` / `assert_ne!` invariants injected at the end of `fn main()`. */
  rustAssertions?: string[];
  /** When true, the learner solution must not declare any `mut` bindings (e.g., shadowing-only drills). */
  forbidMut?: boolean;
  /** When true, the learner solution must include an explicit `as` cast expression. */
  requireExplicitCast?: boolean;
  /** Server-issued HMAC-SHA256 signature proving this harness was generated by the server and untampered. */
  signature?: string;
}

export interface ActiveDrillContext {
  mode: 'scratch-challenge' | 'fix-bug';
  title: string;
  explanation: string;
  requirements?: string[];
  starterCode?: string;
  lessonIds?: number[];
  difficulty?: DrillDifficulty;
  skillFocus?: DrillSkillFocus;
  verificationHarness?: DrillVerificationHarness;
}

export interface TaskSpecCheck {
  label: string;
  passed: boolean;
  detail?: string;
}

export interface ActiveTaskSpecContext {
  id: string;
  stepNumber: number;
  title: string;
  goal: string;
  expectedCue: string;
  checks?: TaskSpecCheck[];
}

export interface QuirkQAItem {
  id: string;
  threadId?: string;
  lessonId?: number;
  question: string;
  title: string;
  answer: string;
  specCitations: string[];
  hints: string[];
  followUpSuggestions?: string[];
  compilerVerified?: boolean;
  fallback?: boolean;
  createdAt: number;
}

export interface LearnerProgressContext {
  completedTaskCount: number;
  completedLessonCount: number;
  previousDrillCount: number;
  weakSkills?: Array<Exclude<DrillSkillFocus, 'auto'>>;
  strongSkills?: Array<Exclude<DrillSkillFocus, 'auto'>>;
  skillScores?: Record<string, number>;
  predictAccuracyPct?: number | null;
  predictTotalAnswered?: number;
  independentTaskCount?: number;
  hintAssistedTaskCount?: number;
  recentMissedTakeaways?: string[];
  unverifiedCompletedLessons?: number[];
}

export interface TutorResponse {
  mode: TutorMode;
  title: string;
  explanation: string;
  specCitations: string[];
  hints: string[];
  requirements?: string[];
  checks?: TaskSpecCheck[];
  followUpSuggestions?: string[];
  starterCode?: string;
  predictQuestion?: PredictQuestion;
  verdict?: 'pass' | 'needs-work' | 'info';
  specViolationsFound?: string[];
  compilerVerified?: boolean;
  verificationHarness?: DrillVerificationHarness;
  fallback?: boolean;
}

export interface TaskVerificationResult {
  taskId: string;
  status: 'pass' | 'partial' | 'fail';
  message: string;
  checks: TaskSpecCheck[];
}

export interface QuickErrorCard {
  code: string;
  headline: string;
  plainEnglish: string;
  specRef: string;
  quickCheck: string;
}

export type CurriculumUpgradeActionKind =
  | 'redo-step'
  | 'review-concept'
  | 'new-lesson'
  | 'mastery-gate';

export interface CurriculumUpgradeRecommendation {
  id: string;
  kind: CurriculumUpgradeActionKind;
  lessonId: number;
  lessonSlug: string;
  taskId?: string;
  title: string;
  reason: string;
  actionLabel: string;
}

export interface CurriculumUpgradeReport {
  fromVersion: number;
  toVersion: number;
  detectedAt: string;
  headline: string;
  summary: string;
  migratedLessonIds: number[];
  /** Lessons whose previous-version completion was retracted until verified under the v4 Mastery Gate Standard. */
  retractedLessonIds?: number[];
  /** Previous active lesson ID before v4 lockout clamped the learner back to their active gate. */
  retractedFromLessonId?: number;
  recommendations: CurriculumUpgradeRecommendation[];
  manualPreview?: boolean;
}

export type UpgradeItemStatus = 'pending' | 'in-progress' | 'verified';

export interface ResolvedCurriculumUpgradeRecommendation extends CurriculumUpgradeRecommendation {
  status: UpgradeItemStatus;
  verified: boolean;
  progressLabel: string;
}

export interface ReconciledUpgradeReport extends Omit<CurriculumUpgradeReport, 'recommendations'> {
  recommendations: ResolvedCurriculumUpgradeRecommendation[];
  totalCount: number;
  verifiedCount: number;
  remainingCount: number;
  allSatisfied: boolean;
}
