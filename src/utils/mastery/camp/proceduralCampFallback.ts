import type {
  CampExactRecallChallenge,
  CampInteractiveChallenge,
  CampVerdictChallenge,
} from '../../../data/mastery/campChallengeBank.ts';
import type { TutorResponse } from '../../../types/workbench.ts';
import {
  generateProceduralRustDrill,
  generateProceduralRustPredictQuestion,
} from '../../rust/proceduralRustEngine.ts';
import { buildRustTraceForLesson } from '../../rust/proceduralRustTraces.ts';
import type { CampRoundPlan } from './campTypes.ts';

/**
 * Generates an instant 0ms procedural Training Camp interactive fallback
 * (`verdict-blitz` or `exact-recall`) when curated challenges for a nuance are
 * already exhausted or when the AI endpoint times out offline.
 */
export function buildProceduralCampInteractiveFallback(params: {
  roundPlan: CampRoundPlan;
  seed: number;
}): CampInteractiveChallenge | null {
  const { roundPlan, seed } = params;
  const lessonId = roundPlan.drillConfig.lessonIds[0] ?? roundPlan.nuance.lessons[0] ?? 1;
  const microSkillId = roundPlan.drillConfig.microSkillId;

  if (roundPlan.kind === 'verdict-blitz') {
    const q = generateProceduralRustPredictQuestion({
      lessonId,
      microSkillId,
      seed,
    });
    const correctChoice = q.choices.find((c) => c.id === q.correctChoiceId) ?? q.choices[0];
    const challenge: CampVerdictChallenge = {
      id: `proc-camp-vb-l${lessonId}-${seed}`,
      format: 'verdict-blitz',
      nuanceId: roundPlan.nuanceId,
      title: q.title,
      lessons: [lessonId],
      skillFocus: roundPlan.nuance.skillFocus,
      difficulty: roundPlan.drillConfig.difficulty,
      specRefs: q.specRefs,
      code: q.code,
      prompt: q.prompt,
      explanation: q.explanation,
      propertyTakeaway: q.propertyTakeaway,
      microSkillId: q.microSkillId ?? microSkillId,
      expectedOutcome: correctChoice.category,
      observedOutput: correctChoice.label,
      source: 'ai',
      compilerVerified: true,
    };
    return challenge;
  }

  if (roundPlan.kind === 'exact-recall') {
    const trace = buildRustTraceForLesson(lessonId, seed);
    if (trace.expectedVerdict === 'compiles' && trace.stdoutOrError.trim().length > 0) {
      const challenge: CampExactRecallChallenge = {
        id: `proc-camp-er-l${lessonId}-${seed}`,
        format: 'exact-recall',
        nuanceId: roundPlan.nuanceId,
        title: `Procedural Recall: ${trace.title}`,
        lessons: [lessonId],
        skillFocus: roundPlan.nuance.skillFocus,
        difficulty: roundPlan.drillConfig.difficulty,
        specRefs: roundPlan.nuance.specRefs,
        code: trace.code,
        prompt: 'Type the exact stdout printed by this Rust program (no quotes).',
        explanation: trace.traceSteps.join(' '),
        propertyTakeaway: trace.takeaway,
        microSkillId,
        expectedStdout: trace.stdoutOrError.trim(),
        formatHint: 'Exact single-line stdout output',
        source: 'ai',
        compilerVerified: true,
      };
      return challenge;
    }
  }

  return null;
}

/**
 * Generates an instant 0ms procedural coding drill fallback for Training Camp
 * (`bug-surgery` -> `fix-bug`, `write-scratch` -> `scratch-challenge`) when
 * curated coding drills have already been seen or offline.
 */
export function buildProceduralCampCodingFallback(params: {
  roundPlan: CampRoundPlan;
  mode: 'scratch-challenge' | 'fix-bug';
  seed: number;
}): TutorResponse {
  const { roundPlan, mode, seed } = params;
  const lessonId = roundPlan.drillConfig.lessonIds[0] ?? roundPlan.nuance.lessons[0] ?? 1;
  return generateProceduralRustDrill({
    lessonId,
    mode,
    microSkillId: roundPlan.drillConfig.microSkillId,
    seed,
  });
}
