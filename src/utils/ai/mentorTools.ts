/**
 * Deterministic client-side Workbench Tools for Gemma 4 Agentic Tool-Calling Tutor.
 */

import type { LocalLlmToolTrace, LocalToolDefinition } from './localLlmClient.ts';
import type { MentorAction } from '../mentor/mentorSnapshot.ts';
import { evaluateMathExpression, formatEvalNumber } from '../math/safeMathEvaluator.ts';
import { executeRustWithFallback } from '../rustExecuteClient.ts';
import { loadFsrsDeckFromStorage } from '../fsrs/fsrsStorage.ts';
import { formatFsrsStatusLabel, getCardRetrievability } from '../fsrs/fsrsEngine.ts';
import { readStoredRecentAttempts } from '../cloudSyncLocalStore.ts';
import { loadStoredRustErrorCounts } from '../diagnostics/mistakeNotebook.ts';
import type { RustExecuteResult } from '../../types/workbench.ts';

export type MentorToolName =
  | 'verify_math_expression'
  | 'check_rust_snippet'
  | 'inspect_learner_weaknesses'
  | 'schedule_review_block';

export interface VerifyMathResult {
  readonly ok: boolean;
  readonly expression: string;
  readonly value?: number;
  readonly formatted?: string;
  readonly expected?: number;
  readonly matches?: boolean;
  readonly error?: string;
}

export interface CheckRustSnippetResult {
  readonly success: boolean;
  readonly stdout: string;
  readonly stderr: string;
  readonly error?: string;
}

export interface InspectWeaknessesResult {
  readonly courseId: string;
  readonly dueCount: number;
  readonly fadingCards: ReadonlyArray<{
    readonly key: string;
    readonly status: string;
    readonly retrievabilityPct: number;
    readonly lapses: number;
  }>;
  readonly recentMistakes: ReadonlyArray<{
    readonly courseId: string;
    readonly item: string;
    readonly errorCode?: string;
  }>;
}

export interface ScheduleReviewBlockResult {
  readonly scheduled: true;
  readonly courseId: string;
  readonly topicTitle: string;
  readonly minutes: number;
}

export interface MentorToolDeps {
  readonly nowMs?: number;
  readonly executeRust?: (code: string, signal?: AbortSignal) => Promise<RustExecuteResult>;
  readonly signal?: AbortSignal;
}

export const MENTOR_TOOL_DEFINITIONS: readonly LocalToolDefinition[] = [
  {
    type: 'function',
    function: {
      name: 'verify_math_expression',
      description: 'Evaluates a numeric/scientific math expression deterministically and optionally checks it against expected.',
      parameters: {
        type: 'object',
        properties: {
          expression: { type: 'string', description: 'Math expression to evaluate (e.g. "comb(10,3)*0.2^3*0.8^7").' },
          expected: { type: ['number', 'string'], description: 'Optional expected numeric value or expression.' },
        },
        required: ['expression'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'check_rust_snippet',
      description: 'Compiles and runs a minimal Rust snippet using real rustc and returns success, stdout, and stderr.',
      parameters: {
        type: 'object',
        properties: { code: { type: 'string', description: 'Complete Rust snippet containing fn main().' } },
        required: ['code'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'inspect_learner_weaknesses',
      description: 'Reads live FSRS due/fading cards and recent mistakes for a course.',
      parameters: {
        type: 'object',
        properties: { courseId: { type: 'string', description: 'Course ID (e.g. "rust", "probability", "ieee754").' } },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'schedule_review_block',
      description: 'Proposes a 1-click focused review block confirmation pill for the learner.',
      parameters: {
        type: 'object',
        properties: {
          courseId: { type: 'string', description: 'Course ID.' },
          topicTitle: { type: 'string', description: 'Concise topic title.' },
          minutes: { type: 'number', description: 'Duration in minutes (5-120).' },
        },
        required: ['courseId', 'topicTitle', 'minutes'],
      },
    },
  },
];

export function verifyMathExpressionTool(args: { expression?: unknown; expected?: unknown }): VerifyMathResult {
  const expression = typeof args.expression === 'string' ? args.expression.trim() : '';
  if (!expression) return { ok: false, expression: '', error: 'Missing expression.' };
  const evalRes = evaluateMathExpression(expression);
  if (!evalRes.ok) return { ok: false, expression, error: evalRes.error };

  let expectedNum: number | undefined;
  if (typeof args.expected === 'number' && Number.isFinite(args.expected)) {
    expectedNum = args.expected;
  } else if (typeof args.expected === 'string' && args.expected.trim()) {
    const expEval = evaluateMathExpression(args.expected.trim());
    if (!expEval.ok) {
      return { ok: false, expression, value: evalRes.value, formatted: formatEvalNumber(evalRes.value), error: `Invalid expected value: ${expEval.error}` };
    }
    expectedNum = expEval.value;
  }

  if (expectedNum !== undefined) {
    const tol = Math.max(1e-4, 1e-4 * Math.abs(expectedNum));
    return {
      ok: true,
      expression,
      value: evalRes.value,
      formatted: formatEvalNumber(evalRes.value),
      expected: expectedNum,
      matches: Math.abs(evalRes.value - expectedNum) <= tol,
    };
  }
  return { ok: true, expression, value: evalRes.value, formatted: formatEvalNumber(evalRes.value) };
}

export async function checkRustSnippetTool(args: { code?: unknown }, deps?: MentorToolDeps): Promise<CheckRustSnippetResult> {
  const code = typeof args.code === 'string' ? args.code.trim() : '';
  if (!code || code.length > 4000) {
    return { success: false, stdout: '', stderr: '', error: 'Rust snippet must be 1..4000 characters.' };
  }
  const runRust =
    deps?.executeRust ??
    ((src: string, sig?: AbortSignal) => executeRustWithFallback(src, sig, fetch, { totalBudgetMs: 10_000, proxyBudgetMs: 6_000 }));
  const res = await runRust(code, deps?.signal);
  return {
    success: Boolean(res.success),
    stdout: (res.stdout ?? '').slice(0, 1200),
    stderr: (res.stderr ?? '').slice(0, 1200),
    ...(res.error ? { error: res.error } : {}),
  };
}

export function inspectLearnerWeaknessesTool(args: { courseId?: unknown }, nowMs = Date.now()): InspectWeaknessesResult {
  const courseId = (typeof args.courseId === 'string' ? args.courseId.trim().toLowerCase() : '') || 'all';
  const deck = loadFsrsDeckFromStorage();
  let dueCount = 0;
  const fadingCards: Array<{ key: string; status: string; retrievabilityPct: number; lapses: number; due: number }> = [];

  for (const [key, card] of Object.entries(deck)) {
    if (courseId !== 'all' && !key.toLowerCase().startsWith(`${courseId}:`)) continue;
    const isDue = card.due <= nowMs;
    if (isDue) dueCount += 1;
    const ret = getCardRetrievability(card, nowMs);
    if (isDue || ret < 0.85 || card.l > 0) {
      fadingCards.push({ key, status: formatFsrsStatusLabel(card, nowMs), retrievabilityPct: Math.round(ret * 100), lapses: card.l, due: card.due });
    }
  }
  fadingCards.sort((a, b) => a.retrievabilityPct - b.retrievabilityPct || b.lapses - a.lapses || a.due - b.due);

  const recentMistakes: Array<{ courseId: string; item: string; errorCode?: string }> = [];
  for (const att of readStoredRecentAttempts()) {
    if (att.passed) continue;
    const attCourse = (att.courseId ?? 'rust').toLowerCase();
    if (courseId !== 'all' && attCourse !== courseId) continue;
    recentMistakes.push({ courseId: attCourse, item: att.problemId, ...(att.errorCode ? { errorCode: att.errorCode } : {}) });
    if (recentMistakes.length >= 5) break;
  }

  if (recentMistakes.length < 5 && (courseId === 'all' || courseId === 'rust')) {
    for (const [lessonId, counts] of Object.entries(loadStoredRustErrorCounts())) {
      for (const [code, count] of Object.entries(counts ?? {})) {
        if (Number(count) > 0) {
          recentMistakes.push({ courseId: 'rust', item: `lesson-${lessonId}`, errorCode: `${code} (×${count})` });
          if (recentMistakes.length >= 5) break;
        }
      }
      if (recentMistakes.length >= 5) break;
    }
  }

  return {
    courseId,
    dueCount,
    fadingCards: fadingCards.slice(0, 5).map(({ key, status, retrievabilityPct, lapses }) => ({ key, status, retrievabilityPct, lapses })),
    recentMistakes,
  };
}

export function scheduleReviewBlockTool(args: { courseId?: unknown; topicTitle?: unknown; minutes?: unknown }): ScheduleReviewBlockResult {
  const courseId = typeof args.courseId === 'string' && args.courseId.trim() ? args.courseId.trim().slice(0, 40) : 'rust';
  const topicTitle = typeof args.topicTitle === 'string' && args.topicTitle.trim() ? args.topicTitle.trim().slice(0, 80) : 'Focused Review';
  const rawMinutes = Number(args.minutes);
  const minutes = Number.isFinite(rawMinutes) ? Math.min(120, Math.max(5, Math.round(rawMinutes))) : 25;
  return { scheduled: true, courseId, topicTitle, minutes };
}

export async function executeMentorTool(name: string, args: Record<string, unknown>, deps?: MentorToolDeps): Promise<unknown> {
  switch (name) {
    case 'verify_math_expression': return verifyMathExpressionTool(args);
    case 'check_rust_snippet': return checkRustSnippetTool(args, deps);
    case 'inspect_learner_weaknesses': return inspectLearnerWeaknessesTool(args, deps?.nowMs);
    case 'schedule_review_block': return scheduleReviewBlockTool(args);
    default: return { ok: false, error: `Unknown tool "${name}".` };
  }
}

const TOOL_BADGE_LABELS: Readonly<Record<string, string>> = {
  verify_math_expression: 'Verified with Math Engine',
  check_rust_snippet: 'Verified with rustc',
  inspect_learner_weaknesses: 'Checked FSRS Weaknesses',
  schedule_review_block: 'Scheduled Review Block',
};

export function buildToolVerificationBadges(traces: readonly LocalLlmToolTrace[]): string[] {
  const badges: string[] = [];
  for (const trace of traces) {
    const label = TOOL_BADGE_LABELS[trace.name];
    if (label && !badges.includes(label)) badges.push(label);
  }
  return badges;
}

export function buildToolMentorActions(traces: readonly LocalLlmToolTrace[]): MentorAction[] {
  const actions: MentorAction[] = [];
  for (const trace of traces) {
    if (trace.name !== 'schedule_review_block') continue;
    const res = trace.result as Partial<ScheduleReviewBlockResult> | null;
    if (!res || res.scheduled !== true) continue;
    const minutes = typeof res.minutes === 'number' ? res.minutes : 25;
    const topicTitle = typeof res.topicTitle === 'string' ? res.topicTitle : 'Focused Review';
    const courseId = typeof res.courseId === 'string' ? res.courseId : 'rust';
    const shortTopic = topicTitle.length > 26 ? `${topicTitle.slice(0, 25).trimEnd()}…` : topicTitle;
    actions.push({
      kind: 'schedule-review-block',
      label: `Confirm ${minutes}m: ${shortTopic}`,
      reason: `Schedule ${minutes}-minute ${courseId} review block`,
      courseId,
      topicTitle,
      minutes,
    });
    if (actions.length >= 2) break;
  }
  return actions;
}
