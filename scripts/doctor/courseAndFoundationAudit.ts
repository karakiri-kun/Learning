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
  decodeBinaryFraction,
  decodeHexByte,
  decodeUint8Binary,
  type FoundationMission,
} from '../../src/utils/math/foundationsEngine.ts';
import {
  FOUNDATION_LAB_REGISTRY,
  FOUNDATION_PRIMER_REGISTRY,
} from '../../src/components/math/foundationLabRegistry.tsx';
import { auditCourseParityGuards } from './courseParityGuards.ts';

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
  const seenIds = new Set<string>();
  for (const entry of FOUNDATION_LAB_REGISTRY) {
    if (seenIds.has(entry.id)) {
      issues.push(`FOUNDATION_LAB_REGISTRY has duplicate id "${entry.id}".`);
    }
    seenIds.add(entry.id);
    if (entry.chapterSpec.id !== entry.id) {
      issues.push(
        `FOUNDATION_LAB_REGISTRY["${entry.id}"] chapterSpec.id="${entry.chapterSpec.id}" does not match entry.id.`
      );
    }
    checkPlainTextNoBold(`FOUNDATION_LAB_REGISTRY[${entry.id}].headline`, entry.chapterSpec.headline, issues);
    checkPlainTextNoBold(`FOUNDATION_LAB_REGISTRY[${entry.id}].subtitle`, entry.chapterSpec.subtitle, issues);
    checkPlainTextNoBold(`FOUNDATION_LAB_REGISTRY[${entry.id}].completeText`, entry.completeText, issues);

    auditCuratedMissionList(
      `FOUNDATION_LAB_REGISTRY[${entry.id}]`,
      entry.missions,
      entry.initialValue,
      issues
    );

    if (entry.generateEndless) {
      for (let seed = 1; seed <= 30; seed += 1) {
        const m = entry.generateEndless(seed);
        if (!m.prompt.trim() || !m.ahaText.trim()) {
          issues.push(`FOUNDATION_LAB_REGISTRY[${entry.id}].generateEndless(${seed}) returned empty prompt or ahaText.`);
        }
        checkPlainTextNoBold(
          `FOUNDATION_LAB_REGISTRY[${entry.id}].generateEndless(${seed}).prompt`,
          m.prompt,
          issues
        );
        checkPlainTextNoBold(
          `FOUNDATION_LAB_REGISTRY[${entry.id}].generateEndless(${seed}).ahaText`,
          m.ahaText,
          issues
        );
        if (!m.check(m.revealValue)) {
          issues.push(
            `FOUNDATION_LAB_REGISTRY[${entry.id}].generateEndless(${seed}) revealValue fails its own check().`
          );
        }
      }
    }
  }

  for (const primer of FOUNDATION_PRIMER_REGISTRY) {
    checkPlainTextNoBold(`FOUNDATION_PRIMER_REGISTRY[${primer.moduleId}].headline`, primer.chapterSpec.headline, issues);
    checkPlainTextNoBold(`FOUNDATION_PRIMER_REGISTRY[${primer.moduleId}].subtitle`, primer.chapterSpec.subtitle, issues);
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
  issues.push(...auditCourseParityGuards(repoRoot));
  return issues;
}
