import type { DesignAnswerSpec } from '../utils/math/designConstraintVerifier';
import type { FlowchartAnswerSpec } from '../utils/math/flowchartSimulator';
import type { DiagramAnswerSpec } from '../utils/math/signalFlowEvaluator';

export type MathCourseId =
  | 'probability'
  | 'signals-systems'
  | 'linear-algebra'
  | 'engineering-math'
  | 'ieee754'
  | 'microprocessor'
  | 'german-reading';

export type CourseId = 'rust' | MathCourseId;

export type CourseEpistemology = 'convergent' | 'interpretive';

export type CourseLabMode = 'rustc' | 'math' | 'interpretive' | 'coming-soon';

export interface CrossCourseBridge {
  targetCourseId: CourseId;
  targetCourseTitle: string;
  label: string;
  description: string;
}

export interface CourseCatalogEntry {
  id: CourseId;
  title: string;
  shortTitle: string;
  courseCode: string;
  labMode: CourseLabMode;
  epistemology: CourseEpistemology;
  status: 'active' | 'ready-for-materials';
  accentColor: string;
  tagline: string;
  sourceReference: string;
  /** Numeric lesson IDs from DEFAULT_LESSONS owned by this code-lab course (if rustc-backed). */
  codeLessonIds?: readonly number[];
  /** Optional cross-course bridge callout shown in Roadmap / Lesson headers. */
  crossCourseBridge?: CrossCourseBridge;
  /** Planned module titles for courses awaiting user lecture materials. */
  plannedTopics?: readonly string[];
}

export type MathVisualizerKind =
  | 'bayes-tree'
  | 'discrete-cdf-steps'
  | 'binomial-poisson'
  | 'continuous-curves'
  | 'bivariate-support'
  | 'correlation-sum'
  | 'derived-tower'
  | 'random-vector-mmse'
  | 'lln-clt-bounds'
  | 'markov-powers'
  | 'sns-signal-ops'
  | 'sns-pole-zero'
  | 'sns-adc-sampling'
  | 'sns-laplace-splane'
  | 'sns-laplace-conv'
  | 'sns-fourier-filter'
  | 'sns-ctft-sinc'
  | 'sns-dft-fft'
  | 'la-vector-geometry'
  | 'la-matrix-dynamics'
  | 'la-ls-regularization'
  | 'la-cls-kkt'
  | 'ieee754-bits'
  | 'ieee754-subnormal'
  | 'ieee754-special'
  | 'ieee754-rounding'
  | 'ieee754-fma'
  | 'ieee754-exceptions'
  | 'ieee754-decimal'
  | 'mp-gpio-register'
  | 'mp-adc-timer'
  | 'mp-rtos-fsm'
  | 'mp-soc-wireless'
  | 'em-rref-matrix'
  | 'em-eigen-transform'
  | 'em-vector-field'
  | 'em-jacobian-line'
  | 'em-surface-flux'
  | 'ger-syntax-lab';

export interface MathFormulaItem {
  id: string;
  label: string;
  expression: string;
  condition?: string;
  note?: string;
}

export interface MathDataTable {
  caption: string;
  headers: readonly string[];
  rows: ReadonlyArray<readonly string[]>;
}

export type MathAnswerSpec =
  | {
      kind: 'numeric';
      /** Canonical numeric answer in the problem's stated unit (e.g. 16.67 for %, or 0.8333 for probability). */
      expected: number;
      /** Absolute tolerance in the canonical unit. */
      tolerance: number;
      /** Display form shown in worked solution (e.g. "5/6 ≈ 0.8333" or "16.67%"). */
      canonicalDisplay: string;
      /**
       * When `'percent'`, canonical `expected` is on 0–100 scale (e.g. 16.67),
       * and entering decimal form (e.g. 0.1667) triggers a helpful format hint or acceptance.
       * When `'probability'`, canonical `expected` is on 0–1 scale (e.g. 0.1667),
       * and entering `16.67%` is automatically normalized to 0.1667.
       */
      scale?: 'plain' | 'probability' | 'percent';
      /** Optional known trap values mapped to targeted diagnostic explanations. */
      commonMistakes?: ReadonlyArray<{
        value: number;
        tolerance?: number;
        diagnosis: string;
      }>;
    }
  | {
      kind: 'complex';
      /** Expected real component. */
      expectedRe: number;
      /** Expected imaginary component (coefficient of j or i). */
      expectedIm: number;
      /** Euclidean tolerance |z - z_expected| <= tolerance in the complex plane. */
      tolerance: number;
      /** Display form shown in worked solution (e.g. "8 - 4j" or "4∠-90°"). */
      canonicalDisplay: string;
    }
  | {
      kind: 'choice';
      choices: ReadonlyArray<{ id: string; label: string }>;
      correctChoiceId: string;
      canonicalDisplay?: string;
    }
  | {
      kind: 'keyword';
      acceptedAliases: readonly string[];
      canonicalDisplay: string;
    }
  | DesignAnswerSpec
  | FlowchartAnswerSpec
  | DiagramAnswerSpec;

export interface MathDerivationCheckpoint {
  readonly id: string;
  readonly label: string;
  readonly placeholder?: string;
  readonly expected: number;
  readonly tolerance?: number;
  readonly hint: string;
  readonly unit?: string;
}

export interface MathProblem {
  id: string;
  moduleId: string;
  stepNumber: number;
  title: string;
  category: 'guided' | 'case-study';
  caseStudyTitle?: string;
  prompt: string;
  givenBullets?: readonly string[];
  givenTable?: MathDataTable;
  formulaHint: string;
  inputLabel: string;
  inputPlaceholder: string;
  unitHint?: string;
  answerSpec: MathAnswerSpec;
  readonly checkpoints?: readonly MathDerivationCheckpoint[];
  derivationSteps: readonly string[];
  takeaway: string;
}

export interface MathTrapChoice {
  id: string;
  label: string;
}

export interface MathTrapCheck {
  id: string;
  moduleId: string;
  title: string;
  statement: string;
  choices: readonly MathTrapChoice[];
  correctChoiceId: string;
  explanation: string;
  examRule: string;
}

export interface MathModuleSpec {
  id: string;
  number: number;
  weekLabel: string;
  title: string;
  shortTitle: string;
  summary: string;
  textbookRef: string;
  bilingualTerms: ReadonlyArray<{ en: string; id: string }>;
  visualizerKind: MathVisualizerKind;
  formulas: readonly MathFormulaItem[];
  problems: readonly MathProblem[];
  traps: readonly MathTrapCheck[];
}

export interface MathCourseSpec {
  courseId: CourseId;
  title: string;
  courseCode: string;
  textbook: string;
  examFocusNote: string;
  modules: readonly MathModuleSpec[];
}

export type MathMasteryTier = 'assisted' | 'verified';
export type MathConfidenceRating = 'guessed' | 'shaky' | 'solid';
export type MathCramMilestoneField =
  | 'completedGuidedStageIds'
  | 'clearedRecallStageIds'
  | 'pulsedStageIds';

export interface MathCourseProgress {
  activeModuleId: string;
  completedProblemIds: string[];
  passedTrapIds: string[];
  attemptsByItemId: Record<string, number>;
  /** Tracks whether each passed item was solved with derivation/hints ('assisted') or cold ('verified'). */
  masteryTierByItemId?: Record<string, MathMasteryTier>;
  /** Metacognitive confidence rating recorded right after solving an item. */
  confidenceByItemId?: Record<string, MathConfidenceRating>;
  /** Synced 1-Day Cram milestones (Guided Lessons, Cold Recall Warmups, Stage Pulses). */
  completedGuidedStageIds?: string[];
  clearedRecallStageIds?: string[];
  pulsedStageIds?: string[];
}
