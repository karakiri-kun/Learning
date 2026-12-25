import katex from 'katex';
import type { MathCourseId, MathCourseProgress, MathFormulaItem, MathModuleSpec } from '../../types/course.ts';
import type { FsrsDeck } from '../../types/fsrs.ts';
import { getMathCourseSpec, MATH_COURSE_IDS } from '../../data/courses/mathCourses.ts';
import { mathExpressionToLatex } from '../math/mathExpressionLatex.ts';
import { evaluateMathItemHealth } from './mathItemHealth.ts';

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
    ...mathProgressByCourse,
    ...(probabilityProgress && !mathProgressByCourse?.probability
      ? { probability: probabilityProgress }
      : {}),
    ...(signalsProgress && !mathProgressByCourse?.['signals-systems']
      ? { 'signals-systems': signalsProgress }
      : {}),
    ...(linalgProgress && !mathProgressByCourse?.['linear-algebra']
      ? { 'linear-algebra': linalgProgress }
      : {}),
    ...(ieee754Progress && !mathProgressByCourse?.ieee754
      ? { ieee754: ieee754Progress }
      : {}),
  };

  const sections: CribSheetModuleSection[] = [];

  const collectCourse = (
    courseId: MathCourseId,
    courseLabel: string,
    modules: readonly MathModuleSpec[],
    progress?: MathCourseProgress
  ) => {
    if (courseFilter !== 'all' && courseFilter !== courseId) return;

    for (const mod of modules) {
      const weakItems: CribSheetWeakItem[] = [];
      const checkItem = (itemId: string, title: string) => {
        const h = evaluateMathItemHealth({ courseId, itemId, deck, progress, nowMs });
        if (!h.isFading && !h.isHard && !h.isAssisted && !h.isShaky) return;
        const triggers: string[] = [];
        if (h.isFading) triggers.push(`R=${h.retrievabilityPct}%`);
        if (h.isHard) triggers.push(`D=${h.difficulty.toFixed(1)}`);
        if (h.isAssisted) triggers.push('Assisted');
        if (h.isShaky) triggers.push(h.confidence === 'guessed' ? 'Guessed' : 'Shaky');

        weakItems.push({
          itemId,
          title,
          retrievabilityPct: h.retrievabilityPct,
          difficulty: h.difficulty,
          trigger: triggers.join(' · '),
        });
      };

      for (const prob of mod.problems) checkItem(prob.id, prob.title);
      for (const trap of mod.traps) checkItem(trap.id, trap.title);

      if (weakItems.length > 0) {
        weakItems.sort((a, b) => a.retrievabilityPct - b.retrievabilityPct || b.difficulty - a.difficulty);
        const weakIdSet = new Set(weakItems.map((w) => w.itemId));
        const weakCorpus = [
          ...weakItems.map((w) => w.title),
          ...mod.problems
            .filter((p) => weakIdSet.has(p.id))
            .map((p) => `${p.title} ${p.prompt}`),
          ...mod.traps
            .filter((t) => weakIdSet.has(t.id))
            .map((t) => `${t.title} ${t.examRule}`),
        ]
          .join(' ')
          .toLowerCase();
        const weakTokens = new Set(
          weakCorpus
            .replace(/[^a-z0-9\s]/g, ' ')
            .split(/\s+/)
            .filter((w) => w.length >= 4)
        );
        const scoreText = (text: string): number => {
          const words = text
            .toLowerCase()
            .replace(/[^a-z0-9\s]/g, ' ')
            .split(/\s+/);
          let hits = 0;
          for (const w of words) {
            if (w.length >= 4 && weakTokens.has(w)) hits += 1;
          }
          return hits;
        };

        const rankedFormulas = [...mod.formulas]
          .map((f, idx) => ({
            f,
            idx,
            score: scoreText(`${f.label} ${f.expression} ${f.condition ?? ''} ${f.note ?? ''}`),
          }))
          .sort((a, b) => b.score - a.score || a.idx - b.idx)
          .slice(0, 6)
          .map((x) => x.f);

        const rankedTraps = [...mod.traps]
          .map((t, idx) => ({
            t,
            idx,
            score: (weakIdSet.has(t.id) ? 100 : 0) + scoreText(`${t.title} ${t.examRule}`),
          }))
          .sort((a, b) => b.score - a.score || a.idx - b.idx)
          .slice(0, 3)
          .map((x) => ({ title: x.t.title, examRule: x.t.examRule }));

        sections.push({
          courseId,
          courseLabel,
          moduleId: mod.id,
          moduleLabel: `M${mod.number}: ${mod.shortTitle}`,
          formulas: rankedFormulas,
          trapRules: rankedTraps,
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
  if (typeof window === 'undefined' || typeof document === 'undefined' || !document.body) {
    return false;
  }
  // Clone already-loaded local Vite KaTeX stylesheet links so fonts render 100% offline
  const katexLinks = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
    .map((el) => {
      const href = (el as HTMLLinkElement).href;
      return href ? `<link rel="stylesheet" href="${escapeHtml(href)}" />` : '';
    })
    .filter(Boolean)
    .join('\n');
  const html = buildPrintableCribSheetHtml(sheet, katexLinks);

  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.setAttribute('data-testid', 'crib-sheet-print-frame');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';

  let cleanedUp = false;
  let fallbackTimer: number | null = null;
  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    if (fallbackTimer !== null) {
      window.clearTimeout(fallbackTimer);
      fallbackTimer = null;
    }
    iframe.remove();
  };

  iframe.onload = () => {
    try {
      const frameWin = iframe.contentWindow;
      if (!frameWin) {
        cleanup();
        return;
      }
      frameWin.addEventListener?.('afterprint', cleanup, { once: true });
      frameWin.focus();
      frameWin.print();
    } catch {
      cleanup();
    } finally {
      if (!cleanedUp) {
        fallbackTimer = window.setTimeout(cleanup, 60_000);
      }
    }
  };

  iframe.srcdoc = html;
  document.body.appendChild(iframe);
  return true;
}
