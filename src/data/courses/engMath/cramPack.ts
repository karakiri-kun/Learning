import type { MathCramPack } from '../../../types/mathCramPack.ts';
import { balanceStaticBlitzItems } from '../../../utils/choiceBalance.ts';
import {
  ENG_MATH_CRAM_STAGES,
  ENG_MATH_DECISION_TREE,
  ENG_MATH_DECISION_TREE_ROOT_ID,
} from './cramData.ts';
import {
  ENG_MATH_BLITZ_ITEMS,
  ENG_MATH_GUIDED_STAGE_LESSONS,
} from './cramLessonsData.ts';
import { ENG_MATH_MODULES } from './index.ts';

export const ENG_MATH_CRAM_PACK: MathCramPack = {
  courseId: 'engineering-math',
  shortLabel: 'MA2072',
  courseCodeLabel: 'Engineering Mathematics IA (MA2072)',
  accentColor: '#F43F5E',
  storagePrefix: 'rbw_em',
  planTitle: 'Engineering Mathematics IA in One Day',
  courseRangeLabel: 'Engineering Math IA (M1–M12)',
  subtitle: '5 focused stages from RREF, determinants & eigen-diagonalization to vector calculus & mock exam.',
  fastTrackBannerCopy:
    'Switch to High-Yield Fast Track (core anchors only) so you still reach Jacobians, Green/Gauss/Stokes, and the Mock Exam on time.',
  mockSetupCopy: {
    recognitionScope: 'MA2072 theorem selection, matrix invariants, and vector calculus recognition under exam pressure.',
    quickBlitzStages: 'Stratified across all 4 stages (Systems & Rank, RHKD & Eigen, Fields & Jacobians, Integral Theorems).',
    fullSimTitle: 'Full M1–M12 MA2072 Simulation',
  },
  finderTitle: 'MA2072 Theorem Finder & 60s Blitz',
  finderDescription:
    'Walk the 2-step diagnostic tree to pick the right algebraic or vector-calculus theorem, or drill speed with the 60s Blitz.',
  blitzTitle: '60s MA2072 Method & Theorem Blitz',
  blitzDescription:
    'Read a disguised 1-sentence MA2072 exam prompt (no chapter labels) and pick the right tool before the clock runs out.',
  stageShortNames: {
    1: 'Systems & Rank',
    2: 'RHKD & Eigen',
    3: 'Fields & |J|',
    4: 'Green/Gauss/Stokes',
    5: 'Mock Exam',
  },
  modules: ENG_MATH_MODULES,
  stages: ENG_MATH_CRAM_STAGES,
  guidedLessons: ENG_MATH_GUIDED_STAGE_LESSONS,
  decisionTreeRootId: ENG_MATH_DECISION_TREE_ROOT_ID,
  decisionTree: ENG_MATH_DECISION_TREE,
  blitzItems: balanceStaticBlitzItems(ENG_MATH_BLITZ_ITEMS, 'engineering-math'),
  breakTakeaways: {
    2: {
      headline: 'Stages 1 & 2 Complete — Part 1 (UTS) Consolidation Break',
      takeaway:
        'You just locked in OBE consistency, det(kA)=kⁿdet(A), Cᵀ/det(A), Rank-Nullity, weighted RHKD, and Aⁿ = PDⁿP⁻¹. Step away for 15 minutes before Part 2 (Vector Calculus).',
      nextLabel: 'Continue to Stage 3',
    },
    4: {
      headline: 'Stages 3 & 4 Complete — Pre-Exam Reset',
      takeaway:
        'Directional derivatives, div/curl potentials, Jacobian |J|, FTLI, Green, surface flux, Gauss, and Stokes cap replacement are all loaded. Rest briefly before the Timed Mock Exam.',
      nextLabel: 'Continue to Stage 5: Mock Exam',
    },
  },
  feynmanPrompts: {
    1: {
      question: 'In 1 short sentence, why must Col(A) basis vectors come from original A instead of RREF(A)?',
      keywords: ['row', 'preserve', 'null', 'column', 'original', 'change'],
      modelAnswer:
        'Row operations preserve Row(A) and Null(A) but alter the column space itself, so RREF only identifies which original columns of A are pivots.',
    },
    2: {
      question: 'In 1 short sentence, how do eigenvalues and eigenvectors of A + sI compare to those of A?',
      keywords: ['shift', 'add', 'same', 'eigenvector', 'unchanged', 's'],
      modelAnswer:
        'A + sI keeps the exact same eigenvectors as A while shifting every eigenvalue λ to λ + s.',
    },
    3: {
      question: 'In 1 short sentence, why do we invert and take |∂(x,y)/∂(u,v)| when changing integral variables?',
      keywords: ['reciprocal', 'area', 'scale', 'inverse', 'dx dy', 'positive'],
      modelAnswer:
        'dx dy scales by |∂(x,y)/∂(u,v)| = |1 / det(∂(u,v)/∂(x,y))|, taking the positive reciprocal when differentiating u(x,y), v(x,y).',
    },
    4: {
      question: 'In 1 short sentence, when can you swap a curved paraboloid for a flat disk cap in Stokes’ Theorem?',
      keywords: ['boundary', 'rim', 'same', 'orientation', 'curl', 'share'],
      modelAnswer:
        'Whenever both oriented surfaces share the exact same boundary curve ∂S with consistent right-hand-rule orientation, their curl fluxes are equal.',
    },
  },
};
