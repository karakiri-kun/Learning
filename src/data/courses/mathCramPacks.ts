import { hasMathCramPack } from '../courseCatalog.ts';
import type { MathCramCourseId, MathCramPack } from '../../types/mathCramPack.ts';
import { balanceStaticBlitzItems } from '../../utils/choiceBalance.ts';
import type { MathCourseId } from './mathCourses.ts';
import {
  PROBABILITY_CRAM_STAGES,
  PROBABILITY_DECISION_TREE,
  PROBABILITY_DECISION_TREE_ROOT_ID,
} from './probability/cramData.ts';
import {
  DISTRIBUTION_BLITZ_ITEMS,
  GUIDED_STAGE_LESSONS,
} from './probability/cramLessonsData.ts';
import { PROBABILITY_MODULES } from './probability/index.ts';
import {
  SIGNALS_CRAM_STAGES,
  SIGNALS_DECISION_TREE,
  SIGNALS_DECISION_TREE_ROOT_ID,
} from './signals/cramData.ts';
import {
  SIGNALS_BLITZ_ITEMS,
  SIGNALS_GUIDED_STAGE_LESSONS,
} from './signals/cramLessonsData.ts';
import { SIGNALS_MODULES } from './signals/index.ts';
import {
  LINALG_CRAM_STAGES,
  LINALG_DECISION_TREE,
  LINALG_DECISION_TREE_ROOT_ID,
} from './linalg/cramData.ts';
import {
  LINALG_BLITZ_ITEMS,
  LINALG_GUIDED_STAGE_LESSONS,
} from './linalg/cramLessonsData.ts';
import { LINALG_MODULES } from './linalg/index.ts';
import {
  IEEE754_CRAM_STAGES,
  IEEE754_DECISION_TREE,
  IEEE754_DECISION_TREE_ROOT_ID,
} from './ieee754/cramData.ts';
import {
  IEEE754_BLITZ_ITEMS,
  IEEE754_GUIDED_STAGE_LESSONS,
} from './ieee754/cramLessonsData.ts';
import { IEEE754_MODULES } from './ieee754/index.ts';
import {
  MICROPROCESSOR_CRAM_STAGES,
  MICROPROCESSOR_DECISION_TREE,
  MICROPROCESSOR_DECISION_TREE_ROOT_ID,
} from './microprocessor/cramData.ts';
import {
  MICROPROCESSOR_BLITZ_ITEMS,
  MICROPROCESSOR_GUIDED_STAGE_LESSONS,
} from './microprocessor/cramLessonsData.ts';
import { MICROPROCESSOR_MODULES } from './microprocessor/index.ts';
import { ENG_MATH_CRAM_PACK } from './engMath/cramPack.ts';

export const PROBABILITY_CRAM_PACK: MathCramPack = {
  courseId: 'probability',
  shortLabel: 'Prob',
  courseCodeLabel: 'Probability & Stochastics (ENCE605020)',
  accentColor: '#10B981',
  storagePrefix: 'rbw_prob',
  planTitle: 'Probability & Stochastics in One Day',
  courseRangeLabel: 'Probability & Stochastics (M1–M10)',
  subtitle: '5 focused stages from core intuition to a timed mock exam.',
  fastTrackBannerCopy:
    'Switch to High-Yield Fast Track (core anchors only) so you still reach CLT, Markov & the Mock Exam on time.',
  mockSetupCopy: {
    recognitionScope: 'distribution and theorem recognition under real exam pressure.',
    quickBlitzStages: 'Stratified across all 4 stages (Foundations, Distributions, Joint & LMMSE, CLT & Markov).',
    fullSimTitle: 'Full M1–M10 Simulation',
  },
  finderTitle: 'Formula Finder & 60s Blitz',
  finderDescription:
    'Walk the 2-step recognition tree to pick the right distribution, or drill speed with the 60s Blitz.',
  blitzTitle: '60s Distribution Blitz',
  blitzDescription:
    'Read a disguised 1-sentence exam prompt (no chapter labels) and pick the right distribution or theorem before the clock runs out.',
  stageShortNames: {
    1: 'Foundations',
    2: 'Distributions',
    3: 'Joint & LMMSE',
    4: 'CLT & Markov',
    5: 'Mock Exam',
  },
  modules: PROBABILITY_MODULES,
  stages: PROBABILITY_CRAM_STAGES,
  guidedLessons: GUIDED_STAGE_LESSONS,
  decisionTreeRootId: PROBABILITY_DECISION_TREE_ROOT_ID,
  decisionTree: PROBABILITY_DECISION_TREE,
  blitzItems: balanceStaticBlitzItems(DISTRIBUTION_BLITZ_ITEMS, 'probability'),
  breakTakeaways: {
    2: {
      headline: 'Stages 1 & 2 Complete — Brain Consolidation Break',
      takeaway:
        'You just locked in Bayes, Discrete RVs, Exponential/Erlang, and Gaussian Q-functions. Stepping away from the screen for 15 minutes lets those patterns consolidate before Joint PDFs.',
      nextLabel: 'Continue to Stage 3',
    },
    4: {
      headline: 'Stages 3 & 4 Complete — Pre-Exam Reset',
      takeaway:
        'Joint distributions, Tower/EVE, LMMSE, CLT, and Markov Chains are all loaded. Rest your eyes, hydrate, and come back sharp for the Timed Mock Exam.',
      nextLabel: 'Continue to Stage 5: Mock Exam',
    },
  },
  feynmanPrompts: {
    1: {
      question: 'In 1 short sentence, how do you spot Bayes’ Theorem vs. Law of Total Probability?',
      keywords: ['given', 'reverse', 'posterior', 'prior', 'partition', 'conditional', 'update'],
      modelAnswer:
        'Total Probability builds forward P(B) by summing across a partition; Bayes flips the conditioning direction to find P(A | B) after observing evidence.',
    },
    2: {
      question: 'In 1 short sentence, how do you tell Exponential vs. Poisson apart on an exam?',
      keywords: ['time', 'wait', 'count', 'event', 'continuous', 'discrete', 'between', 'interval'],
      modelAnswer:
        'Poisson counts discrete events in a fixed interval; Exponential measures the continuous waiting time until the next event.',
    },
    3: {
      question: 'In 1 short sentence, how do you check if jointly continuous X and Y are independent?',
      keywords: ['factor', 'product', 'marginal', 'domain', 'rectangle', 'multiply', 'separate'],
      modelAnswer:
        'Their joint PDF must factor as f_X(x)·f_Y(y) AND the support/domain must be a rectangle (bounds of y cannot depend on x).',
    },
    4: {
      question: 'In 1 short sentence, what does CLT let you approximate and what is the #1 mistake?',
      keywords: ['sum', 'average', 'normal', 'gaussian', 'sqrt', 'variance', 'standard', 'n'],
      modelAnswer:
        'CLT approximates a sum or sample mean of i.i.d. RVs as Gaussian — the #1 trap is dividing by n instead of √n for standard deviation.',
    },
  },
};

export const SIGNALS_CRAM_PACK: MathCramPack = {
  courseId: 'signals-systems',
  shortLabel: 'Signals',
  courseCodeLabel: 'Signals & Systems (EE-SNS)',
  accentColor: '#06B6D4',
  storagePrefix: 'rbw_sns',
  planTitle: 'Signals & Systems in One Day',
  courseRangeLabel: 'Signals & Systems (M1–M11)',
  subtitle: '5 focused stages from time-domain ops & poles to transforms and a timed mock exam.',
  fastTrackBannerCopy:
    'Switch to High-Yield Fast Track (core anchors only) so you still reach ADC & Laplace, Fourier & FFT, and the Mock Exam on time.',
  mockSetupCopy: {
    recognitionScope: 'transform, LTI, and system recognition under real exam pressure.',
    quickBlitzStages: 'Stratified across all 4 stages (Ops & LTI, Poles & Z, ADC & Laplace, Fourier & FFT).',
    fullSimTitle: 'Full M1–M11 Simulation',
  },
  finderTitle: 'Transform Finder & 60s Blitz',
  finderDescription:
    'Walk the 2-step diagnostic tree to pick the right transform or system tool, or drill speed with the 60s Blitz.',
  blitzTitle: '60s Transform Blitz',
  blitzDescription:
    'Read a disguised 1-sentence EE-SNS exam prompt (no chapter labels) and pick the right transform or analysis tool before the clock runs out.',
  stageShortNames: {
    1: 'Ops & LTI',
    2: 'Poles & Z',
    3: 'ADC & Laplace',
    4: 'Fourier & FFT',
    5: 'Mock Exam',
  },
  modules: SIGNALS_MODULES,
  stages: SIGNALS_CRAM_STAGES,
  guidedLessons: SIGNALS_GUIDED_STAGE_LESSONS,
  decisionTreeRootId: SIGNALS_DECISION_TREE_ROOT_ID,
  decisionTree: SIGNALS_DECISION_TREE,
  blitzItems: balanceStaticBlitzItems(SIGNALS_BLITZ_ITEMS, 'signals-systems'),
  breakTakeaways: {
    2: {
      headline: 'Stages 1 & 2 Complete — Brain Consolidation Break',
      takeaway:
        'You just locked in signal transformations, BIBO stability, delay operator R, poles, and Z-transform ROCs. Stepping away for 15 minutes lets discrete-time intuition consolidate before Laplace & Convolution.',
      nextLabel: 'Continue to Stage 3',
    },
    4: {
      headline: 'Stages 3 & 4 Complete — Pre-Exam Reset',
      takeaway:
        'Nyquist sampling, Laplace s-plane, Convolution, Fourier Series, CTFT, and zero-padded FFT are all loaded. Rest your eyes, hydrate, and come back sharp for the Timed Mock Exam.',
      nextLabel: 'Continue to Stage 5: Mock Exam',
    },
  },
  feynmanPrompts: {
    1: {
      question: 'In 1 short sentence, what order do you apply shift and scale in x(at − b)?',
      keywords: ['shift', 'before', 'first', 'scale', 'factor', 'b/a'],
      modelAnswer:
        'Always shift by +b FIRST and then scale horizontally by a (equivalently factor as a(t − b/a)).',
    },
    2: {
      question: 'In 1 short sentence, what does an annular ROC r₁ < |z| < r₂ tell you about x[n]?',
      keywords: ['two-sided', 'left', 'right', 'causal', 'anti-causal', 'unit circle', 'stable'],
      modelAnswer:
        'An annular ROC means x[n] is two-sided (inner pole right-sided, outer pole left-sided) and BIBO stable if the unit circle |z| = 1 lies inside the ring.',
    },
    3: {
      question: 'In 1 short sentence, when is the Laplace Final Value Theorem allowed?',
      keywords: ['left', 'lhp', 're', 'negative', 'poles', 'stable', 'sX(s)', 'oscillat'],
      modelAnswer:
        'Only when every pole of sX(s) lies strictly in the open Left Half-Plane (Re(s) < 0) — never on the jω-axis or RHP.',
    },
    4: {
      question: 'In 1 short sentence, why must you zero-pad to N ≥ L + M − 1 for FFT convolution?',
      keywords: ['circular', 'linear', 'wrap', 'alias', 'overlap', 'length'],
      modelAnswer:
        'Multiplying N-point DFTs performs circular convolution; padding to N ≥ L + M − 1 prevents wrap-around aliasing so it equals linear convolution.',
    },
  },
};

export const LINEAR_ALGEBRA_CRAM_PACK: MathCramPack = {
  courseId: 'linear-algebra',
  shortLabel: 'LinAlg',
  courseCodeLabel: 'Linear Algebra (EE-ALIN · VMLS)',
  accentColor: '#A78BFA',
  storagePrefix: 'rbw_la',
  planTitle: 'Linear Algebra (VMLS) in One Day',
  courseRangeLabel: 'Linear Algebra VMLS (M1–M10)',
  subtitle: '5 focused stages from vectors & incidence to Least Squares, Regularization & KKT.',
  fastTrackBannerCopy:
    'Switch to High-Yield Fast Track (core anchors only) so you still reach Least Squares, Regularization, KKT/Least Norm, and the Mock Exam on time.',
  mockSetupCopy: {
    recognitionScope: 'VMLS method, matrix-structure, and KKT/LS recognition under real exam pressure.',
    quickBlitzStages:
      'Stratified across all 4 stages (Vectors & Norms, Matrices & LDS, Least Squares & Fitting, Regularization & KKT).',
    fullSimTitle: 'Full M1–M10 Simulation',
  },
  finderTitle: 'VMLS Method Finder & 60s Blitz',
  finderDescription:
    'Walk the 2-step diagnostic tree to pick the right VMLS tool (Normal Eqs, QR, Tikhonov, Least Norm, KKT), or drill speed with the 60s Blitz.',
  blitzTitle: '60s VMLS Method Blitz',
  blitzDescription:
    'Read a disguised 1-sentence Aljabar Linear Lanjut exam prompt (no chapter labels) and pick the right VMLS tool before the clock runs out.',
  stageShortNames: {
    1: 'Vectors & Norms',
    2: 'Matrices & LDS',
    3: 'LS & Fitting',
    4: 'Reg & KKT',
    5: 'Mock Exam',
  },
  modules: LINALG_MODULES,
  stages: LINALG_CRAM_STAGES,
  guidedLessons: LINALG_GUIDED_STAGE_LESSONS,
  decisionTreeRootId: LINALG_DECISION_TREE_ROOT_ID,
  decisionTree: LINALG_DECISION_TREE,
  blitzItems: balanceStaticBlitzItems(LINALG_BLITZ_ITEMS, 'linear-algebra'),
  breakTakeaways: {
    2: {
      headline: 'Stages 1 & 2 Complete — Brain Consolidation Break',
      takeaway:
        'You just locked in inner products, affine/Taylor maps, RMS/correlation, graph incidence & Dirichlet energy, Jacobians, and Leslie/SIRD dynamics. Step away for 15 minutes before Least Squares & KKT.',
      nextLabel: 'Continue to Stage 3',
    },
    4: {
      headline: 'Stages 3 & 4 Complete — Pre-Exam Reset',
      takeaway:
        'Normal equations, QR (2mn²), straight-line/ROC metrics, √λ multi-objective stacking, Tikhonov, Least Norm, and KKT systems are all loaded. Rest your eyes, hydrate, and come back sharp for the Timed Mock Exam.',
      nextLabel: 'Continue to Stage 5: Mock Exam',
    },
  },
  feynmanPrompts: {
    1: {
      question: 'In 1 short sentence, why can two orthogonal vectors (aᵀb = 0) still have non-zero correlation ρ?',
      keywords: ['mean', 'de-mean', 'average', 'subtract', 'center', 'avg'],
      modelAnswer:
        'Correlation ρ is the cosine angle between the DE-MEANED vectors (after subtracting avg(a) and avg(b)), not the raw vectors.',
    },
    2: {
      question: 'In 1 short sentence, what is the difference between Ax and Aᵀv for a graph incidence matrix A?',
      keywords: ['node', 'edge', 'flow', 'potential', 'difference', 'outflow', 'conservation'],
      modelAnswer:
        'Ax computes net outflow at each node (flow conservation Ax = 0), while Aᵀv computes potential differences across each edge.',
    },
    3: {
      question: 'In 1 short sentence, how do you verify in 5 seconds that x̂ is the true Least Squares minimizer of ‖Ax − b‖²?',
      keywords: ['orthogonal', 'perpendicular', 'residual', 'zero', 'range', 'column', 'a^t', 'transpose'],
      modelAnswer:
        'Check that the residual r̂ = Ax̂ − b is orthogonal to every column of A, i.e., Aᵀ(Ax̂ − b) = 0.',
    },
    4: {
      question: 'In 1 short sentence, how do tall Least Squares and wide Least Norm pseudo-inverses differ?',
      keywords: ['left', 'right', 'tall', 'wide', 'a^ta', 'cc^t', 'row', 'column'],
      modelAnswer:
        'Tall Least Squares uses the left pseudo-inverse (AᵀA)⁻¹Aᵀb (ind. columns), while wide Least Norm uses the right pseudo-inverse Cᵀ(CCᵀ)⁻¹d (ind. rows).',
    },
  },
};

export const IEEE754_CRAM_PACK: MathCramPack = {
  courseId: 'ieee754',
  shortLabel: 'IEEE 754',
  courseCodeLabel: 'IEEE Std 754-2019 (Floating-Point Math)',
  accentColor: '#38BDF8',
  storagePrefix: 'rbw_ieee',
  planTitle: 'IEEE Std 754-2019 in One Day',
  courseRangeLabel: 'IEEE Std 754-2019 (M1–M4)',
  subtitle: '5 focused stages from exponent bias & hex decoding to subnormals, rounding, NaN & mock exam.',
  fastTrackBannerCopy:
    'Switch to High-Yield Fast Track (core anchors only) so you still reach Subnormals, ULP, Rounding/NaN, and the Mock Exam on time.',
  mockSetupCopy: {
    recognitionScope: 'exponent regime, ULP spacing, subnormal, and rounding-rule recognition under exam pressure.',
    quickBlitzStages: 'Stratified across all 4 stages (Representation & Bias, binary32/64, Subnormals & ULP, Rounding & NaN).',
    fullSimTitle: 'Full M1–M4 Simulation',
  },
  finderTitle: 'IEEE 754 Regime Finder & 60s Blitz',
  finderDescription:
    'Walk the 2-step exponent-field tree to classify any floating-point regime, or drill speed with the 60s Blitz.',
  blitzTitle: '60s IEEE 754 Concept Blitz',
  blitzDescription:
    'Read a disguised 1-sentence IEEE 754 exam prompt (no clause labels) and pick the right mathematical rule before the clock runs out.',
  stageShortNames: {
    1: 'Bias & Bits',
    2: 'binary32/64',
    3: 'Subnormals & ULP',
    4: 'Rounding & NaN',
    5: 'Mock Exam',
  },
  modules: IEEE754_MODULES,
  stages: IEEE754_CRAM_STAGES,
  guidedLessons: IEEE754_GUIDED_STAGE_LESSONS,
  decisionTreeRootId: IEEE754_DECISION_TREE_ROOT_ID,
  decisionTree: IEEE754_DECISION_TREE,
  blitzItems: balanceStaticBlitzItems(IEEE754_BLITZ_ITEMS, 'ieee754'),
  breakTakeaways: {
    2: {
      headline: 'Stages 1 & 2 Complete — Brain Consolidation Break',
      takeaway:
        'You just locked in exponent bias, hidden leading 1, binary32/64 hex decoding, dyadic exactness, and the 2^p integer ceiling. Take a short break before Subnormals & ULP.',
      nextLabel: 'Continue to Stage 3',
    },
    4: {
      headline: 'Stages 3 & 4 Complete — Pre-Exam Reset',
      takeaway:
        'ULP spacing, machine epsilon, subnormal e_min = 1 − B, roundTiesToEven, signed zero, ±∞, NaN, and decimal64 are loaded. Rest briefly before the Timed Mock Exam.',
      nextLabel: 'Continue to Stage 5: Mock Exam',
    },
  },
  feynmanPrompts: {
    1: {
      question: 'In 1 short sentence, why is the binary32 exponent bias 127 instead of 128?',
      keywords: ['reserve', '0', '255', 'symmetric', '-126', '127', 'subnormal', 'nan'],
      modelAnswer:
        'Reserving E = 0 (zero/subnormals) and E = 255 (±∞/NaN) with bias 127 yields a nearly symmetric normal exponent range [−126, +127].',
    },
    2: {
      question: 'In 1 short sentence, why can 0.375 be stored exactly in binary32 while 0.1 cannot?',
      keywords: ['power', '2', 'denominator', '5', 'repeat', 'dyadic', 'infinite'],
      modelAnswer:
        '0.375 = 3/8 has a pure power-of-2 denominator (2³), whereas 0.1 = 1/10 contains prime factor 5 and repeats infinitely in base 2.',
    },
    3: {
      question: 'In 1 short sentence, why do binary32 subnormals use exponent −126 instead of −127?',
      keywords: ['smooth', 'continuous', 'gap', 'ulp', 'normal', 'hidden', '2^-126', 'gradual'],
      modelAnswer:
        'Fixing subnormal exponent at e_min = −126 without a hidden 1 makes subnormal spacing match the smallest normal 2^(−126) continuously with zero gap.',
    },
    4: {
      question: 'In 1 short sentence, how does roundTiesToEven break exact half-ULP ties and why?',
      keywords: ['lsb', '0', 'even', 'bias', 'drift', 'statist', 'half'],
      modelAnswer:
        'It rounds exact midpoints to the representable neighbor with LSB = 0 (even), preventing systematic upward drift over many operations.',
    },
  },
};

export const MICROPROCESSOR_CRAM_PACK: MathCramPack = {
  courseId: 'microprocessor',
  shortLabel: 'EL3012',
  courseCodeLabel: 'Microprocessor Systems (EL3012)',
  accentColor: '#06B6D4',
  storagePrefix: 'rbw_mp',
  planTitle: 'Microprocessor Systems (EL3012) in One Day',
  courseRangeLabel: 'Microprocessor Systems (M1–M8)',
  subtitle: '5 focused stages from GPIO registers & ADC/Timers to Bilinear DSP, FSM & FreeRTOS.',
  fastTrackBannerCopy:
    'Switch to High-Yield Fast Track (core anchors only) so you still reach UART, Bilinear/FSM, FreeRTOS & the Mock Exam on time.',
  mockSetupCopy: {
    recognitionScope: 'hardware sizing, timing/UART, and FreeRTOS recognition under exam pressure.',
    quickBlitzStages: 'Stratified across all 4 stages (GPIO & Memory, I/O & ADC, Timers & Serial, DSP/FSM & FreeRTOS).',
    fullSimTitle: 'Full M1–M8 EL3012 Simulation',
  },
  finderTitle: 'Hardware & RTOS Finder + 60s Blitz',
  finderDescription:
    'Walk the 2-step EL3012 recognition tree to pick the right formula/primitive, or drill speed with the 60s Blitz.',
  blitzTitle: '60s EL3012 Hardware & RTOS Blitz',
  blitzDescription:
    'Read a disguised 1-sentence exam prompt (no chapter labels) and pick the right register, circuit, or RTOS rule before the clock runs out.',
  stageShortNames: {
    1: 'Memory & GPIO',
    2: 'I/O & ADC/DAC',
    3: 'Timers & Serial',
    4: 'DSP, FSM & RTOS',
    5: 'Mock Exam',
  },
  modules: MICROPROCESSOR_MODULES,
  stages: MICROPROCESSOR_CRAM_STAGES,
  guidedLessons: MICROPROCESSOR_GUIDED_STAGE_LESSONS,
  decisionTreeRootId: MICROPROCESSOR_DECISION_TREE_ROOT_ID,
  decisionTree: MICROPROCESSOR_DECISION_TREE,
  blitzItems: balanceStaticBlitzItems(MICROPROCESSOR_BLITZ_ITEMS, 'microprocessor'),
  breakTakeaways: {
    2: {
      headline: 'Stages 1 & 2 Complete — Brain Consolidation Break',
      takeaway:
        'You locked in DDRx/PORTx bitmasks, BJT relay + flyback sizing, ADC quantization Q = E_FSR/2^M, and R-2R DACs. Take a short break before Timers & UART.',
      nextLabel: 'Continue to Stage 3',
    },
    4: {
      headline: 'Stages 3 & 4 Complete — Pre-Exam Reset',
      takeaway:
        '80 MHz prescalers, UART 8N1 framing, Bilinear filters, Extended FSMs, and FreeRTOS RMS/Mutex are loaded. Rest briefly before the Timed Mock Exam.',
      nextLabel: 'Continue to Stage 5: Mock Exam',
    },
  },
  feynmanPrompts: {
    1: {
      question: 'In 1 short sentence, what is the difference between DDRx, PORTx, and PINx on ATmega328?',
      keywords: ['direction', 'output', 'input', 'pull', 'voltage', 'read', 'latch'],
      modelAnswer:
        'DDRx sets pin direction (1=output, 0=input), PORTx drives outputs or enables input pull-ups, and PINx reads the live external pin voltage.',
    },
    2: {
      question: 'In 1 short sentence, why do relays and motors need a BJT driver plus a flyback diode?',
      keywords: ['current', 'limit', '40', 'spike', 'inductive', 'diode', 'transistor', 'kickback'],
      modelAnswer:
        'Coil current exceeds the MCU GPIO pin limit so a BJT supplies the current, while the flyback diode clamps destructive inductive voltage spikes at turn-off.',
    },
    3: {
      question: 'In 1 short sentence, why does UART 8N1 transfer 960 bytes/sec at 9600 bps instead of 1200?',
      keywords: ['start', 'stop', '10', 'frame', 'overhead', 'bit'],
      modelAnswer:
        'Each 8N1 byte adds 1 start bit and 1 stop bit for 10 wire bits per frame, so 9600 / 10 = 960 bytes/sec.',
    },
    4: {
      question: 'In 1 short sentence, why use vTaskDelayUntil() instead of vTaskDelay() for periodic sampling?',
      keywords: ['drift', 'absolute', 'relative', 'execution', 'period', 'exact'],
      modelAnswer:
        'vTaskDelay() sleeps relative to when work finishes (causing period drift), whereas vTaskDelayUntil() wakes at fixed absolute intervals.',
    },
  },
};

export { ENG_MATH_CRAM_PACK };

export const MATH_CRAM_PACK_LIST: readonly MathCramPack[] = [
  PROBABILITY_CRAM_PACK,
  SIGNALS_CRAM_PACK,
  LINEAR_ALGEBRA_CRAM_PACK,
  ENG_MATH_CRAM_PACK,
  IEEE754_CRAM_PACK,
  MICROPROCESSOR_CRAM_PACK,
];

const CRAM_PACK_BY_ID: Readonly<Record<MathCramCourseId, MathCramPack>> = {
  probability: PROBABILITY_CRAM_PACK,
  'signals-systems': SIGNALS_CRAM_PACK,
  'linear-algebra': LINEAR_ALGEBRA_CRAM_PACK,
  'engineering-math': ENG_MATH_CRAM_PACK,
  ieee754: IEEE754_CRAM_PACK,
  microprocessor: MICROPROCESSOR_CRAM_PACK,
};

export { hasMathCramPack };

export function getMathCramPack(courseId: MathCourseId): MathCramPack {
  return hasMathCramPack(courseId) ? CRAM_PACK_BY_ID[courseId] : PROBABILITY_CRAM_PACK;
}

export function getCramScheduleStorageKey(courseId: string): string {
  const pack = hasMathCramPack(courseId) ? CRAM_PACK_BY_ID[courseId] : PROBABILITY_CRAM_PACK;
  return `${pack.storagePrefix}_cram_schedule_v1`;
}
