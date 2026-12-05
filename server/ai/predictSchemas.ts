import { Type } from '@google/genai';
import type { FunctionDeclaration } from '@google/genai';
import {
  detectForbiddenRustConcepts,
  formatRustCode,
} from '../../shared/verifiers.ts';
import type {
  DrillConfig,
  DrillSkillFocus,
  LessonSpec,
  PredictChoice,
  PredictOutcomeCategory,
  PredictQuestion,
} from '../../shared/types.ts';

export const PREDICT_QUIZ_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING, description: 'Short headline naming the Rust property tested.' },
    code: {
      type: Type.STRING,
      description: 'Short 4-8 line multi-line Rust fn main() snippet using only beginner syntax.',
    },
    prompt: {
      type: Type.STRING,
      description: 'One concise question asking the learner to predict rustc behavior.',
    },
    choices: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING, description: 'One of "a", "b", "c", "d".' },
          label: { type: Type.STRING, description: 'Concise outcome choice.' },
          category: {
            type: Type.STRING,
            description: 'One of "compiles", "compile-error", or "runtime-panic".',
          },
        },
        required: ['id', 'label', 'category'],
      },
    },
    correctChoiceId: { type: Type.STRING, description: 'Matching choice id ("a"-"d").' },
    expectedOutcome: {
      type: Type.STRING,
      description: 'One of "compiles", "compile-error", or "runtime-panic".',
    },
    specCitations: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Rust Reference citations (e.g. "§10.1.2").',
    },
    explanation: {
      type: Type.STRING,
      description: 'Plain-English explanation of why rustc behaves this way.',
    },
    propertyTakeaway: {
      type: Type.STRING,
      description: 'One-sentence reusable rule to remember.',
    },
  },
  required: [
    'title',
    'code',
    'prompt',
    'choices',
    'correctChoiceId',
    'expectedOutcome',
    'specCitations',
    'explanation',
    'propertyTakeaway',
  ],
};

export const verifyPredictSnippetTool: FunctionDeclaration = {
  name: 'verify_predict_snippet',
  description:
    'Checks a proposed 4-8 line Rust fn main() prediction-quiz snippet against beginner spec rules, target lesson topic relevance, and the real rustc compiler. Returns the exact compile/runtime outcome so you can author 100% accurate multiple-choice options.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      code: {
        type: Type.STRING,
        description:
          'Complete 4-8 line Rust fn main() snippet using ONLY allowed beginner syntax.',
      },
    },
    required: ['code'],
  },
};

export function normalizeOutcomeCategory(raw: unknown): PredictOutcomeCategory {
  if (raw === 'compiles' || raw === 'compile-error' || raw === 'runtime-panic') return raw;
  return 'compile-error';
}

export function parsePredictCandidate(
  rawObj: Record<string, unknown>,
  lesson: LessonSpec,
  drillConfig: DrillConfig
): PredictQuestion | null {
  const formattedCode = typeof rawObj.code === 'string' ? formatRustCode(rawObj.code) : '';
  const violations = formattedCode ? detectForbiddenRustConcepts(formattedCode) : [];
  const rawChoices = Array.isArray(rawObj.choices) ? rawObj.choices : [];
  const choices: PredictChoice[] = rawChoices
    .slice(0, 4)
    .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
    .map((c, idx) => ({
      id: typeof c.id === 'string' && c.id.trim() ? c.id.trim() : ['a', 'b', 'c', 'd'][idx],
      label: typeof c.label === 'string' ? c.label.trim() : `Option ${idx + 1}`,
      category: normalizeOutcomeCategory(c.category),
    }));

  if (!formattedCode || violations.length > 0 || choices.length < 3) {
    return null;
  }

  const declaredOutcome = normalizeOutcomeCategory(rawObj.expectedOutcome);
  const declaredCorrectId =
    typeof rawObj.correctChoiceId === 'string' &&
    choices.some((c) => c.id === rawObj.correctChoiceId)
      ? rawObj.correctChoiceId
      : choices[0].id;

  const specCitations = Array.isArray(rawObj.specCitations)
    ? rawObj.specCitations.filter(
        (s): s is string => typeof s === 'string' && s.trim().length > 0
      )
    : lesson.sections;

  const resolvedSkill: Exclude<DrillSkillFocus, 'auto'> =
    drillConfig.skillFocus !== 'auto'
      ? drillConfig.skillFocus
      : drillConfig.lessonIds.length > 1
        ? 'compound-nesting'
        : lesson.id === 1
          ? 'mutability-shadowing'
          : lesson.id === 2 || lesson.id === 6
            ? 'numeric-overflow-casts'
            : lesson.id === 3
              ? 'unicode-scalars'
              : lesson.id === 4
                ? 'tuple-shape-unit'
                : lesson.id === 5
                  ? 'array-types-bounds'
                  : lesson.id >= 9
                    ? 'ieee754-formats-bits'
                    : 'operators-precedence-logic';

  return {
    id: `ai-pred-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title:
      typeof rawObj.title === 'string' && rawObj.title.trim()
        ? rawObj.title.trim()
        : 'Predict rustc Behavior',
    lessons: drillConfig.lessonIds,
    skillFocus: resolvedSkill,
    difficulty: drillConfig.difficulty,
    specRefs: specCitations.length > 0 ? specCitations : lesson.sections,
    code: formattedCode,
    prompt:
      typeof rawObj.prompt === 'string' && rawObj.prompt.trim()
        ? rawObj.prompt.trim()
        : 'What happens when rustc compiles and runs this snippet?',
    choices,
    correctChoiceId: declaredCorrectId,
    expectedOutcome: declaredOutcome,
    explanation: typeof rawObj.explanation === 'string' ? rawObj.explanation.trim() : '',
    propertyTakeaway:
      typeof rawObj.propertyTakeaway === 'string' ? rawObj.propertyTakeaway.trim() : '',
    compilerVerified: false,
    source: 'ai',
  };
}
