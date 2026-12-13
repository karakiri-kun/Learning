import fs from 'node:fs';
import path from 'node:path';
import {
  COURSE_CATALOG,
  getMathPlannerModules,
  hasMathCramPack,
} from '../../src/data/courseCatalog.ts';
import { MATH_COURSE_IDS, getMathCourseSpec } from '../../src/data/courses/mathCourses.ts';
import { MATH_CRAM_PACK_LIST, getMathCramPack } from '../../src/data/courses/mathCramPacks.ts';
import { MATH_TOPIC_INTUITION_BY_MODULE } from '../../src/data/courses/mathTopicIntuitionData.ts';
import { COURSE_RELEASE_MANIFEST } from '../../src/utils/governance/releaseManifest.ts';
import { getLocalizedCourseText } from '../../src/utils/i18n.ts';
import {
  BINARY_FOUNDATION_MISSIONS,
  FRACTION_FOUNDATION_MISSIONS,
  HEX_FOUNDATION_MISSIONS,
  decodeBinaryFraction,
  decodeHexByte,
  decodeUint8Binary,
  type FoundationMission,
} from '../../src/utils/math/foundationsEngine.ts';
import {
  LA_COMBINE_MISSIONS,
  PROB_CHANCE_MISSIONS,
  PROB_COMBINE_MISSIONS,
  SNS_SHIFT_MISSIONS,
} from '../../src/utils/math/courseFoundationLabs.ts';
import {
  generateEndlessBinaryMission,
  generateEndlessFractionMission,
  generateEndlessHexMission,
  generateEndlessLaCombineMission,
  generateEndlessProbChanceMission,
  generateEndlessSnsShiftMission,
} from '../../src/utils/math/endlessFoundationTargets.ts';

const RAW_BOLD_PATTERN = /\*\*[^*\n]+\*\*/;

function checkPlainTextNoBold(label: string, text: string, issues: string[]): void {
  if (RAW_BOLD_PATTERN.test(text)) {
    issues.push(`Plain-text field "${label}" contains raw **markdown** bold syntax: ${text.slice(0, 90)}`);
  }
}

function auditBinaryAndFractionMathInvariants(repoRoot: string, issues: string[]): void {
  for (const sample of [0, 1, 5, 13, 42, 127, 128, 170, 255]) {
    const decoded = decodeUint8Binary(sample);
    if (decoded.bits.length !== 8) {
      issues.push(`decodeUint8Binary(${sample}) returned ${decoded.bits.length} bits (expected 8).`);
      continue;
    }
    let activeSum = 0;
    for (let i = 0; i < 8; i += 1) {
      const bit = decoded.bits[i];
      const expectedExp = 7 - i;
      if (bit.exponent !== expectedExp) {
        issues.push(
          `decodeUint8Binary(${sample}) bit[${i}].exponent=${bit.exponent} (expected ${expectedExp}).`
        );
      }
      if (2 ** bit.exponent !== bit.weight) {
        issues.push(
          `decodeUint8Binary(${sample}) bit[${i}] violates 2^exponent === weight (2^${bit.exponent} !== ${bit.weight}).`
        );
      }
      if (bit.value === 1) activeSum += bit.weight;
    }
    if (activeSum !== sample) {
      issues.push(`decodeUint8Binary(${sample}) active weights sum to ${activeSum} (expected ${sample}).`);
    }
  }

  for (const mask of [0, 0b100000, 0b110000, 0b000110, 0b101010, 0b111111]) {
    const decoded = decodeBinaryFraction(mask);
    if (decoded.bits.length !== 6) {
      issues.push(`decodeBinaryFraction(${mask}) returned ${decoded.bits.length} bits (expected 6).`);
      continue;
    }
    let activeSum = 0;
    for (let i = 0; i < 6; i += 1) {
      const bit = decoded.bits[i];
      const expectedExp = -(i + 1);
      if (bit.exponent !== expectedExp) {
        issues.push(
          `decodeBinaryFraction(${mask}) bit[${i}].exponent=${bit.exponent} (expected ${expectedExp}).`
        );
      }
      if (Math.abs(2 ** bit.exponent - bit.decimalValue) > 1e-12) {
        issues.push(
          `decodeBinaryFraction(${mask}) bit[${i}] violates 2^exponent === decimalValue (2^${bit.exponent} !== ${bit.decimalValue}).`
        );
      }
      if (Math.abs(1 / bit.denominator - bit.decimalValue) > 1e-12) {
        issues.push(
          `decodeBinaryFraction(${mask}) bit[${i}] violates 1/denominator === decimalValue.`
        );
      }
      if (bit.value === 1) activeSum += bit.decimalValue;
    }
    if (Math.abs(activeSum - decoded.value) > 1e-12) {
      issues.push(`decodeBinaryFraction(${mask}) sum mismatch: ${activeSum} vs ${decoded.value}.`);
    }
  }

  for (const byteSample of [0x00, 0x0a, 0x4c, 0xff]) {
    const hex = decodeHexByte(byteSample);
    if (hex.high.value * 16 + hex.low.value !== byteSample) {
      issues.push(`decodeHexByte(${byteSample}) nibble sum mismatch.`);
    }
  }

  const mathComponentsDir = path.join(repoRoot, 'src', 'components', 'math');
  if (fs.existsSync(mathComponentsDir)) {
    const files = fs
      .readdirSync(mathComponentsDir)
      .filter((name) => name.endsWith('FoundationsLab.tsx'));
    for (const fileName of files) {
      const content = fs.readFileSync(path.join(mathComponentsDir, fileName), 'utf8');
      if (/<sup>[^<]*(?:7\s*-\s*bit\.index|bit\.index\s*\+\s*1)[^<]*<\/sup>/.test(content)) {
        issues.push(
          `${fileName} computes bit exponent inline inside <sup> instead of using canonical bit.exponent.`
        );
      }
    }
  }
}

function auditCuratedMissionList<T>(
  listName: string,
  missions: readonly FoundationMission<T>[],
  initialValue: T,
  issues: string[]
): void {
  if (missions.length === 0) {
    issues.push(`${listName} must contain at least one curated mission.`);
    return;
  }
  for (const m of missions) {
    if (!m.prompt.trim()) issues.push(`${listName}[${m.id}] has empty prompt.`);
    if (!m.ahaText.trim()) issues.push(`${listName}[${m.id}] has empty ahaText.`);
    checkPlainTextNoBold(`${listName}[${m.id}].prompt`, m.prompt, issues);
    checkPlainTextNoBold(`${listName}[${m.id}].ahaText`, m.ahaText, issues);
    if (!m.check(m.revealValue)) {
      issues.push(`${listName}[${m.id}] revealValue fails its own check().`);
    }
    if (m.check(initialValue)) {
      issues.push(`${listName}[${m.id}] is already solved by the lab initialValue.`);
    }
  }
}

function auditFoundationMissions(issues: string[]): void {
  auditCuratedMissionList('BINARY_FOUNDATION_MISSIONS', BINARY_FOUNDATION_MISSIONS, 0, issues);
  auditCuratedMissionList('FRACTION_FOUNDATION_MISSIONS', FRACTION_FOUNDATION_MISSIONS, 0, issues);
  auditCuratedMissionList('HEX_FOUNDATION_MISSIONS', HEX_FOUNDATION_MISSIONS, 0, issues);
  auditCuratedMissionList('PROB_CHANCE_MISSIONS', PROB_CHANCE_MISSIONS, 3, issues);
  auditCuratedMissionList(
    'PROB_COMBINE_MISSIONS',
    PROB_COMBINE_MISSIONS,
    { filterMode: 'overview' as const, overlapCount: 3 },
    issues
  );
  auditCuratedMissionList('LA_COMBINE_MISSIONS', LA_COMBINE_MISSIONS, { a: 1, b: 0 }, issues);
  auditCuratedMissionList(
    'SNS_SHIFT_MISSIONS',
    SNS_SHIFT_MISSIONS,
    { shift: 0, reversed: false },
    issues
  );

  const endlessChecks: Array<{
    name: string;
    run: (seed: number) => {
      prompt: string;
      ahaText: string;
      revealValue: unknown;
      check: (v: never) => boolean;
    };
  }> = [
    { name: 'generateEndlessBinaryMission', run: generateEndlessBinaryMission },
    { name: 'generateEndlessFractionMission', run: generateEndlessFractionMission },
    { name: 'generateEndlessHexMission', run: generateEndlessHexMission },
    { name: 'generateEndlessProbChanceMission', run: generateEndlessProbChanceMission },
    { name: 'generateEndlessLaCombineMission', run: generateEndlessLaCombineMission },
    { name: 'generateEndlessSnsShiftMission', run: generateEndlessSnsShiftMission },
  ];

  for (const gen of endlessChecks) {
    for (let seed = 1; seed <= 30; seed += 1) {
      const m = gen.run(seed);
      if (!m.prompt.trim() || !m.ahaText.trim()) {
        issues.push(`${gen.name}(${seed}) returned empty prompt or ahaText.`);
      }
      checkPlainTextNoBold(`${gen.name}(${seed}).prompt`, m.prompt, issues);
      checkPlainTextNoBold(`${gen.name}(${seed}).ahaText`, m.ahaText, issues);
      if (!m.check(m.revealValue as never)) {
        issues.push(`${gen.name}(${seed}) revealValue fails its own check().`);
      }
    }
  }
}

function auditCourseRegistryAndParity(repoRoot: string, issues: string[]): void {
  const homeDashboardPath = path.join(repoRoot, 'src', 'components', 'home', 'HomeDashboardView.tsx');
  const specimenArtPath = path.join(repoRoot, 'src', 'components', 'home', 'CourseSpecimenArt.tsx');
  const homeDashboardSource = fs.existsSync(homeDashboardPath)
    ? fs.readFileSync(homeDashboardPath, 'utf8')
    : '';
  const specimenArtSource = fs.existsSync(specimenArtPath)
    ? fs.readFileSync(specimenArtPath, 'utf8')
    : '';

  for (const course of COURSE_CATALOG) {
    const idLocalized = getLocalizedCourseText(course, 'id');
    if (!idLocalized.title.trim() || !idLocalized.shortTitle.trim() || !idLocalized.subtitle.trim()) {
      issues.push(`Course "${course.id}" is missing Indonesian localization in src/utils/i18n.ts.`);
    }
    if (!COURSE_RELEASE_MANIFEST[course.id]) {
      issues.push(`Course "${course.id}" is missing from COURSE_RELEASE_MANIFEST.`);
    }
    if (homeDashboardSource && !homeDashboardSource.includes(course.id)) {
      issues.push(`Course "${course.id}" is not mapped in HomeDashboardView.tsx.`);
    }
    if (specimenArtSource && !specimenArtSource.includes(`'${course.id}'`)) {
      issues.push(`Course "${course.id}" is missing a specimen card in CourseSpecimenArt.tsx.`);
    }
    if (hasMathCramPack(course.id)) {
      const pack = getMathCramPack(course.id);
      if (pack.courseId !== course.id) {
        issues.push(`hasMathCramPack("${course.id}") is true but getMathCramPack returned "${pack.courseId}".`);
      }
    }
  }

  for (const courseId of MATH_COURSE_IDS) {
    const plannerModules = getMathPlannerModules(courseId);
    const specModules = getMathCourseSpec(courseId).modules;
    if (plannerModules.length !== specModules.length) {
      issues.push(
        `Course "${courseId}" planner mirror has ${plannerModules.length} modules vs ${specModules.length} in MathCourseSpec.`
      );
      continue;
    }
    for (let i = 0; i < specModules.length; i += 1) {
      const pMod = plannerModules[i];
      const sMod = specModules[i];
      if (pMod.id !== sMod.id || pMod.number !== sMod.number) {
        issues.push(
          `Course "${courseId}" module[${i}] drift: planner=${pMod.id}(#${pMod.number}) vs spec=${sMod.id}(#${sMod.number}).`
        );
      }
      const specProblemIds = sMod.problems.map((p) => p.id);
      const specTrapIds = sMod.traps.map((t) => t.id);
      if (pMod.problemIds.join(',') !== specProblemIds.join(',')) {
        issues.push(`Course "${courseId}" module "${sMod.id}" problemIds drifted between courseCatalog and MathCourseSpec.`);
      }
      if (pMod.trapIds.join(',') !== specTrapIds.join(',')) {
        issues.push(`Course "${courseId}" module "${sMod.id}" trapIds drifted between courseCatalog and MathCourseSpec.`);
      }
    }
  }
}

function auditPlainTextMarkupLeaks(issues: string[]): void {
  for (const [moduleId, intuition] of Object.entries(MATH_TOPIC_INTUITION_BY_MODULE)) {
    checkPlainTextNoBold(`MATH_TOPIC_INTUITION[${moduleId}].coreIdea`, intuition.coreIdea, issues);
    checkPlainTextNoBold(`MATH_TOPIC_INTUITION[${moduleId}].visualPrompt`, intuition.visualPrompt, issues);
    checkPlainTextNoBold(`MATH_TOPIC_INTUITION[${moduleId}].workedRecipe.example`, intuition.workedRecipe.example, issues);
    checkPlainTextNoBold(`MATH_TOPIC_INTUITION[${moduleId}].workedRecipe.result`, intuition.workedRecipe.result, issues);
    for (const v of intuition.variables) {
      checkPlainTextNoBold(`MATH_TOPIC_INTUITION[${moduleId}].var[${v.symbol}]`, v.meaning, issues);
    }
  }

  for (const pack of MATH_CRAM_PACK_LIST) {
    for (const [stageId, lesson] of Object.entries(pack.guidedLessons)) {
      checkPlainTextNoBold(`cram[${pack.courseId}].stage[${stageId}].title`, lesson.title, issues);
      if (lesson.intuitionPrimer) {
        checkPlainTextNoBold(
          `cram[${pack.courseId}].stage[${stageId}].intuitionPrimer.coreIdea`,
          lesson.intuitionPrimer.coreIdea,
          issues
        );
        checkPlainTextNoBold(
          `cram[${pack.courseId}].stage[${stageId}].intuitionPrimer.sandboxGuide`,
          lesson.intuitionPrimer.sandboxGuide,
          issues
        );
      }
      checkPlainTextNoBold(
        `cram[${pack.courseId}].stage[${stageId}].predictPrompt`,
        lesson.predictPrompt,
        issues
      );
      checkPlainTextNoBold(
        `cram[${pack.courseId}].stage[${stageId}].intuitionReveal`,
        lesson.intuitionReveal,
        issues
      );
      for (const token of lesson.decoderTokens) {
        checkPlainTextNoBold(
          `cram[${pack.courseId}].stage[${stageId}].token[${token.symbol}].meaning`,
          token.meaning,
          issues
        );
        checkPlainTextNoBold(
          `cram[${pack.courseId}].stage[${stageId}].token[${token.symbol}].examTrap`,
          token.examTrap,
          issues
        );
      }
      checkPlainTextNoBold(
        `cram[${pack.courseId}].stage[${stageId}].fadedExample.scenario`,
        lesson.fadedExample.scenario,
        issues
      );
      checkPlainTextNoBold(
        `cram[${pack.courseId}].stage[${stageId}].fadedExample.explanation`,
        lesson.fadedExample.explanation,
        issues
      );
    }
  }
}

export function auditCourseAndFoundationInvariants(repoRoot: string): string[] {
  const issues: string[] = [];
  auditBinaryAndFractionMathInvariants(repoRoot, issues);
  auditFoundationMissions(issues);
  auditCourseRegistryAndParity(repoRoot, issues);
  auditPlainTextMarkupLeaks(issues);
  return issues;
}
