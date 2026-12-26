import { VALID_LESSON_META_ID_SET as VALID_LESSON_IDS } from '../../data/lessonMetaIndex.ts';
import { formatRustCode } from '../rustFormatter.ts';
import { detectForbiddenRustConcepts, sanitizeUntrustedRuleText } from '../specGuard.ts';
import type {
  DrillDifficulty,
  DrillSkillFocus,
  PredictChoice,
  PredictOutcomeCategory,
  PredictQuestion,
} from '../../types/workbench.ts';
import {
  DIFFICULTY_TIER_KEYS,
  NON_AUTO_SKILL_KEYS,
  resolveDrillSkillFocus,
} from './masteryModel.ts';

export const AI_PREDICT_QUESTIONS_STORAGE_KEY = 'rbw.aiPredictQuestions.v1';
export const MAX_STORED_AI_PREDICT_QUESTIONS = 24;

const VALID_OUTCOME_CATEGORIES = new Set<PredictOutcomeCategory>([
  'compiles',
  'compile-error',
  'runtime-panic',
]);
const VALID_NON_AUTO_SKILLS = new Set<Exclude<DrillSkillFocus, 'auto'>>(NON_AUTO_SKILL_KEYS);
const VALID_DIFFICULTIES = new Set<DrillDifficulty>(DIFFICULTY_TIER_KEYS);

/**
 * Validates, formats, and deduplicates persisted AI Predict-rustc questions from localStorage or backups.
 * Guarantees every snippet passes `detectForbiddenRustConcepts` and fits our compact line-width budget.
 */
export function sanitizeStoredAiPredictQuestions(raw: unknown): PredictQuestion[] {
  if (!Array.isArray(raw)) return [];
  const seenIds = new Set<string>();
  const seenTitles = new Set<string>();
  const cleaned: PredictQuestion[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const rec = item as Record<string, unknown>;
    const id = typeof rec.id === 'string' ? rec.id.trim().slice(0, 64) : '';
    const title =
      typeof rec.title === 'string' ? sanitizeUntrustedRuleText(rec.title, 140) : '';
    if (!id || !title) continue;
    const normTitle = title.toLowerCase();
    if (seenIds.has(id) || seenTitles.has(normTitle)) continue;

    const rawCode = typeof rec.code === 'string' ? rec.code.trim() : '';
    if (!rawCode || !rawCode.includes('fn main')) continue;
    if (detectForbiddenRustConcepts(rawCode).length > 0) continue;
    const code = formatRustCode(rawCode);

    const lessons = Array.isArray(rec.lessons)
      ? [
          ...new Set(
            rec.lessons.filter(
              (n): n is number => typeof n === 'number' && VALID_LESSON_IDS.has(n)
            )
          ),
        ].slice(0, 4)
      : [];
    if (lessons.length === 0) continue;

    const skillFocus = VALID_NON_AUTO_SKILLS.has(
      rec.skillFocus as Exclude<DrillSkillFocus, 'auto'>
    )
      ? (rec.skillFocus as Exclude<DrillSkillFocus, 'auto'>)
      : resolveDrillSkillFocus({ lessonIds: lessons, skillFocus: 'auto' });

    const difficulty = VALID_DIFFICULTIES.has(rec.difficulty as DrillDifficulty)
      ? (rec.difficulty as DrillDifficulty)
      : 'edge-case';

    const expectedOutcome = VALID_OUTCOME_CATEGORIES.has(
      rec.expectedOutcome as PredictOutcomeCategory
    )
      ? (rec.expectedOutcome as PredictOutcomeCategory)
      : 'compiles';

    if (!Array.isArray(rec.choices) || rec.choices.length < 3 || rec.choices.length > 4) {
      continue;
    }

    const choices: PredictChoice[] = [];
    for (const c of rec.choices) {
      if (!c || typeof c !== 'object' || Array.isArray(c)) continue;
      const cRec = c as Record<string, unknown>;
      const cId = typeof cRec.id === 'string' ? cRec.id.trim().toUpperCase().slice(0, 4) : '';
      const cLabel =
        typeof cRec.label === 'string' ? sanitizeUntrustedRuleText(cRec.label, 220) : '';
      const cCat = VALID_OUTCOME_CATEGORIES.has(cRec.category as PredictOutcomeCategory)
        ? (cRec.category as PredictOutcomeCategory)
        : null;
      if (!cId || !cLabel || !cCat) continue;
      choices.push({ id: cId, label: cLabel, category: cCat });
    }
    if (choices.length < 3) continue;

    const rawCorrectId =
      typeof rec.correctChoiceId === 'string'
        ? rec.correctChoiceId.trim().toUpperCase()
        : '';
    const correctChoice =
      choices.find((c) => c.id === rawCorrectId) ??
      choices.find((c) => c.category === expectedOutcome) ??
      choices[0];

    const prompt =
      typeof rec.prompt === 'string' && rec.prompt.trim()
        ? sanitizeUntrustedRuleText(rec.prompt, 320)
        : 'What happens when rustc compiles and runs this program?';
    const explanation =
      typeof rec.explanation === 'string' && rec.explanation.trim()
        ? sanitizeUntrustedRuleText(rec.explanation, 900)
        : '';
    const propertyTakeaway =
      typeof rec.propertyTakeaway === 'string' && rec.propertyTakeaway.trim()
        ? sanitizeUntrustedRuleText(rec.propertyTakeaway, 260)
        : '';
    if (!explanation || !propertyTakeaway) continue;

    const specRefs = Array.isArray(rec.specRefs)
      ? rec.specRefs
          .filter((s): s is string => typeof s === 'string')
          .map((s) => sanitizeUntrustedRuleText(s, 36))
          .filter(Boolean)
          .slice(0, 4)
      : ['§8.2'];

    seenIds.add(id);
    seenTitles.add(normTitle);
    cleaned.push({
      id,
      title,
      lessons,
      skillFocus,
      difficulty,
      specRefs: specRefs.length > 0 ? specRefs : ['§8.2'],
      code,
      prompt,
      choices,
      correctChoiceId: correctChoice.id,
      expectedOutcome: correctChoice.category,
      explanation,
      propertyTakeaway,
      compilerVerified: rec.compilerVerified !== false,
      source: 'ai',
    });
  }

  return cleaned.slice(0, MAX_STORED_AI_PREDICT_QUESTIONS);
}

export function loadStoredAiPredictQuestions(): PredictQuestion[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(AI_PREDICT_QUESTIONS_STORAGE_KEY);
    if (!raw) return [];
    return sanitizeStoredAiPredictQuestions(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function persistAiPredictQuestions(questions: readonly PredictQuestion[]): void {
  if (typeof window === 'undefined') return;
  try {
    const clean = sanitizeStoredAiPredictQuestions(questions);
    if (clean.length === 0) {
      window.localStorage.removeItem(AI_PREDICT_QUESTIONS_STORAGE_KEY);
    } else {
      window.localStorage.setItem(AI_PREDICT_QUESTIONS_STORAGE_KEY, JSON.stringify(clean));
    }
  } catch {
    // ignore storage quota errors
  }
}
