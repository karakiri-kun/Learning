import {
  getMathCourseRegistryEntry,
  getMathCourseSpec,
  resolveMathCourseIdForModule,
  type MathCourseId,
} from './courses/mathCourses.ts';
import type { MathProblem } from '../types/course.ts';
import type { PredictQuestion } from '../types/workbench.ts';
import type { CloudCustomProblemRecord } from '../utils/cloudSyncMerge.ts';
import type { ProblemBankDifficulty } from './problemBankDb.ts';

export interface CustomMathProblemDraftInput {
  courseId?: MathCourseId;
  moduleId: string;
  title: string;
  prompt: string;
  expectedValue: number;
  tolerance?: number;
  scale?: 'plain' | 'probability' | 'percent';
  canonicalDisplay?: string;
  formulaHint?: string;
  difficulty?: ProblemBankDifficulty;
}

export interface CustomCodeDrillPayload {
  id: string;
  courseId: 'rust' | 'ieee754';
  lessonId: number;
  title: string;
  prompt: string;
  starterCode: string;
  expectedOutputHint?: string;
}

export interface CustomCodeDrillDraftInput {
  courseId: 'rust' | 'ieee754';
  lessonId: number;
  title: string;
  prompt: string;
  starterCode: string;
  expectedOutputHint?: string;
  difficulty?: ProblemBankDifficulty;
}

export function extractCustomMathProblem(rec: CloudCustomProblemRecord): MathProblem | null {
  if (rec.modality !== 'math-problem') return null;
  const p = rec.payload as Partial<MathProblem> | undefined;
  if (
    !p ||
    typeof p.id !== 'string' ||
    typeof p.moduleId !== 'string' ||
    typeof p.title !== 'string' ||
    typeof p.prompt !== 'string' ||
    !p.answerSpec ||
    typeof p.answerSpec !== 'object'
  ) {
    return null;
  }
  return {
    id: p.id,
    moduleId: p.moduleId,
    stepNumber: typeof p.stepNumber === 'number' ? p.stepNumber : 9,
    title: p.title,
    category: p.category === 'case-study' ? 'case-study' : 'guided',
    prompt: p.prompt,
    formulaHint:
      typeof p.formulaHint === 'string' && p.formulaHint.trim()
        ? p.formulaHint
        : 'Use the module theorems and verify units before submitting.',
    inputLabel:
      typeof p.inputLabel === 'string' && p.inputLabel.trim() ? p.inputLabel : 'Your numeric answer',
    inputPlaceholder: 'e.g. a/b or 0.25',
    unitHint: typeof p.unitHint === 'string' ? p.unitHint : undefined,
    answerSpec: p.answerSpec,
    derivationSteps: Array.isArray(p.derivationSteps)
      ? p.derivationSteps.filter((s): s is string => typeof s === 'string')
      : ['Custom problem saved to your personal Probability bank.'],
    takeaway: typeof p.takeaway === 'string' ? p.takeaway : 'Personal bank problem verified.',
  };
}

export function extractCustomCodeDrill(
  rec: CloudCustomProblemRecord
): CustomCodeDrillPayload | null {
  if (rec.modality !== 'coding-drill') return null;
  const p = rec.payload as Partial<CustomCodeDrillPayload> | undefined;
  if (!p || typeof p.starterCode !== 'string' || typeof p.title !== 'string') return null;
  return {
    id: typeof p.id === 'string' ? p.id : rec.problemId,
    courseId: rec.courseId === 'ieee754' || p.courseId === 'ieee754' ? 'ieee754' : 'rust',
    lessonId: typeof p.lessonId === 'number' ? p.lessonId : rec.lessonId,
    title: p.title,
    prompt: typeof p.prompt === 'string' ? p.prompt : rec.title,
    starterCode: p.starterCode,
    expectedOutputHint:
      typeof p.expectedOutputHint === 'string' ? p.expectedOutputHint : undefined,
  };
}

export function extractCustomPredictQuestion(
  rec: CloudCustomProblemRecord
): PredictQuestion | null {
  if (rec.modality !== 'predict-rustc') return null;
  const q = rec.payload as unknown as Partial<PredictQuestion> | undefined;
  if (
    !q ||
    typeof q.id !== 'string' ||
    typeof q.code !== 'string' ||
    !Array.isArray(q.choices) ||
    q.choices.length < 2 ||
    typeof q.correctChoiceId !== 'string'
  ) {
    return null;
  }
  return q as PredictQuestion;
}

/**
 * Creates or updates a validated custom math problem (Probability or Signals & Systems)
 * plus its Firestore-ready CloudCustomProblemRecord.
 */
export function buildCustomMathProblemRecord(
  input: CustomMathProblemDraftInput,
  nowMs = Date.now(),
  existingProblemId?: string
): { problem: MathProblem; cloudRecord: CloudCustomProblemRecord } {
  const courseId: MathCourseId =
    input.courseId ?? resolveMathCourseIdForModule(input.moduleId);
  const courseModules = getMathCourseSpec(courseId).modules;
  const mod = courseModules.find((m) => m.id === input.moduleId) ?? courseModules[0];
  const prefix = getMathCourseRegistryEntry(courseId).idPrefix;
  const title = input.title.trim().slice(0, 140);
  const prompt = input.prompt.trim().slice(0, 1200);
  if (title.length < 3) {
    throw new Error('Problem title must be at least 3 characters.');
  }
  if (prompt.length < 8) {
    throw new Error('Problem statement must be at least 8 characters.');
  }
  if (!Number.isFinite(input.expectedValue)) {
    throw new Error('Expected numeric answer must be a finite number.');
  }

  const scale = input.scale ?? (courseId === 'probability' ? 'probability' : 'plain');
  const defaultTol = scale === 'percent' ? 0.1 : scale === 'probability' ? 0.005 : 0.01;
  const tolerance =
    typeof input.tolerance === 'number' && Number.isFinite(input.tolerance) && input.tolerance >= 0
      ? Math.min(100, input.tolerance)
      : defaultTol;

  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 28);
  const id = existingProblemId || `${prefix}-custom-m${mod.number}-${slug || 'item'}-${nowMs.toString(36)}`;
  const canonicalDisplay =
    input.canonicalDisplay?.trim() ||
    (scale === 'percent' ? `${input.expectedValue}%` : String(input.expectedValue));

  const problem: MathProblem = {
    id,
    moduleId: mod.id,
    stepNumber: 4,
    title,
    category: 'guided',
    prompt,
    formulaHint:
      input.formulaHint?.trim() ||
      `Apply ${mod.shortTitle} definitions and check units carefully.`,
    inputLabel: scale === 'percent' ? 'Answer (%)' : 'Numeric answer',
    inputPlaceholder: scale === 'percent' ? 'e.g. 25 or 12.5%' : 'e.g. a/b or 0.25',
    unitHint:
      scale === 'percent'
        ? 'Enter a percentage (0-100) or expression.'
        : scale === 'probability'
          ? 'Enter a fraction (a/b), decimal, or expression between 0 and 1.'
          : 'Enter a numeric value or expression.',
    answerSpec: {
      kind: 'numeric',
      expected: input.expectedValue,
      tolerance,
      canonicalDisplay,
      scale,
    },
    derivationSteps: [
      `Target value verified against your personal bank specification (${canonicalDisplay} ± ${tolerance}).`,
    ],
    takeaway: `Personal bank problem for Module ${mod.number} (${mod.shortTitle}).`,
  };

  const cloudRecord: CloudCustomProblemRecord = {
    problemId: id,
    courseId,
    unitId: mod.id,
    modality: 'math-problem',
    lessonId: mod.number,
    microSkillId: `${prefix}-m${mod.number}-kc1`,
    title,
    difficulty: input.difficulty ?? 'edge-case',
    payload: problem as unknown as Record<string, unknown>,
    updatedAtMs: nowMs,
  };

  return { problem, cloudRecord };
}

/**
 * Creates or updates a validated custom Rust / IEEE 754 coding drill + Firestore-ready record.
 */
export function buildCustomCodeDrillRecord(
  input: CustomCodeDrillDraftInput,
  nowMs = Date.now(),
  existingProblemId?: string
): { drill: CustomCodeDrillPayload; cloudRecord: CloudCustomProblemRecord } {
  const title = input.title.trim().slice(0, 140);
  const prompt = input.prompt.trim().slice(0, 1200);
  const starterCode = input.starterCode.trim().slice(0, 8000);
  if (title.length < 3) {
    throw new Error('Drill title must be at least 3 characters.');
  }
  if (prompt.length < 8) {
    throw new Error('Describe what the Rust program should compute or fix (8+ chars).');
  }
  if (!starterCode.includes('fn main')) {
    throw new Error('Starter code must include a `fn main()` entry point so rustc can compile it.');
  }

  const lessonId =
    input.courseId === 'ieee754'
      ? Math.min(14, Math.max(11, Math.trunc(input.lessonId)))
      : Math.min(14, Math.max(1, Math.trunc(input.lessonId)));
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 24);
  const prefix = input.courseId === 'ieee754' ? 'ieee' : 'rust';
  const id = existingProblemId || `${prefix}-custom-l${lessonId}-${slug || 'drill'}-${nowMs.toString(36)}`;

  const drill: CustomCodeDrillPayload = {
    id,
    courseId: input.courseId,
    lessonId,
    title,
    prompt,
    starterCode,
    expectedOutputHint: input.expectedOutputHint?.trim() || undefined,
  };

  const cloudRecord: CloudCustomProblemRecord = {
    problemId: id,
    courseId: input.courseId,
    unitId: `lesson-${lessonId}`,
    modality: 'coding-drill',
    lessonId,
    microSkillId: `kc-l${lessonId}-1`,
    title,
    difficulty: input.difficulty ?? 'edge-case',
    payload: drill as unknown as Record<string, unknown>,
    updatedAtMs: nowMs,
  };

  return { drill, cloudRecord };
}
