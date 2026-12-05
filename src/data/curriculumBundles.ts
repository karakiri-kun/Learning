/**
 * Co-located Curriculum Bundle Registry (`CURRICULUM_BUNDLES`).
 *
 * Adding a new lesson module registers its lessons, deterministic task verifiers,
 * curated Predict-rustc mastery questions, and curated `rustc`-verified coding drills
 * in ONE place — automatically wiring `DEFAULT_LESSONS`, `BUILT_IN_TASK_VERIFIERS`,
 * `MASTERY_PREDICT_BANK`, `ALL_CURATED_CODING_DRILLS`, `SKILL_FOCUS_META`, and
 * curriculum integrity audits with zero duplicate lists.
 */
import type { LessonSpec, PredictQuestion } from '../types/workbench.ts';
import type { MiniTaskVerifierFn } from '../utils/verifiers/helpers.ts';
import { SCALAR_LESSONS } from './lessons/scalarLessons.ts';
import { COMPOUND_LESSONS } from './lessons/compoundLessons.ts';
import { OPERATOR_LESSONS } from './lessons/operatorLessons.ts';
import { IEEE754_PRELIM_LESSONS } from './lessons/ieee754PrelimLessons.ts';
import { IEEE754_LESSONS } from './lessons/ieee754Lessons.ts';
import { SCALAR_TASK_VERIFIERS } from '../utils/verifiers/scalarVerifiers.ts';
import { COMPOUND_TASK_VERIFIERS } from '../utils/verifiers/compoundVerifiers.ts';
import { OPERATOR_TASK_VERIFIERS } from '../utils/verifiers/operatorVerifiers.ts';
import { IEEE754_TASK_VERIFIERS } from '../utils/verifiers/ieee754Verifiers.ts';
import { SCALAR_PREDICT_QUESTIONS } from './mastery/scalarQuestions.ts';
import { COMPOUND_PREDICT_QUESTIONS } from './mastery/compoundQuestions.ts';
import { OPERATOR_PREDICT_QUESTIONS } from './mastery/operatorQuestions.ts';
import { IEEE754_PREDICT_QUESTIONS } from './mastery/ieee754Questions.ts';
import {
  COMPOUND_EXPANSION_PREDICT,
  SCALAR_EXPANSION_PREDICT,
} from './mastery/expandedPredictScalarCompound.ts';
import {
  IEEE754_EXPANSION_PREDICT,
  OPERATOR_EXPANSION_PREDICT,
} from './mastery/expandedPredictOpsIeee.ts';
import {
  COMPOUND_CURATED_DRILLS,
  SCALAR_CURATED_DRILLS,
  type CampCuratedCodingDrill,
} from './mastery/camp/scalarCompoundCuratedDrills.ts';
import {
  BITWISE_PRELIM_CURATED_DRILLS,
  OPERATOR_CURATED_DRILLS,
} from './mastery/camp/operatorBitwiseCuratedDrills.ts';
import { IEEE754_CURATED_DRILLS } from './mastery/camp/ieee754CuratedDrills.ts';

export interface CurriculumBundle {
  readonly id: string;
  readonly label: string;
  readonly lessons: readonly LessonSpec[];
  readonly verifiers: Readonly<Record<string, MiniTaskVerifierFn>>;
  readonly predictQuestions: readonly PredictQuestion[];
  readonly curatedDrills: readonly CampCuratedCodingDrill[];
}

export const CURRICULUM_BUNDLES: readonly CurriculumBundle[] = [
  {
    id: 'rust-scalars',
    label: 'Rust Core Scalars (bool, numbers, char)',
    lessons: SCALAR_LESSONS,
    verifiers: SCALAR_TASK_VERIFIERS,
    predictQuestions: [...SCALAR_PREDICT_QUESTIONS, ...SCALAR_EXPANSION_PREDICT],
    curatedDrills: SCALAR_CURATED_DRILLS,
  },
  {
    id: 'rust-compounds',
    label: 'Rust Core Compounds (tuples, arrays)',
    lessons: COMPOUND_LESSONS,
    verifiers: COMPOUND_TASK_VERIFIERS,
    predictQuestions: [...COMPOUND_PREDICT_QUESTIONS, ...COMPOUND_EXPANSION_PREDICT],
    curatedDrills: COMPOUND_CURATED_DRILLS,
  },
  {
    id: 'rust-operators',
    label: 'Expressions & Operators (as casts, comparisons, logical ops)',
    lessons: OPERATOR_LESSONS,
    verifiers: OPERATOR_TASK_VERIFIERS,
    predictQuestions: [...OPERATOR_PREDICT_QUESTIONS, ...OPERATOR_EXPANSION_PREDICT],
    curatedDrills: OPERATOR_CURATED_DRILLS,
  },
  {
    id: 'bits-and-ieee754',
    label: 'Bit Representation & IEEE Std 754-2019 Clause 3',
    lessons: [...IEEE754_PRELIM_LESSONS, ...IEEE754_LESSONS],
    verifiers: IEEE754_TASK_VERIFIERS,
    predictQuestions: [...IEEE754_PREDICT_QUESTIONS, ...IEEE754_EXPANSION_PREDICT],
    curatedDrills: [...BITWISE_PRELIM_CURATED_DRILLS, ...IEEE754_CURATED_DRILLS],
  },
];
