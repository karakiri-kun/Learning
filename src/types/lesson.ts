import type { DrillSkillFocus } from './tutor.ts';
import type { TaskSpecCheck } from './rust.ts';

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

export interface MiniTaskUpgradeNote {
  id?: string;
  introducedInVersion?: number;
  title?: string;
  reason: string;
  actionLabel?: string;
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
  /**
   * Optional task-level content revision. When > 1 (or bumped alongside `lesson.contentRevision`),
   * `curriculumManifest` automatically registers this task in `UPGRADED_TASK_REVISIONS`,
   * `UPGRADED_TASK_LESSON_MAP`, and `CURRICULUM_UPGRADE_CATALOG` without editing migration files.
   */
  contentRevision?: number;
  /** Optional returning-learner explanation shown when `contentRevision` increases. */
  upgradeNote?: MiniTaskUpgradeNote;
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

export interface ActiveTaskSpecContext {
  id: string;
  stepNumber: number;
  title: string;
  goal: string;
  expectedCue: string;
  checks?: TaskSpecCheck[];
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
  microSkillId?: string;
  microSkillCode?: string;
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
