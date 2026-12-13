import type { MathAnswerSpec, MathModuleSpec, MathProblem } from '../../types/course.ts';
import { loadLocalAiConfig, requestLocalLlmJson } from '../ai/localLlmClient.ts';
import { gatewayFetch } from '../apiGateway.ts';
import { getPrimaryFormulaIdForProblem } from './mathExpressionLatex.ts';
import { getAiLanguageDirective } from '../i18n.ts';
import { evaluateMathExpression, formatEvalNumber } from './safeMathEvaluator.ts';

export type SocraticStepVerdict = 'on-track' | 'nudge' | 'misconception';

export interface SocraticStepResult {
  verdict: SocraticStepVerdict;
  feedback: string;
  nextQuestion: string;
  source: 'local-ai' | 'cloud-ai' | 'offline-heuristic';
}

interface RawSocraticJson {
  verdict?: string;
  feedback?: string;
  nextQuestion?: string;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Masks any accidental leak of the final numeric/canonical answer from a local LLM's
 * Socratic feedback so verified mastery stays honest.
 */
export function scrubAnswerSpoiler(text: string, spec: MathAnswerSpec): string {
  let clean = text.trim();
  if (!clean) return clean;

  const forbidden: string[] = [];
  if (spec.kind === 'numeric') {
    if (spec.canonicalDisplay && spec.canonicalDisplay.length >= 2) {
      forbidden.push(spec.canonicalDisplay);
    }
    const abs = Math.abs(spec.expected);
    // Avoid masking tiny trivial digits like 0 or 1 unless multi-decimal
    if (abs > 1.0001 || (abs > 0 && !Number.isInteger(spec.expected))) {
      forbidden.push(String(spec.expected));
      forbidden.push(spec.expected.toFixed(2));
      forbidden.push(spec.expected.toFixed(3));
      forbidden.push(spec.expected.toFixed(4));
    }
  } else if (spec.kind === 'complex' && spec.canonicalDisplay) {
    forbidden.push(spec.canonicalDisplay);
  } else if (spec.kind === 'keyword' && spec.canonicalDisplay) {
    forbidden.push(spec.canonicalDisplay);
  }

  for (const token of new Set(forbidden.filter((t) => t.length >= 2))) {
    const re = new RegExp(`(?<![\\w.])${escapeRegExp(token)}(?![\\w])`, 'gi');
    clean = clean.replace(re, '[final value]');
  }
  return clean;
}

function extractTokens(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 3)
  );
}

/**
 * Deterministic offline Socratic step evaluator used when Local AI is disabled or unreachable.
 */
export function evaluateMathStepOffline(
  stepText: string,
  module: MathModuleSpec,
  problem: MathProblem
): SocraticStepResult {
  const trimmed = stepText.trim();
  if (trimmed.length < 3) {
    return {
      verdict: 'nudge',
      feedback: 'Write out your intermediate formula, integral bounds, or substitution so I can check it.',
      nextQuestion: 'Which variable or theorem links the given quantities to what the prompt asks for?',
      source: 'offline-heuristic',
    };
  }

  // Check if the learner entered a standalone numeric sub-expression
  const evalRes = evaluateMathExpression(trimmed);
  if (evalRes.ok) {
    const val = evalRes.value;
    if (problem.answerSpec.kind === 'numeric' && problem.answerSpec.scale === 'probability') {
      if (val < 0 || val > 1) {
        return {
          verdict: 'misconception',
          feedback: `Your intermediate expression evaluates to ${formatEvalNumber(val)}, which is outside [0, 1] for a probability.`,
          nextQuestion: 'Did you forget to normalize by the total probability denominator or take 1 − P?',
          source: 'offline-heuristic',
        };
      }
    }
    return {
      verdict: 'on-track',
      feedback: `Valid numeric expression (= ${formatEvalNumber(val)}). Double-check signs, units, and whether this is an intermediate term or the final target.`,
      nextQuestion: 'Does this quantity directly answer the prompt, or do you need one more step (e.g. complement, square root, or scaling)?',
      source: 'offline-heuristic',
    };
  }

  // Structural overlap against the first derivation step & module formulas
  const userTokens = extractTokens(trimmed);
  const primaryId = getPrimaryFormulaIdForProblem(problem.id);
  const targetFormula =
    (primaryId ? module.formulas.find((f) => f.id === primaryId) : undefined) ?? module.formulas[0];
  const refTokens = extractTokens(
    `${problem.derivationSteps[0] ?? ''} ${problem.takeaway ?? ''} ${targetFormula?.label ?? ''} ${targetFormula?.expression ?? ''}`
  );

  let overlap = 0;
  for (const tok of userTokens) {
    if (refTokens.has(tok)) overlap += 1;
  }

  if (overlap >= 2) {
    return {
      verdict: 'on-track',
      feedback: 'Your setup aligns with the key terms of this module’s model.',
      nextQuestion: 'Check the exact bounds, signs, and parameter units — what value do you get when you substitute the given numbers?',
      source: 'offline-heuristic',
    };
  }

  return {
    verdict: 'nudge',
    feedback: `Make sure your step explicitly connects to ${targetFormula ? `"${targetFormula.label}"` : module.shortTitle}.`,
    nextQuestion: 'What assumption or boundary condition determines which formula applies here?',
    source: 'offline-heuristic',
  };
}

async function requestServerSocraticJson<T>(params: {
  systemPrompt: string;
  userPrompt: string;
  signal?: AbortSignal;
}): Promise<{ ok: true; data: T } | { ok: false }> {
  if (typeof window === 'undefined') return { ok: false };
  try {
    const res = await gatewayFetch('/api/math/socratic-check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: params.signal,
      body: JSON.stringify({
        systemPrompt: params.systemPrompt,
        userPrompt: params.userPrompt,
      }),
    });
    if (!res.ok) return { ok: false };
    const payload = (await res.json()) as { ok?: boolean; data?: T };
    if (payload?.ok && payload.data) {
      return { ok: true, data: payload.data };
    }
    return { ok: false };
  } catch {
    return { ok: false };
  }
}

/**
 * Validates a learner's intermediate math step using Local AI (Ollama / LM Studio) or
 * Cloud AI fallback in strict Socratic JSON mode with anti-spoiler scrubbing, falling
 * back deterministically when offline.
 */
export async function checkMathStepSocratically(params: {
  stepText: string;
  module: MathModuleSpec;
  problem: MathProblem;
  signal?: AbortSignal;
}): Promise<SocraticStepResult> {
  const { stepText, module, problem, signal } = params;
  const trimmed = stepText.trim();
  const config = loadLocalAiConfig();

  if (trimmed.length >= 3 && config.mode !== 'offline') {
    const primaryId = getPrimaryFormulaIdForProblem(problem.id);
    const targetFormula =
      (primaryId ? module.formulas.find((f) => f.id === primaryId) : undefined) ?? module.formulas[0];
    const systemPrompt = [
      'You are a strict Socratic math tutor checking ONLY the student’s intermediate step.',
      'RULES:',
      '1. NEVER reveal the final numeric answer or solve the rest of the problem.',
      '2. Validate their current step: point out any sign, bound, denominator, or assumption error.',
      '3. Reply in the student’s language (English or Bahasa Indonesia).',
      '4. Respond ONLY with valid JSON: {"verdict":"on-track"|"nudge"|"misconception","feedback":"max 2 concise sentences","nextQuestion":"1 short guiding question"}.',
    ].join('\n') + getAiLanguageDirective();

    const userPrompt = [
      `Module: ${module.title}`,
      `Problem: ${problem.prompt}`,
      targetFormula ? `Reference formula: ${targetFormula.label}: ${targetFormula.expression}` : '',
      `First derivation step (private reference, DO NOT quote verbatim): ${problem.derivationSteps[0] ?? ''}`,
      `Student's proposed step: "${trimmed}"`,
    ]
      .filter(Boolean)
      .join('\n');

    const formatAiResponse = (
      data: RawSocraticJson,
      source: 'local-ai' | 'cloud-ai'
    ): SocraticStepResult | null => {
      if (typeof data.feedback !== 'string' || !data.feedback.trim()) return null;
      const rawVerdict = data.verdict;
      const verdict: SocraticStepVerdict =
        rawVerdict === 'on-track' || rawVerdict === 'misconception' ? rawVerdict : 'nudge';
      const feedback = scrubAnswerSpoiler(data.feedback, problem.answerSpec);
      const nextQuestion = scrubAnswerSpoiler(
        typeof data.nextQuestion === 'string' && data.nextQuestion.trim()
          ? data.nextQuestion
          : 'What is your very next algebraic or substitution step?',
        problem.answerSpec
      );
      return { verdict, feedback, nextQuestion, source };
    };

    if (config.mode === 'local' || config.mode === 'auto') {
      const localRes = await requestLocalLlmJson<RawSocraticJson>({
        config,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        signal,
      });
      if (localRes.ok && localRes.data) {
        const formatted = formatAiResponse(localRes.data, 'local-ai');
        if (formatted) return formatted;
      }
    }

    if (config.mode === 'server' || config.mode === 'auto') {
      const cloudRes = await requestServerSocraticJson<RawSocraticJson>({
        systemPrompt,
        userPrompt,
        signal,
      });
      if (cloudRes.ok && cloudRes.data) {
        const formatted = formatAiResponse(cloudRes.data, 'cloud-ai');
        if (formatted) return formatted;
      }
    }
  }

  return evaluateMathStepOffline(trimmed, module, problem);
}

export interface FeynmanGradeResult {
  strong: boolean;
  feedback: string;
  source: 'local-ai' | 'cloud-ai' | 'instant-check';
}

interface RawFeynmanJson {
  strong?: boolean;
  feedback?: string;
}

/** Bilingual Bahasa Indonesia → English canonical keyword map for offline Feynman grading. */
const ID_FEYNMAN_SYNONYMS: Readonly<Record<string, readonly string[]>> = {
  bersyarat: ['conditional', 'given'],
  diberikan: ['given', 'conditional'],
  balik: ['reverse', 'posterior'],
  membalik: ['reverse', 'posterior'],
  partisi: ['partition'],
  waktu: ['time', 'wait'],
  tunggu: ['wait', 'time'],
  menunggu: ['wait', 'time'],
  hitung: ['count'],
  menghitung: ['count'],
  kejadian: ['event'],
  peristiwa: ['event'],
  diskrit: ['discrete'],
  kontinu: ['continuous'],
  selang: ['interval'],
  faktor: ['factor'],
  perkalian: ['product', 'multiply'],
  kalikan: ['multiply', 'product'],
  persegi: ['rectangle', 'domain'],
  batas: ['domain', 'rectangle'],
  jumlah: ['sum'],
  penjumlahan: ['sum'],
  rata: ['average'],
  normal: ['normal', 'gaussian'],
  akar: ['sqrt'],
  variansi: ['variance'],
  ragam: ['variance'],
  kausal: ['causal'],
  stabil: ['stable'],
  konvolusi: ['convolution', 'convolve'],
  frekuensi: ['frequency', 'spectrum'],
  spektrum: ['spectrum', 'frequency'],
  kutub: ['pole', 'poles'],
  sampling: ['sampling', 'nyquist'],
};

/**
 * Deterministic 0ms bilingual (EN/ID) keyword grader for the 1-sentence Stage Feynman check.
 */
export function gradeFeynmanOffline(
  answer: string,
  keywords: readonly string[],
  modelAnswer: string
): FeynmanGradeResult {
  const lower = answer.toLowerCase();
  const expanded = new Set<string>();
  for (const [idTerm, enMapped] of Object.entries(ID_FEYNMAN_SYNONYMS)) {
    if (lower.includes(idTerm)) {
      for (const kw of enMapped) expanded.add(kw);
    }
  }
  const hits = keywords.filter((kw) => {
    const k = kw.toLowerCase();
    return lower.includes(k) || expanded.has(k);
  });
  if (hits.length >= 2) {
    return {
      strong: true,
      feedback: `Solid intuition (${hits.slice(0, 3).join(', ')}). Key reference: ${modelAnswer}`,
      source: 'instant-check',
    };
  }
  return {
    strong: false,
    feedback: `Close — sharpen the contrast: ${modelAnswer}`,
    source: 'instant-check',
  };
}

/**
 * Grades a learner's spoken or typed 1-sentence Feynman intuition using Local AI ($0)
 * or Cloud AI fallback (supporting both English and Bahasa Indonesia), falling back
 * immediately to deterministic bilingual keyword matching when offline.
 */
export async function gradeFeynmanExplanation(params: {
  answer: string;
  question: string;
  modelAnswer: string;
  keywords: readonly string[];
  stageTitle: string;
  signal?: AbortSignal;
}): Promise<FeynmanGradeResult> {
  const { answer, question, modelAnswer, keywords, stageTitle, signal } = params;
  const trimmed = answer.trim();
  const config = loadLocalAiConfig();

  if (trimmed.length >= 4 && config.mode !== 'offline') {
    const systemPrompt = [
      'You are a concise university exam coach grading a student’s 1-sentence Feynman intuition check.',
      'The student may answer in English or Bahasa Indonesia; reply in the same language they used.',
      'Respond ONLY with valid JSON: {"strong":true|false,"feedback":"1-2 crisp sentences praising what is right and naming any missing exam nuance"}.',
    ].join('\n');

    const userPrompt = [
      `Stage: ${stageTitle}`,
      `Question: ${question}`,
      `Model reference: ${modelAnswer}`,
      `Student's 1-sentence explanation: "${trimmed}"`,
    ].join('\n');

    if (config.mode === 'local' || config.mode === 'auto') {
      const localRes = await requestLocalLlmJson<RawFeynmanJson>({
        config,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        signal,
      });
      if (localRes.ok && localRes.data && typeof localRes.data.feedback === 'string' && localRes.data.feedback.trim()) {
        return {
          strong: Boolean(localRes.data.strong),
          feedback: localRes.data.feedback.trim(),
          source: 'local-ai',
        };
      }
    }

    if (config.mode === 'server' || config.mode === 'auto') {
      const cloudRes = await requestServerSocraticJson<RawFeynmanJson>({
        systemPrompt,
        userPrompt,
        signal,
      });
      if (cloudRes.ok && cloudRes.data && typeof cloudRes.data.feedback === 'string' && cloudRes.data.feedback.trim()) {
        return {
          strong: Boolean(cloudRes.data.strong),
          feedback: cloudRes.data.feedback.trim(),
          source: 'cloud-ai',
        };
      }
    }
  }

  return gradeFeynmanOffline(trimmed, keywords, modelAnswer);
}
