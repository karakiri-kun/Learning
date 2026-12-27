import { createRepoSnapshot, type RepoSnapshot } from './repoSnapshot.ts';
import { renderToStaticMarkup } from 'react-dom/server';
import { COURSE_CATALOG } from '../../src/data/courseCatalog.ts';
import {
  ALL_MATH_MODULES,
  getMathCourseSpec,
  MATH_COURSE_IDS,
} from '../../src/data/courses/mathCourses.ts';
import { MATH_CRAM_PACK_LIST } from '../../src/data/courses/mathCramPacks.ts';
import { MATH_TOPIC_INTUITION_BY_MODULE } from '../../src/utils/math/mathTopicIntuition.ts';
import {
  renderTopicSpecimenSvg,
  resolveTopicSpecimenKey,
} from '../../src/components/math/topicSpecimenSvgs.tsx';
import {
  ALL_PROCEDURAL_CONCEPT_FAMILIES,
  getModuleConceptFamilies,
  getStageConceptFamilies,
} from '../../src/utils/math/cramGenerators/index.ts';
import { getProceduralFamiliesForLabItem } from '../../src/utils/math/proceduralCourseAdapter.ts';
import { buildProceduralBlitzDeck } from '../../src/utils/math/proceduralBlitzGenerator.ts';
import { buildPerCourseProgressDocs } from '../../src/utils/cloudSyncLocalStore.ts';
import { backfillFsrsDeckFromProgress } from '../../src/utils/fsrs/fsrsGradeMapper.ts';
import { computeCalibrationMatrix } from '../../src/utils/fsrs/fsrsCalibrationMatrix.ts';
import { buildPersonalizedCribSheet } from '../../src/utils/fsrs/fsrsCribSheet.ts';
import { buildCourseStudyUnits } from '../../src/utils/planner/coursePlannerAdapter.ts';
import { DEFAULT_MASTERY_STATS } from '../../src/utils/masteryEngine.ts';
import { resolveBentoColumnSpans } from '../../src/utils/ui/adaptiveShellState.ts';
import { CONCEPT_SEQUENCE_REGISTRY } from '../../src/data/courses/conceptSequenceRegistry.ts';
import { LAB_MISSION_REGISTRY } from '../../src/components/math/labMissionRegistry.ts';
import { getFoundationChaptersForModule } from '../../src/components/math/foundationLabRegistry.tsx';
import { getModuleInitialPresetId } from '../../src/components/math/mathLessonFlow.ts';
import { decodeIeee754Bits, IEEE754_PRESETS } from '../../src/utils/visualizers/ieee754Bits.ts';
import { generateProceduralRustDrill } from '../../src/utils/rust/proceduralRustEngine.ts';
import type { MathCourseProgress } from '../../src/types/course.ts';
import { auditDistractorQuality } from './distractorQualityGuard.ts';
import { auditConceptBudgetAndDag } from './conceptBudgetGuard.ts';
import { auditHeadlineAndInlineMath } from './headlineAndMathGuard.ts';

function verifyZeroOrphanRows(spans: readonly number[], label: string, issues: string[]): void {
  let rowSum = 0;
  for (const span of spans) {
    if (span !== 2 && span !== 3 && span !== 6) {
      issues.push(`${label}: invalid bento span ${span} (expected 2, 3, or 6).`);
      return;
    }
    rowSum += span;
    if (rowSum === 6) {
      rowSum = 0;
    } else if (rowSum > 6) {
      issues.push(`${label}: bento row overflowed 6 columns (${spans.join(',')}).`);
      return;
    }
  }
  if (rowSum !== 0) {
    issues.push(`${label}: bento grid leaves an orphan row summing to ${rowSum}/6 (${spans.join(',')}).`);
  }
}

function auditTopicSpecimenUniqueness(issues: string[]): void {
  const defaultProbPdfSvg = renderToStaticMarkup(renderTopicSpecimenSvg('continuous-curves'));

  for (const courseId of MATH_COURSE_IDS) {
    const spec = getMathCourseSpec(courseId);
    const seenKeys = new Map<string, string>();
    const seenSvgs = new Map<string, string>();
    for (const mod of spec.modules) {
      const key = resolveTopicSpecimenKey(mod.visualizerKind, mod.id);
      if (seenKeys.has(key)) {
        issues.push(
          `Topic specimen key collision in "${courseId}": "${key}" shared by ${seenKeys.get(key)} and ${mod.id}.`
        );
      } else {
        seenKeys.set(key, mod.id);
      }

      const svg = renderToStaticMarkup(renderTopicSpecimenSvg(mod.visualizerKind, mod.id));
      if (seenSvgs.has(svg)) {
        issues.push(
          `Duplicate rendered topic SVG banner in "${courseId}": ${seenSvgs.get(svg)} and ${mod.id} render identical markup.`
        );
      } else {
        seenSvgs.set(svg, mod.id);
      }

      if (courseId !== 'probability' && svg === defaultProbPdfSvg) {
        issues.push(
          `Topic "${mod.id}" in "${courseId}" silently fell back to ProbabilityPdfSvg.`
        );
      }
    }
  }
}

function auditProceduralAndBlitzCoverage(issues: string[]): void {
  const familyCourseById = new Map(
    ALL_PROCEDURAL_CONCEPT_FAMILIES.map((f) => [f.conceptId, f.courseId] as const)
  );

  for (const mod of ALL_MATH_MODULES) {
    if (getModuleConceptFamilies(mod.id).length < 1) {
      issues.push(`Module "${mod.id}" has 0 same-module procedural concept families.`);
    }
    if (getProceduralFamiliesForLabItem(mod.id, mod.problems[0]?.id).length < 1) {
      issues.push(`getProceduralFamiliesForLabItem("${mod.id}") returned 0 families.`);
    }
    if (!MATH_TOPIC_INTUITION_BY_MODULE[mod.id]) {
      issues.push(`Module "${mod.id}" is missing a curated entry in MATH_TOPIC_INTUITION_BY_MODULE.`);
    }
  }

  for (const pack of MATH_CRAM_PACK_LIST) {
    for (const stage of pack.stages) {
      const stageFams = getStageConceptFamilies(stage.id);
      if (stageFams.length < 2) {
        issues.push(
          `Cram stage "${stage.id}" (${pack.courseId}) has only ${stageFams.length} procedural concept families (expected >= 2).`
        );
      }
    }
  }

  for (const courseId of MATH_COURSE_IDS) {
    const deck = buildProceduralBlitzDeck({ courseId, seed: 42, count: 6 });
    if (deck.length < 6) {
      issues.push(`buildProceduralBlitzDeck("${courseId}") returned only ${deck.length} cards (expected 6).`);
    }
    for (const card of deck) {
      const owner = familyCourseById.get(card.conceptId);
      if (owner !== courseId) {
        issues.push(
          `Quick-ID Blitz for "${courseId}" fell back to concept "${card.conceptId}" owned by "${owner ?? 'unknown'}".`
        );
        break;
      }
    }
  }
}

function auditRoundTripSyncFsrsPlannerParity(issues: string[]): void {
  const nowMs = Date.now();
  for (const courseId of MATH_COURSE_IDS) {
    const spec = getMathCourseSpec(courseId);
    const firstMod = spec.modules[0];
    const firstProbId = firstMod?.problems[0]?.id;
    if (!firstMod || !firstProbId) {
      issues.push(`Course "${courseId}" has no first module or problem.`);
      continue;
    }

    const syntheticProgress: MathCourseProgress = {
      activeModuleId: firstMod.id,
      completedProblemIds: [firstProbId],
      passedTrapIds: [],
      attemptsByItemId: { [firstProbId]: 2 },
      masteryTierByItemId: { [firstProbId]: 'assisted' },
      confidenceByItemId: { [firstProbId]: 'solid' },
    };
    const mathProgressByCourse = { [courseId]: syntheticProgress };

    const docs = buildPerCourseProgressDocs({
      activeLessonId: 1,
      completedTaskIds: [],
      masteryStats: DEFAULT_MASTERY_STATS,
      mathProgressByCourse,
    });
    if (!docs.some((d) => d.courseId === courseId && d.completedItemIds.includes(firstProbId))) {
      issues.push(`buildPerCourseProgressDocs silently dropped course "${courseId}".`);
    }

    const deck = backfillFsrsDeckFromProgress({}, { mathProgressByCourse }, nowMs);
    if (!deck[`${courseId}:${firstProbId}`]) {
      issues.push(`backfillFsrsDeckFromProgress silently skipped course "${courseId}".`);
    }

    const cal = computeCalibrationMatrix({ deck, mathProgressByCourse, nowMs });
    if (!cal.illusionItems.some((item) => item.courseId === courseId)) {
      issues.push(`computeCalibrationMatrix silently skipped course "${courseId}".`);
    }

    const crib = buildPersonalizedCribSheet({ deck, mathProgressByCourse, courseFilter: courseId, nowMs });
    if (!crib.sections.some((sec) => sec.courseId === courseId)) {
      issues.push(`buildPersonalizedCribSheet silently skipped course "${courseId}".`);
    }

    const stdUnits = buildCourseStudyUnits({
      courseId,
      focusBlockMinutes: 30,
      rustLessons: [],
      completedLessons: [],
      completedTaskIds: [],
      staleTaskIds: [],
      mathProgressByCourse,
      cramMode: false,
    });
    const cramUnits = buildCourseStudyUnits({
      courseId,
      focusBlockMinutes: 30,
      rustLessons: [],
      completedLessons: [],
      completedTaskIds: [],
      staleTaskIds: [],
      mathProgressByCourse,
      cramMode: true,
    });
    if (stdUnits.length === 0 || !stdUnits.every((u) => u.courseId === courseId)) {
      issues.push(`buildCourseStudyUnits(cramMode=false) failed parity for "${courseId}".`);
    }
    if (cramUnits.length === 0 || !cramUnits.every((u) => u.courseId === courseId)) {
      issues.push(`buildCourseStudyUnits(cramMode=true) failed parity for "${courseId}".`);
    }
  }
}

function auditHomeBentoSymmetry(snapshot: RepoSnapshot, issues: string[]): void {
  const bentoFile = snapshot.getFile('src/components/home/HomeCourseBentoGrid.tsx');
  if (bentoFile) {
    const src = bentoFile.content;
    if (src.includes('isFiveCardBento') || src.includes('courses.length === 5')) {
      issues.push('HomeCourseBentoGrid.tsx must use a uniform responsive 3/4-column grid instead of hardcoded 5-card branches.');
    }
    if (src.includes('md:col-span-6')) {
      issues.push('HomeCourseBentoGrid.tsx must not stretch a single enrolled course across 6 columns (md:col-span-6).');
    }
    if (!src.includes('lg:grid-cols-3') || !src.includes('lg:grid-cols-4')) {
      issues.push('HomeCourseBentoGrid.tsx must support balanced responsive 3-column (lg:grid-cols-3) and 4-column (lg:grid-cols-4) grids.');
    }
  }
  const activeCount = COURSE_CATALOG.length;
  verifyZeroOrphanRows(resolveBentoColumnSpans(activeCount), `Bento spans (${activeCount} items)`, issues);
  if (activeCount > 1) {
    verifyZeroOrphanRows(
      resolveBentoColumnSpans(activeCount - 1),
      `Bento spans returning (${activeCount - 1} items)`,
      issues
    );
  }
}

function auditPedagogicalProgressionGuards(issues: string[]): void {
  const validModuleIds = new Set(ALL_MATH_MODULES.map((m) => m.id));

  for (const seq of CONCEPT_SEQUENCE_REGISTRY) {
    if (!validModuleIds.has(seq.moduleId)) {
      issues.push(`CONCEPT_SEQUENCE_REGISTRY entry "${seq.shortLabel}" targets unknown moduleId "${seq.moduleId}".`);
    }
    if (/\bBridge\b/i.test(seq.shortLabel)) {
      issues.push(`CONCEPT_SEQUENCE_REGISTRY "${seq.moduleId}" shortLabel leaks "Bridge" jargon: "${seq.shortLabel}".`);
    }
    for (const stage of seq.stages) {
      if (
        !stage.headline.trim() ||
        !stage.subtitle.trim() ||
        !stage.prompt.trim() ||
        !stage.ahaText.trim()
      ) {
        issues.push(
          `CONCEPT_SEQUENCE_REGISTRY "${seq.moduleId}" stage "${stage.id}" must have non-empty headline, subtitle, prompt, and ahaText.`
        );
      }
    }
  }

  for (const mission of LAB_MISSION_REGISTRY) {
    if (!validModuleIds.has(mission.moduleId)) {
      issues.push(`LAB_MISSION_REGISTRY entry "${mission.id}" targets unknown moduleId "${mission.moduleId}".`);
    }
  }

  // IEEE 754 progression invariants
  const ieeeM1FoundIds = getFoundationChaptersForModule('ieee-m1').map((c) => c.id);
  if (!ieeeM1FoundIds.includes('found-sci2')) {
    issues.push('ieee-m1 must include the "found-sci2" Scientific Notation & Bias bridge chapter before HeroIeee754Stage.');
  }
  const ieeeM3PresetId = getModuleInitialPresetId('ieee-m3');
  const ieeeM3Preset = IEEE754_PRESETS.find((p) => p.id === ieeeM3PresetId);
  if (ieeeM3Preset && decodeIeee754Bits(ieeeM3Preset.bits32, 'f32').classification === 'Subnormal') {
    issues.push('ieee-m3 initial preset must not already be Subnormal (would pre-solve Mission 1 on load).');
  }

  // Intuition drift guard (la-m5 teaches Linear Maps/Jacobian/Redox, not QR back-substitution)
  const laM5Core = MATH_TOPIC_INTUITION_BY_MODULE['la-m5']?.coreIdea ?? '';
  if (/QR factorization|back-substitution/i.test(laM5Core)) {
    issues.push('la-m5 intuition drifted into QR factorization (belongs in la-m7).');
  }

  // Rust L7 concept-ordering guard (L7 teaches comparisons, not / or % arithmetic division)
  for (const kcOrdinal of [1, 2, 3] as const) {
    const drill = generateProceduralRustDrill({
      lessonId: 7,
      microSkillId: `7.${kcOrdinal}`,
      mode: 'fix-bug',
      seed: 42 + kcOrdinal,
    });
    if (/\bQuotient\b|\bRemainder\b|%\s*\d/.test(`${drill.title} ${drill.starterCode}`)) {
      issues.push(`Rust Lesson 7 procedural drill (${drill.title}) drifted into untaught / or % arithmetic.`);
    }
  }
}

export function auditCourseParityGuards(
  repoRoot: string,
  snapshot?: RepoSnapshot
): string[] {
  const snap = snapshot ?? createRepoSnapshot(repoRoot);
  const issues: string[] = [];
  auditTopicSpecimenUniqueness(issues);
  auditProceduralAndBlitzCoverage(issues);
  auditRoundTripSyncFsrsPlannerParity(issues);
  auditHomeBentoSymmetry(snap, issues);
  auditPedagogicalProgressionGuards(issues);
  auditDistractorQuality(issues);
  auditConceptBudgetAndDag(issues);
  auditHeadlineAndInlineMath(issues);
  return issues;
}
