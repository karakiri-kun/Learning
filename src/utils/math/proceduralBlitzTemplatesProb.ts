/**
 * Probability Procedural Quick-ID / Recognition Blitz Templates.
 *
 * Shared `BlitzTemplateSpec` contract + 10 parameterized Probability & Stochastics
 * templates aligned 1-to-1 with `ALL_PROCEDURAL_CONCEPT_FAMILIES`.
 */

import type { MathCourseId } from '../../types/course.ts';
import type { SeededRng } from './cramGenerators/types.ts';

export interface BlitzTemplateSpec {
  readonly idPrefix: string;
  readonly courseId: MathCourseId;
  readonly conceptId: string;
  readonly stageId: string;
  readonly correctModel: string;
  readonly distractors: readonly string[];
  readonly formulaId: string;
  readonly formulaFallback: string;
  readonly build: (rng: SeededRng) => {
    prompt: string;
    cueWords: readonly string[];
    why: string;
  };
}

export const PROBABILITY_BLITZ_TEMPLATES: readonly BlitzTemplateSpec[] = [
  {
    idPrefix: 'pblitz-bayes',
    courseId: 'probability',
    conceptId: 'prob-s1-bayes-funnel',
    stageId: 'cram-s1',
    correctModel: 'Bayes’ Rule',
    distractors: ['Binomial', 'Poisson', 'Geometric', 'Exponential', 'Central Limit Theorem'],
    formulaId: 'prob-m1-f3',
    formulaFallback: 'P(D \\mid +) = \\frac{P(+ \\mid D)P(D)}{P(+ \\mid D)P(D) + P(+ \\mid D^c)P(D^c)}',
    build: (rng) => {
      const rate = rng.pick([1, 2, 3, 5]);
      const fp = rng.pick([4, 5, 8, 10]);
      const ctx = rng.pick([
        { item: 'sensors', cond: 'faulty', alarm: 'self-test alarm' },
        { item: 'patients', cond: 'infected', alarm: 'rapid screening test' },
        { item: 'transactions', cond: 'fraudulent', alarm: 'risk detector' },
      ]);
      return {
        prompt: `Only ${rate}% of ${ctx.item} are ${ctx.cond}, and a ${ctx.alarm} has a ${fp}% false-positive rate. Given that the alarm triggered, find the probability the item is actually ${ctx.cond}.`,
        cueWords: ['false-positive', 'Given that', 'actually'],
        why: 'Flipping P(alarm | condition) into P(condition | alarm) with a rare base rate is the signature Bayes’ Rule funnel.',
      };
    },
  },
  {
    idPrefix: 'pblitz-binomial',
    courseId: 'probability',
    conceptId: 'prob-s2-binomial',
    stageId: 'cram-s2',
    correctModel: 'Binomial',
    distractors: ['Poisson', 'Geometric', 'Hypergeometric', 'Exponential'],
    formulaId: 'prob-m2-f3',
    formulaFallback: 'P(X=k) = \\binom{n}{k} p^k (1-p)^{n-k}',
    build: (rng) => {
      const n = rng.pick([12, 15, 20, 25]);
      const k = rng.int(2, 5);
      const p = rng.pick([10, 15, 20, 25]);
      const ctx = rng.pick(['packets', 'microchips', 'free throws', 'deliveries']);
      return {
        prompt: `In a fixed batch of ${n} independent ${ctx}, each has a ${p}% chance of failing. What is the probability that exactly ${k} fail?`,
        cueWords: ['fixed batch', 'independent', `exactly ${k}`],
        why: 'Fixed number of independent yes/no trials with constant probability p and counting total successes/failures → Binomial(n, p).',
      };
    },
  },
  {
    idPrefix: 'pblitz-geometric',
    courseId: 'probability',
    conceptId: 'prob-s2-geometric',
    stageId: 'cram-s2',
    correctModel: 'Geometric',
    distractors: ['Binomial', 'Exponential', 'Poisson', 'Markov Chain'],
    formulaId: 'prob-m2-f4',
    formulaFallback: 'P(X=k) = (1-p)^{k-1} p,\\quad E[X] = \\frac{1}{p}',
    build: (rng) => {
      const p = rng.pick([10, 20, 25, 40]);
      const k = rng.int(3, 7);
      const ctx = rng.pick(['login attempts', 'cold calls', 'packet retries', 'dice rolls']);
      return {
        prompt: `Each independent try succeeds with probability ${p}%. You keep repeating ${ctx} until the very first success — find the probability it takes ${k} tries.`,
        cueWords: ['independent', 'until the very first success'],
        why: 'Counting discrete trials until the FIRST success is Geometric(p), which is the discrete memoryless distribution.',
      };
    },
  },
  {
    idPrefix: 'pblitz-poisson',
    courseId: 'probability',
    conceptId: 'prob-s2-poisson',
    stageId: 'cram-s2',
    correctModel: 'Poisson',
    distractors: ['Exponential', 'Binomial', 'Normal / CLT', 'Geometric'],
    formulaId: 'prob-m3-f1',
    formulaFallback: 'P(N=k) = e^{-\\lambda} \\frac{\\lambda^k}{k!}',
    build: (rng) => {
      const rate = rng.pick([2, 3, 4, 6]);
      const k = rng.int(1, 5);
      const ctx = rng.pick([
        { event: 'support tickets', unit: 'hour' },
        { event: 'server crashes', unit: 'week' },
        { event: 'cars passing a toll', unit: 'minute' },
      ]);
      return {
        prompt: `${ctx.event[0].toUpperCase() + ctx.event.slice(1)} arrive randomly at an average rate of ${rate} per ${ctx.unit}. Find the probability that exactly ${k} arrive during the next ${ctx.unit}.`,
        cueWords: ['average rate', `per ${ctx.unit}`, `exactly ${k}`],
        why: 'Counting random arrivals inside a fixed interval of time/space at average rate λ is Poisson(λ).',
      };
    },
  },
  {
    idPrefix: 'pblitz-exponential',
    courseId: 'probability',
    conceptId: 'prob-s2-normal-z-exp',
    stageId: 'cram-s2',
    correctModel: 'Exponential',
    distractors: ['Poisson', 'Geometric', 'Normal / CLT', 'Uniform'],
    formulaId: 'prob-m4-f3',
    formulaFallback: 'P(T > t) = e^{-\\lambda t},\\quad E[T] = \\frac{1}{\\lambda}',
    build: (rng) => {
      const mean = rng.pick([4, 5, 8, 10]);
      const wait = rng.pick([3, 6, 9, 12]);
      const ctx = rng.pick(['a bus', 'the next API request', 'a customer call', 'a component failure']);
      return {
        prompt: `The waiting time until ${ctx} has a memoryless mean of ${mean} minutes. What is the probability you wait longer than ${wait} minutes?`,
        cueWords: ['waiting time', 'memoryless', 'longer than'],
        why: 'Continuous waiting time until the next random arrival (with the memoryless property) is Exponential(λ = 1/mean).',
      };
    },
  },
  {
    idPrefix: 'pblitz-clt',
    courseId: 'probability',
    conceptId: 'prob-s4-sample-mean',
    stageId: 'cram-s4',
    correctModel: 'Normal / CLT',
    distractors: ['Poisson', 'Exponential', 'Chebyshev Bound', 'Bayes’ Rule'],
    formulaId: 'prob-m9-f2',
    formulaFallback: 'Z = \\frac{\\bar{X} - \\mu}{\\sigma / \\sqrt{n}} \\sim \\mathcal{N}(0, 1)',
    build: (rng) => {
      const n = rng.pick([36, 49, 64, 100]);
      const mu = rng.pick([50, 75, 100, 200]);
      const sd = rng.pick([6, 8, 12, 16]);
      const ctx = rng.pick(['battery lifetimes', 'package weights', 'sensor readings', 'exam scores']);
      return {
        prompt: `You average ${n} i.i.d. ${ctx} (mean ${mu}, standard deviation ${sd}, unknown shape). Approximate the probability the sample average exceeds ${mu + 2}.`,
        cueWords: [`average ${n} i.i.d.`, 'unknown shape', 'Approximate'],
        why: 'Sum or average of many i.i.d. random variables with known mean & variance (n ≥ 30) triggers Central Limit Theorem with σ/√n.',
      };
    },
  },
  {
    idPrefix: 'pblitz-lmmse',
    courseId: 'probability',
    conceptId: 'prob-s4-lmmse',
    stageId: 'cram-s4',
    correctModel: 'LMMSE Estimator',
    distractors: ['Bayes’ Rule', 'Normal / CLT', 'Markov Chain', 'Poisson'],
    formulaId: 'prob-m7-f2',
    formulaFallback: '\\hat{X} = \\mu_X + \\frac{\\operatorname{Cov}(X,Y)}{\\operatorname{Var}(Y)}(Y - \\mu_Y)',
    build: (rng) => {
      const rho = rng.pick(['0.6', '0.75', '0.8', '-0.5']);
      const ctx = rng.pick(['temperature and power load', 'signal X and noisy measurement Y', 'latency and queue depth']);
      return {
        prompt: `You know the means, variances, and correlation ρ = ${rho} between ${ctx}, and want the best linear predictor of X from Y minimizing mean squared error.`,
        cueWords: ['correlation', 'best linear predictor', 'mean squared error'],
        why: 'Best linear estimator using only means, variances, and covariance/correlation is LMMSE (slope = Cov(X,Y)/Var(Y)).',
      };
    },
  },
  {
    idPrefix: 'pblitz-markov',
    courseId: 'probability',
    conceptId: 'prob-s4-markov-steady',
    stageId: 'cram-s4',
    correctModel: 'Markov Chain',
    distractors: ['Binomial', 'Exponential', 'Bayes’ Rule', 'LMMSE Estimator'],
    formulaId: 'prob-m10-f2',
    formulaFallback: '\\pi P = \\pi,\\quad \\sum_i \\pi_i = 1',
    build: (rng) => {
      const pStay = rng.pick([70, 75, 80, 85]);
      const ctx = rng.pick(['weather (Sunny/Rainy)', 'server state (Up/Down)', 'user tier (Active/Idle)']);
      return {
        prompt: `Each day ${ctx} stays in its current state with probability ${pStay}% depending only on today. Find the long-run fraction of days spent in each state.`,
        cueWords: ['depending only on today', 'long-run fraction'],
        why: 'Next state depends only on current state + asking for long-run equilibrium fraction → Markov Chain stationary distribution πP = π.',
      };
    },
  },
  {
    idPrefix: 'pblitz-joint-indep',
    courseId: 'probability',
    conceptId: 'prob-s3-support-cov',
    stageId: 'cram-s3',
    correctModel: 'Joint Independence Test',
    distractors: ['Bayes’ Rule', 'LMMSE Estimator', 'Poisson', 'Central Limit Theorem'],
    formulaId: 'prob-m6-f2',
    formulaFallback: 'p(x,y) = p_X(x)\\,p_Y(y) \\quad \\forall (x,y)',
    build: (rng) => {
      const a = rng.pick([2, 3]);
      const b = rng.pick([2, 3]);
      return {
        prompt: `You are given a ${a}×${b} joint PMF table for discrete variables X and Y. Determine whether knowing X gives zero information about Y across every cell.`,
        cueWords: ['joint PMF table', 'zero information', 'every cell'],
        why: 'Check whether p(x,y) = p_X(x)·p_Y(y) in EVERY single cell (one mismatch breaks independence!).',
      };
    },
  },
  {
    idPrefix: 'pblitz-lotus',
    courseId: 'probability',
    conceptId: 'prob-s3-sum-spread',
    stageId: 'cram-s3',
    correctModel: 'LOTUS & Variance Shortcut',
    distractors: ['Bayes’ Rule', 'Geometric', 'Markov Chain', 'Poisson'],
    formulaId: 'prob-m2-f2',
    formulaFallback: '\\operatorname{Var}(X) = E[X^2] - (E[X])^2',
    build: (rng) => {
      const scale = rng.pick([2, 3, 4, 5]);
      const shift = rng.pick([5, 10, 12, 20]);
      return {
        prompt: `A random payoff is transformed into Y = ${scale}X + ${shift} where you know E[X] and E[X²]. Find the mean and spread of Y without rebuilding its full table.`,
        cueWords: [`${scale}X + ${shift}`, 'E[X²]', 'spread'],
        why: 'Linear expectation E[aX+b]=aE[X]+b and variance Var(aX+b)=a²Var(X) with Var(X)=E[X²]−(E[X])² avoid rebuilding the PMF.',
      };
    },
  },
];
