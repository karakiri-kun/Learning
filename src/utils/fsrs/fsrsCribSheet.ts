import katex from 'katex';
import type { MathCourseId, MathCourseProgress, MathFormulaItem, MathModuleSpec } from '../../types/course.ts';
import type { FsrsDeck } from '../../types/fsrs.ts';
import { getMathCourseSpec, MATH_COURSE_IDS } from '../../data/courses/mathCourses.ts';
import { mathExpressionToLatex } from '../math/mathExpressionLatex.ts';
import { getCardRetrievability } from './fsrsEngine.ts';
import { makeFsrsCardKey } from './fsrsGradeMapper.ts';

export type CribSheetCourseFilter = 'all' | MathCourseId;

export interface CribSheetWeakItem {
  itemId: string;
  title: string;
  retrievabilityPct: number;
  difficulty: number;
  trigger: string;
}

export interface CribSheetModuleSection {
  courseId: MathCourseId;
  courseLabel: string;
  moduleId: string;
  moduleLabel: string;
  formulas: readonly MathFormulaItem[];
  trapRules: ReadonlyArray<{ title: string; examRule: string }>;
  weakItems: CribSheetWeakItem[];
}

export interface PersonalizedCribSheet {
  generatedAtIso: string;
  totalWeakItems: number;
  totalFormulas: number;
  totalTrapRules: number;
  sections: CribSheetModuleSection[];
}

const RETENTION_THRESHOLD = 0.85;
const DIFFICULTY_THRESHOLD = 7.0;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Builds a personalized exam crib sheet containing ONLY modules/formulas/trap rules
 * where the learner has weak or fading memories (R < 0.85 or D > 7.0 or assisted/guessed).
 */
export function buildPersonalizedCribSheet(params: {
  deck: FsrsDeck;
  mathProgressByCourse?: Partial<Record<MathCourseId, MathCourseProgress>>;
  probabilityProgress?: MathCourseProgress;
  signalsProgress?: MathCourseProgress;
  linalgProgress?: MathCourseProgress;
  ieee754Progress?: MathCourseProgress;
  courseFilter?: CribSheetCourseFilter;
  nowMs?: number;
}): PersonalizedCribSheet {
  const {
    deck,
    mathProgressByCourse,
    probabilityProgress,
    signalsProgress,
    linalgProgress,
    ieee754Progress,
    courseFilter = 'all',
    nowMs = Date.now(),
  } = params;

  const progressByCourse: Partial<Record<MathCourseId, MathCourseProgress>> = {
    probability: mathProgressByCourse?.probability ?? probabilityProgress,
    'signals-systems': mathProgressByCourse?.['signals-systems'] ?? signalsProgress,
    'linear-algebra': mathProgressByCourse?.['linear-algebra'] ?? linalgProgress,
    ieee754: mathProgressByCourse?.ieee754 ?? ieee754Progress,
  };

  const sections: CribSheetModuleSection[] = [];

  const collectCourse = (
    courseId: MathCourseId,
    courseLabel: string,
    modules: readonly MathModuleSpec[],
    progress?: MathCourseProgress
  ) => {
    if (courseFilter !== 'all' && courseFilter !== courseId) return;
    const tiers = progress?.masteryTierByItemId ?? {};
    const conf = progress?.confidenceByItemId ?? {};

    for (const mod of modules) {
      const weakItems: CribSheetWeakItem[] = [];
      const checkItem = (itemId: string, title: string) => {
        const card = deck[makeFsrsCardKey(courseId, itemId)];
        const r = card ? getCardRetrievability(card, nowMs) : 1;
        const d = card?.d ?? 5.0;
        const isFading = Boolean(card && r < RETENTION_THRESHOLD);
        const isHard = Boolean(card && d > DIFFICULTY_THRESHOLD);
        const isAssisted = tiers[itemId] === 'assisted';
        const isShaky = conf[itemId] === 'guessed' || conf[itemId] === 'shaky';

        if (!isFading && !isHard && !isAssisted && !isShaky) return;
        const triggers: string[] = [];
        if (isFading) triggers.push(`R=${Math.round(r * 100)}%`);
        if (isHard) triggers.push(`D=${d.toFixed(1)}`);
        if (isAssisted) triggers.push('Assisted');
        if (isShaky) triggers.push(conf[itemId] === 'guessed' ? 'Guessed' : 'Shaky');

        weakItems.push({
          itemId,
          title,
          retrievabilityPct: Math.round(r * 100),
          difficulty: d,
          trigger: triggers.join(' · '),
        });
      };

      for (const prob of mod.problems) checkItem(prob.id, prob.title);
      for (const trap of mod.traps) checkItem(trap.id, trap.title);

      if (weakItems.length > 0) {
        weakItems.sort((a, b) => a.retrievabilityPct - b.retrievabilityPct || b.difficulty - a.difficulty);
        sections.push({
          courseId,
          courseLabel,
          moduleId: mod.id,
          moduleLabel: `M${mod.number}: ${mod.shortTitle}`,
          formulas: mod.formulas.slice(0, 6),
          trapRules: mod.traps.slice(0, 3).map((t) => ({ title: t.title, examRule: t.examRule })),
          weakItems,
        });
      }
    }
  };

  for (const courseId of MATH_COURSE_IDS) {
    const spec = getMathCourseSpec(courseId);
    collectCourse(
      courseId,
      `${spec.title} (${spec.courseCode})`,
      spec.modules,
      progressByCourse[courseId]
    );
  }

  return {
    generatedAtIso: new Date(nowMs).toISOString(),
    totalWeakItems: sections.reduce((sum, s) => sum + s.weakItems.length, 0),
    totalFormulas: sections.reduce((sum, s) => sum + s.formulas.length, 0),
    totalTrapRules: sections.reduce((sum, s) => sum + s.trapRules.length, 0),
    sections,
  };
}

function renderFormulaHtml(expression: string, formulaId?: string): string {
  const latex = mathExpressionToLatex(expression, formulaId);
  try {
    return katex.renderToString(latex, {
      displayMode: false,
      throwOnError: false,
      strict: 'ignore',
      trust: false,
    });
  } catch {
    return `<code>${escapeHtml(expression)}</code>`;
  }
}

/**
 * Formats a clean, compact 2-column printable HTML document with typeset KaTeX math
 * for A4/Letter PDF export.
 */
export function buildPrintableCribSheetHtml(
  sheet: PersonalizedCribSheet,
  extraHeadLinksHtml = ''
): string {
  const dateLabel = sheet.generatedAtIso.slice(0, 10);
  const bodySections = sheet.sections
    .map(
      (sec) => `
      <article class="card">
        <div class="card-head">
          <span class="course">${escapeHtml(sec.courseLabel)}</span>
          <h2>${escapeHtml(sec.moduleLabel)}</h2>
        </div>
        <div class="weak-strip">Focus: ${sec.weakItems
          .slice(0, 4)
          .map((w) => `${escapeHtml(w.title)} (${escapeHtml(w.trigger)})`)
          .join(' • ')}</div>
        <div class="subhead">Key Formulas</div>
        <ul>
          ${sec.formulas
            .map(
              (f) =>
                `<li><strong>${escapeHtml(f.label)}:</strong> <span class="math-expr">${renderFormulaHtml(f.expression, f.id)}</span>${
                  f.condition ? ` <em>(${escapeHtml(f.condition)})</em>` : ''
                }</li>`
            )
            .join('')}
        </ul>
        ${
          sec.trapRules.length > 0
            ? `<div class="subhead">Exam Traps to Avoid</div><ul>${sec.trapRules
                .map((t) => `<li><strong>${escapeHtml(t.title)}:</strong> ${escapeHtml(t.examRule)}</li>`)
                .join('')}</ul>`
            : ''
        }
      </article>`
    )
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Personalized Exam Crib Sheet — ${dateLabel}</title>
${extraHeadLinksHtml}
<style>
  @page { size: auto; margin: 10mm; }
  html, body { background: #ffffff !important; color: #111827 !important; font-family: system-ui, -apple-system, sans-serif; margin: 0; padding: 14px; font-size: 11px; line-height: 1.45; }
  header { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 2px solid #111827; padding-bottom: 6px; margin-bottom: 12px; }
  h1 { font-size: 16px; margin: 0; color: #111827; }
  .meta { font-family: ui-monospace, monospace; font-size: 10px; color: #4b5563; }
  .grid { column-count: 2; column-gap: 14px; }
  .card { break-inside: avoid; border: 1px solid #d1d5db; border-radius: 6px; padding: 8px 10px; margin-bottom: 10px; background: #ffffff; }
  .course { font-size: 9px; text-transform: uppercase; letter-spacing: 0.05em; color: #6b7280; }
  h2 { font-size: 12px; margin: 2px 0 4px; color: #111827; }
  .weak-strip { background: #fef3c7; border-left: 3px solid #d97706; padding: 3px 6px; font-size: 10px; margin-bottom: 6px; color: #78350f; }
  .subhead { font-weight: 700; font-size: 10px; text-transform: uppercase; color: #374151; margin: 6px 0 3px; }
  ul { margin: 0; padding-left: 14px; }
  li { margin-bottom: 4px; }
  .math-expr .katex { font-size: 1.05em; color: #111827; }
  code { font-family: ui-monospace, monospace; font-size: 10px; background: #f3f4f6; padding: 1px 3px; border-radius: 3px; }
</style>
</head>
<body>
  <header>
    <h1>Mastery Workbench — Personalized Exam Crib Sheet</h1>
    <div class="meta">${dateLabel} · ${sheet.totalWeakItems} weak memories (R &lt; 85% or D &gt; 7) · ${sheet.totalFormulas} formulas</div>
  </header>
  <main class="grid">${bodySections || '<p>All tracked memories are currently above 85% recall and D ≤ 7.0!</p>'}</main>
</body>
</html>`;
}

export function openPrintableCribSheet(sheet: PersonalizedCribSheet): boolean {
  if (typeof window === 'undefined') return false;
  const popup = window.open('', '_blank', 'noopener,noreferrer,width=960,height=720');
  if (!popup) return false;
  // Clone already-loaded local Vite KaTeX stylesheet links so fonts render 100% offline
  const katexLinks = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
    .map((el) => {
      const href = (el as HTMLLinkElement).href;
      return href ? `<link rel="stylesheet" href="${escapeHtml(href)}" />` : '';
    })
    .filter(Boolean)
    .join('\n');
  popup.document.open();
  popup.document.write(buildPrintableCribSheetHtml(sheet, katexLinks));
  popup.document.close();
  popup.focus();
  window.setTimeout(() => popup.print(), 350);
  return true;
}
