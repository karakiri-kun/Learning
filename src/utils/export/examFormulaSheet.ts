import type { MathCourseProgress, MathCourseSpec, MathFormulaItem } from '../../types/course.ts';
import type { FsrsDeck } from '../../types/fsrs.ts';
import { getCardRetrievability } from '../fsrs/fsrsEngine.ts';
import { mathExpressionToLatex } from '../math/mathExpressionLatex.ts';

export type FormulaSheetMode = 'full' | 'weak-only';

export interface FormulaSheetWeakItem {
  readonly itemId: string;
  readonly kind: 'problem' | 'trap';
  readonly title: string;
  readonly reasons: readonly string[];
}

export interface FormulaSheetTrapEntry {
  readonly id: string;
  readonly title: string;
  readonly examRule: string;
  readonly isWeak: boolean;
  readonly reasons: readonly string[];
}

export interface FormulaSheetModuleSection {
  readonly moduleId: string;
  readonly moduleNumber: number;
  readonly title: string;
  readonly shortTitle: string;
  readonly summary: string;
  readonly formulas: readonly MathFormulaItem[];
  readonly traps: readonly FormulaSheetTrapEntry[];
  readonly weakItems: readonly FormulaSheetWeakItem[];
  readonly isWeakOrFading: boolean;
}

export interface CourseFormulaSheetModel {
  readonly courseId: string;
  readonly courseTitle: string;
  readonly courseCode: string;
  readonly mode: FormulaSheetMode;
  readonly generatedAtIso: string;
  readonly sections: readonly FormulaSheetModuleSection[];
  readonly totalModules: number;
  readonly totalFormulas: number;
  readonly totalTraps: number;
  readonly totalWeakItems: number;
  readonly fallbackNote: string | null;
}

export function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function collectFsrsDueOrFadingIdsForCourse(courseId: string, deck: FsrsDeck, nowMs = Date.now()): string[] {
  const prefix = `${courseId}:`;
  const ids: string[] = [];
  for (const [cardKey, card] of Object.entries(deck)) {
    if (!card || card.st === 4 || !cardKey.startsWith(prefix)) continue;
    if (card.due <= nowMs || getCardRetrievability(card, nowMs) < 0.85 || card.d > 7.0) ids.push(cardKey.slice(prefix.length));
  }
  return ids;
}

function buildDueIdSet(courseId: string, ids?: Iterable<string>): Set<string> {
  const out = new Set<string>();
  if (!ids) return out;
  const prefix = `${courseId}:`;
  for (const raw of ids) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    out.add(trimmed);
    if (trimmed.startsWith(prefix)) out.add(trimmed.slice(prefix.length));
  }
  return out;
}

function evaluateWeakReasons(itemId: string, solved: boolean, progress: MathCourseProgress, dueSet: ReadonlySet<string>): string[] {
  const reasons: string[] = [];
  if (!solved) reasons.push('Unsolved');
  const conf = progress.confidenceByItemId?.[itemId];
  if (conf === 'guessed') reasons.push('Guessed');
  else if (conf === 'shaky') reasons.push('Low confidence');
  if (progress.masteryTierByItemId?.[itemId] === 'assisted') reasons.push('Assisted');
  if ((progress.attemptsByItemId?.[itemId] ?? 0) >= 3) reasons.push('3+ attempts');
  if (dueSet.has(itemId)) reasons.push('FSRS due/fading');
  return reasons;
}

export function buildCourseFormulaSheetModel(params: {
  course: MathCourseSpec;
  progress: MathCourseProgress;
  fsrsDueOrFadingIds?: Iterable<string>;
  mode: FormulaSheetMode;
  generatedAtIso?: string;
}): CourseFormulaSheetModel {
  const { course, progress, fsrsDueOrFadingIds, mode, generatedAtIso = new Date().toISOString() } = params;
  const solvedProblems = new Set(progress.completedProblemIds);
  const passedTraps = new Set(progress.passedTrapIds);
  const dueSet = buildDueIdSet(course.courseId, fsrsDueOrFadingIds);
  const sections: FormulaSheetModuleSection[] = [];

  for (const mod of course.modules) {
    const weakItems: FormulaSheetWeakItem[] = [];
    for (const prob of mod.problems) {
      const reasons = evaluateWeakReasons(prob.id, solvedProblems.has(prob.id), progress, dueSet);
      if (reasons.length > 0) weakItems.push({ itemId: prob.id, kind: 'problem', title: prob.title, reasons });
    }
    const trapEntries: FormulaSheetTrapEntry[] = mod.traps.map((trap) => {
      const reasons = evaluateWeakReasons(trap.id, passedTraps.has(trap.id), progress, dueSet);
      const isWeak = reasons.length > 0;
      if (isWeak) weakItems.push({ itemId: trap.id, kind: 'trap', title: trap.title, reasons });
      return { id: trap.id, title: trap.title, examRule: trap.examRule, isWeak, reasons };
    });
    const isWeakOrFading = weakItems.length > 0;
    if (mode === 'weak-only' && !isWeakOrFading) continue;

    sections.push({
      moduleId: mod.id, moduleNumber: mod.number, title: mod.title, shortTitle: mod.shortTitle, summary: mod.summary,
      formulas: mod.formulas, traps: mode === 'weak-only' ? trapEntries.filter((t) => t.isWeak) : trapEntries,
      weakItems, isWeakOrFading,
    });
  }

  return {
    courseId: course.courseId, courseTitle: course.title, courseCode: course.courseCode, mode, generatedAtIso, sections,
    totalModules: sections.length,
    totalFormulas: sections.reduce((sum, s) => sum + s.formulas.length, 0),
    totalTraps: sections.reduce((sum, s) => sum + s.traps.length, 0),
    totalWeakItems: sections.reduce((sum, s) => sum + s.weakItems.length, 0),
    fallbackNote:
      mode === 'weak-only' && sections.length === 0
        ? 'All modules, problems, and exam traps in this course are mastered and on schedule. Switch to Full Course Reference for a complete 2-page exam sheet.'
        : null,
  };
}

export function renderFormulaSheetPrintHtml(model: CourseFormulaSheetModel): string {
  const dateLabel = model.generatedAtIso.slice(0, 10);
  const modeLabel = model.mode === 'weak-only' ? 'My Weak & Fading Only' : 'Full Course Reference';
  const cardsHtml = model.sections
    .map((sec) => {
      const badge = sec.isWeakOrFading
        ? `<span class="badge-weak">Weak / Fading (${sec.weakItems.length})</span>`
        : '<span class="badge-ok">Mastered</span>';
      const formulasHtml = sec.formulas.length
        ? `<div class="subhead">Key Formulas</div><ul>${sec.formulas.map((f) => `<li><strong>${escapeHtml(f.label)}:</strong> <code>${escapeHtml(f.expression)}</code>${f.condition ? ` <em>(${escapeHtml(f.condition)})</em>` : ''}</li>`).join('')}</ul>`
        : '';
      const trapsHtml = sec.traps.length
        ? `<div class="subhead">Exam Traps</div><ul>${sec.traps.map((t) => `<li><strong>${escapeHtml(t.title)}${t.isWeak ? ' [Weak]' : ''}:</strong> ${escapeHtml(t.examRule)}</li>`).join('')}</ul>`
        : '';
      return `<article class="card"><div class="card-head"><h2>M${sec.moduleNumber}: ${escapeHtml(sec.shortTitle)}</h2>${badge}</div><p class="summary">${escapeHtml(sec.summary)}</p>${formulasHtml}${trapsHtml}</article>`;
    })
    .join('');

  const bodyHtml = model.fallbackNote ? `<div class="fallback">${escapeHtml(model.fallbackNote)}</div>` : `<main class="grid">${cardsHtml}</main>`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(model.courseTitle)} — Exam Formula &amp; Trap Sheet</title>
<style>
  @page { size: letter; margin: 0.5in; }
  html, body { background: #fff; color: #111827; font-family: Georgia, "Times New Roman", serif; margin: 0; padding: 0; font-size: 9.5pt; line-height: 1.35; }
  header { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 1.5pt solid #111827; padding-bottom: 4pt; margin-bottom: 8pt; gap: 8pt; }
  h1 { font-size: 13pt; margin: 0; font-family: system-ui, -apple-system, sans-serif; }
  .meta { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 8pt; color: #374151; white-space: nowrap; }
  .grid { column-count: 2; column-gap: 14pt; }
  .card { break-inside: avoid; border: 0.75pt solid #cbd5e1; border-radius: 4pt; padding: 6pt 8pt; margin-bottom: 8pt; background: #fff; }
  .card-head { display: flex; justify-content: space-between; align-items: baseline; gap: 6pt; border-bottom: 0.5pt solid #e2e8f0; padding-bottom: 2pt; margin-bottom: 4pt; }
  h2 { font-size: 10pt; margin: 0; font-family: system-ui, -apple-system, sans-serif; }
  .badge-weak { font-family: system-ui, sans-serif; font-size: 7.5pt; font-weight: 700; color: #92400e; background: #fef3c7; border: 0.5pt solid #f59e0b; padding: 1pt 4pt; border-radius: 3pt; }
  .badge-ok { font-family: system-ui, sans-serif; font-size: 7.5pt; color: #065f46; background: #d1fae5; padding: 1pt 4pt; border-radius: 3pt; }
  .summary { margin: 0 0 4pt; font-size: 8.5pt; color: #374151; }
  .subhead { font-family: system-ui, sans-serif; font-size: 7.5pt; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: #1f2937; margin: 4pt 0 2pt; }
  ul { margin: 0; padding-left: 12pt; }
  li { margin-bottom: 2pt; }
  code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 8.5pt; background: #f3f4f6; padding: 0.5pt 2.5pt; border-radius: 2pt; }
  .fallback { border: 1pt dashed #94a3b8; padding: 14pt; border-radius: 6pt; text-align: center; font-size: 10pt; color: #1f2937; }
</style>
</head>
<body>
  <header>
    <h1>${escapeHtml(model.courseTitle)} (${escapeHtml(model.courseCode)})</h1>
    <div class="meta">${escapeHtml(modeLabel)} · ${escapeHtml(dateLabel)} · ${model.totalFormulas} formulas · ${model.totalTraps} traps</div>
  </header>
  ${bodyHtml}
</body>
</html>`;
}

export function renderFormulaSheetMarkdown(model: CourseFormulaSheetModel): string {
  const modeLabel = model.mode === 'weak-only' ? 'My Weak & Fading Only' : 'Full Course Reference';
  const lines: string[] = [
    '---',
    `title: "${model.courseTitle.replace(/"/g, '\\"')} — Exam Formula & Trap Sheet"`,
    `course_code: "${model.courseCode.replace(/"/g, '\\"')}"`,
    `mode: "${model.mode}"`,
    `generated_at: "${model.generatedAtIso}"`,
    `tags: [exam-formula-sheet, ${model.courseId}]`,
    '---', '',
    `# ${model.courseTitle} (${model.courseCode}) — Formula & Trap Sheet`, '',
    `- **Mode:** ${modeLabel}`,
    `- **Modules:** ${model.totalModules} · **Formulas:** ${model.totalFormulas} · **Exam Traps:** ${model.totalTraps} · **Weak / Fading Items:** ${model.totalWeakItems}`, '',
  ];
  if (model.fallbackNote) return `${[...lines, `> ${model.fallbackNote}`, ''].join('\n')}\n`;

  for (const sec of model.sections) {
    lines.push(`## M${sec.moduleNumber}: ${sec.title}${sec.isWeakOrFading ? ` [Weak / Fading: ${sec.weakItems.length}]` : ''}`, '', sec.summary, '');
    if (sec.formulas.length > 0) {
      lines.push('### Key Formulas', '');
      for (const f of sec.formulas) {
        const latex = mathExpressionToLatex(f.expression, f.id).replace(/[\r\n]+/g, ' ').trim();
        lines.push(`- **${f.label}:** $${latex}$${f.condition ? ` _(${f.condition})_` : ''}`);
      }
      lines.push('');
    }
    if (sec.traps.length > 0) {
      lines.push('### Exam Traps', '');
      for (const t of sec.traps) {
        lines.push(`- **${t.title}**${t.isWeak ? ` _[${t.reasons.join(', ')}]_` : ''}: ${t.examRule}`);
      }
      lines.push('');
    }
  }
  return `${lines.join('\n')}\n`;
}

export function printFormulaSheetViaIframe(html: string): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined' || !document.body) return false;
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.setAttribute('data-testid', 'formula-sheet-print-frame');
  Object.assign(iframe.style, { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0', opacity: '0', pointerEvents: 'none' });
  let cleanedUp = false;
  let fallbackTimer: number | null = null;
  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    if (fallbackTimer !== null) { window.clearTimeout(fallbackTimer); fallbackTimer = null; }
    iframe.remove();
  };
  iframe.onload = () => {
    try {
      const frameWin = iframe.contentWindow;
      if (!frameWin) { cleanup(); return; }
      frameWin.addEventListener?.('afterprint', cleanup, { once: true });
      frameWin.focus();
      frameWin.print();
    } catch {
      cleanup();
    } finally {
      if (!cleanedUp) fallbackTimer = window.setTimeout(cleanup, 60_000);
    }
  };
  iframe.srcdoc = html;
  document.body.appendChild(iframe);
  return true;
}
