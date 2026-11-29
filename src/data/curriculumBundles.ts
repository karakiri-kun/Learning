/**
 * Co-located Curriculum Bundle Registry (`CURRICULUM_BUNDLES`).
 *
 * Adding a new lesson module now registers its lessons, deterministic task verifiers,
 * and curated Predict-rustc mastery questions in ONE place — automatically wiring
 * `DEFAULT_LESSONS`, `BUILT_IN_TASK_VERIFIERS`, `MASTERY_PREDICT_BANK`,
 * `SKILL_FOCUS_META`, and curriculum integrity audits with zero duplicate lists.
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
  ALL_CURATED_CODING_DRILLS,
  type CampCuratedCodingDrill,
} from './mastery/camp/campCuratedCodingDrills.ts';

function drillsForLessons(lessons: readonly LessonSpec[]): readonly CampCuratedCodingDrill[] {
  const ids = new Set(lessons.map((l) => l.id));
  return ALL_CURATED_CODING_DRILLS.filter((d) => {
    const maxId = Math.max(...d.lessons);
    return ids.has(maxId);
  });
}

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
    predictQuestions: SCALAR_PREDICT_QUESTIONS,
    curatedDrills: drillsForLessons(SCALAR_LESSONS),
  },
  {
    id: 'rust-compounds',
    label: 'Rust Core Compounds (tuples, arrays)',
    lessons: COMPOUND_LESSONS,
    verifiers: COMPOUND_TASK_VERIFIERS,
    predictQuestions: COMPOUND_PREDICT_QUESTIONS,
    curatedDrills: drillsForLessons(COMPOUND_LESSONS),
  },
  {
    id: 'rust-operators',
    label: 'Expressions & Operators (as casts, comparisons, logical ops)',
    lessons: OPERATOR_LESSONS,
    verifiers: OPERATOR_TASK_VERIFIERS,
    predictQuestions: OPERATOR_PREDICT_QUESTIONS,
    curatedDrills: drillsForLessons(OPERATOR_LESSONS),
  },
  {
    id: 'bits-and-ieee754',
    label: 'Bit Representation & IEEE Std 754-2019 Clause 3',
    lessons: [...IEEE754_PRELIM_LESSONS, ...IEEE754_LESSONS],
    verifiers: IEEE754_TASK_VERIFIERS,
    predictQuestions: IEEE754_PREDICT_QUESTIONS,
    curatedDrills: drillsForLessons([...IEEE754_PRELIM_LESSONS, ...IEEE754_LESSONS]),
  },
];

