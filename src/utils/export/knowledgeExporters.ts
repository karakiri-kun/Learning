import type { SyntaxSentence } from '../../data/courses/germanReading/germanSyntaxLabData.ts';
import type { CourseId } from '../../types/course.ts';
import type { CompactFsrsCard, FsrsDeck } from '../../types/fsrs.ts';
import type { PersonalizedCribSheet } from '../fsrs/fsrsCribSheet.ts';
import { mathExpressionToLatex } from '../math/mathExpressionLatex.ts';

const COURSE_LABELS: Record<CourseId, string> = {
  rust: 'Rust',
  ieee754: 'IEEE 754',
  probability: 'Probability',
  'signals-systems': 'Signals & Systems',
  'linear-algebra': 'Linear Algebra',
  'engineering-math': 'Engineering Math',
  microprocessor: 'Microprocessor',
  'german-reading': 'German Reading',
};

const GERMAN_VOCAB_ITEM_RE = /^vocab:([^:]+):(\d+)$/;

function sanitizeTsvCell(value: string): string {
  return value.replace(/[\t\r\n]+/g, ' ').trim();
}

function getCourseLabel(courseId: string): string {
  return COURSE_LABELS[courseId as CourseId] ?? courseId;
}

function parseCardKey(cardKey: string): { courseId: string; itemId: string } | null {
  const sepIdx = cardKey.indexOf(':');
  if (sepIdx <= 0 || sepIdx >= cardKey.length - 1) return null;
  return { courseId: cardKey.slice(0, sepIdx), itemId: cardKey.slice(sepIdx + 1) };
}

/**
 * Formats an Anki-ready UTF-8 tab-separated (.tsv) deck from active FSRS cards.
 * Enriches captured German Reading vocab cards with lemma, case/role, rule, and context.
 */
export function buildAnkiTsvExport(params: {
  deck: FsrsDeck;
  germanSentences?: readonly SyntaxSentence[];
}): { content: string; cardCount: number } {
  const { deck, germanSentences = [] } = params;
  const sentenceById = new Map(germanSentences.map((s) => [s.id, s]));
  const lines: string[] = ['#separator:tab', '#html:false', '#tags column:3'];
  const sortedEntries = Object.entries(deck).sort(([a], [b]) => a.localeCompare(b));
  let cardCount = 0;

  for (const [cardKey, card] of sortedEntries) {
    if (!card || card.st === 4) continue;
    const parsed = parseCardKey(cardKey);
    if (!parsed) continue;

    const { courseId, itemId } = parsed;
    const germanMatch = courseId === 'german-reading' ? GERMAN_VOCAB_ITEM_RE.exec(itemId) : null;
    const matchedSentence = germanMatch ? sentenceById.get(germanMatch[1]) : undefined;
    const matchedToken = germanMatch ? matchedSentence?.tokens[Number(germanMatch[2])] : undefined;

    let front: string;
    let back: string;
    let tags = `mastery-workbench ${courseId}`;

    if (matchedSentence && matchedToken) {
      front = matchedToken.lemma
        ? `${matchedToken.text} (${matchedToken.lemma})`
        : matchedToken.text;
      back = `${matchedToken.role} · ${matchedToken.caseTag} — ${matchedToken.rule} (Context: ${matchedSentence.translation})`;
      tags = `mastery-workbench german-reading ${matchedSentence.moduleId} vocab`;
    } else {
      front = `${getCourseLabel(courseId)} · ${itemId}`;
      back = `Stability: ${card.s.toFixed(1)}d · Reps: ${card.r} · Difficulty: ${card.d.toFixed(1)}`;
    }

    lines.push(`${sanitizeTsvCell(front)}\t${sanitizeTsvCell(back)}\t${sanitizeTsvCell(tags)}`);
    cardCount += 1;
  }

  return { content: `${lines.join('\n')}\n`, cardCount };
}

/**
 * Generates an Obsidian-compatible Markdown study pack with YAML frontmatter,
 * FSRS summary metrics, weak-spot KaTeX formulas & exam rules, and a due review checklist.
 */
export function buildObsidianMarkdownStudyPack(params: {
  deck: FsrsDeck;
  cribSheet: PersonalizedCribSheet;
  generatedAtIso?: string;
}): string {
  const { deck, cribSheet } = params;
  const exportedAt = params.generatedAtIso ?? cribSheet.generatedAtIso ?? new Date().toISOString();
  const parsedTime = Date.parse(exportedAt);
  const nowMs = Number.isFinite(parsedTime) ? parsedTime : Date.now();

  let activeCount = 0;
  let suspendedCount = 0;
  const dueCards: Array<{ courseId: string; itemId: string; card: CompactFsrsCard }> = [];

  for (const [cardKey, card] of Object.entries(deck)) {
    if (!card) continue;
    if (card.st === 4) {
      suspendedCount += 1;
      continue;
    }
    const parsed = parseCardKey(cardKey);
    if (!parsed) continue;
    activeCount += 1;
    if (card.due <= nowMs) {
      dueCards.push({ courseId: parsed.courseId, itemId: parsed.itemId, card });
    }
  }
  dueCards.sort((a, b) => a.card.due - b.card.due || a.itemId.localeCompare(b.itemId));

  const lines: string[] = [
    '---',
    'title: "Mastery Workbench Study Pack"',
    `exported_at: "${exportedAt}"`,
    'tags: [mastery-workbench, study-pack]',
    '---',
    '',
    '# Mastery Workbench — Study Pack',
    '',
    '## Summary',
    '',
    `- **Active FSRS Cards:** ${activeCount}`,
    `- **Due for Review:** ${dueCards.length}`,
    `- **Suspended Cards:** ${suspendedCount}`,
    `- **Weak Memories Flagged:** ${cribSheet.totalWeakItems}`,
    `- **Key Formulas Included:** ${cribSheet.totalFormulas}`,
    `- **Exam Rules Included:** ${cribSheet.totalTrapRules}`,
    '',
    '## Weak-Spot Formulas & Exam Rules',
    '',
  ];

  if (cribSheet.sections.length === 0) {
    lines.push('All tracked memories are currently above the weak-spot threshold.', '');
  } else {
    for (const sec of cribSheet.sections) {
      lines.push(`### ${sec.courseLabel} — ${sec.moduleLabel}`, '');
      if (sec.weakItems.length > 0) {
        lines.push('**Focus Areas:**', ...sec.weakItems.map((i) => `- ${i.title} (${i.trigger})`), '');
      }
      if (sec.formulas.length > 0) {
        lines.push(
          '**Key Formulas:**',
          ...sec.formulas.map((f) => {
            const latex = mathExpressionToLatex(f.expression, f.id).replace(/[\r\n]+/g, ' ').trim();
            return `- **${f.label}:** $${latex}$${f.condition ? ` _(${f.condition})_` : ''}`;
          }),
          ''
        );
      }
      if (sec.trapRules.length > 0) {
        lines.push(
          '**Exam Rules:**',
          ...sec.trapRules.map((t) => `- **${t.title}:** ${t.examRule}`),
          ''
        );
      }
    }
  }

  lines.push('## Due FSRS Review Checklist', '');
  if (dueCards.length === 0) {
    lines.push('- [x] No due cards right now — all active memories are on schedule.');
  } else {
    for (const entry of dueCards) {
      lines.push(
        `- [ ] ${getCourseLabel(entry.courseId)} · \`${entry.itemId}\` — Stability: ${entry.card.s.toFixed(1)}d · Difficulty: ${entry.card.d.toFixed(1)} · Reps: ${entry.card.r}`
      );
    }
  }

  return `${lines.join('\n')}\n`;
}

/**
 * Triggers a client-side file download via Blob + ObjectURL.
 * Safely returns `false` in Node/SSR environments without DOM APIs.
 */
export function triggerTextFileDownload(
  filename: string,
  content: string,
  mimeType: string
): boolean {
  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    typeof Blob === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return false;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    return true;
  } finally {
    if (typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(url);
  }
}
