import assert from 'node:assert/strict';
import test from 'node:test';
import { SYNTAX_SENTENCES } from '../../data/courses/germanReading/germanSyntaxLabData.ts';
import type { FsrsDeck } from '../../types/fsrs.ts';
import type { PersonalizedCribSheet } from '../fsrs/fsrsCribSheet.ts';
import {
  buildAnkiTsvExport,
  buildObsidianMarkdownStudyPack,
  triggerTextFileDownload,
} from './knowledgeExporters.ts';

const NOW_MS = Date.parse('2026-06-15T12:00:00.000Z');

const SAMPLE_DECK: FsrsDeck = {
  'german-reading:vocab:ger-m1-sent:4': {
    s: 4.5,
    d: 5.1,
    due: NOW_MS - 3_600_000,
    last: NOW_MS - 86_400_000,
    r: 3,
    l: 0,
    st: 2,
  },
  'probability:prob-m1-p1': {
    s: 2.25,
    d: 6.8,
    due: NOW_MS - 7_200_000,
    last: NOW_MS - 172_800_000,
    r: 2,
    l: 1,
    st: 2,
  },
  'rust:kc-l1-1\twith\nbreak': {
    s: 8.0,
    d: 4.0,
    due: NOW_MS + 86_400_000,
    last: NOW_MS - 86_400_000,
    r: 4,
    l: 0,
    st: 2,
  },
  'rust:suspended-card': {
    s: 12.0,
    d: 3.5,
    due: NOW_MS - 86_400_000,
    last: NOW_MS - 86_400_000,
    r: 5,
    l: 0,
    st: 4,
  },
};

const SAMPLE_CRIB_SHEET: PersonalizedCribSheet = {
  generatedAtIso: '2026-06-15T12:00:00.000Z',
  totalWeakItems: 1,
  totalFormulas: 1,
  totalTrapRules: 1,
  sections: [
    {
      courseId: 'probability',
      courseLabel: 'Probability (EL2002)',
      moduleId: 'prob-m1',
      moduleLabel: 'M1: Foundations',
      weakItems: [
        {
          itemId: 'prob-m1-p1',
          title: 'Bayes Posterior Update',
          retrievabilityPct: 68,
          difficulty: 6.8,
          trigger: 'R=68%',
        },
      ],
      formulas: [
        {
          id: 'm1-f5',
          label: 'Bayes Rule',
          expression: 'P(B | A) = P(A | B) P(B) / P(A)',
          condition: 'P(A) > 0',
        },
      ],
      trapRules: [
        {
          title: 'Base-Rate Neglect',
          examRule: 'Always multiply likelihood by the prior P(B) before normalizing.',
        },
      ],
    },
  ],
};

test('buildAnkiTsvExport emits Anki headers, enriches German vocab, excludes suspended cards, and sanitizes tabs/newlines', () => {
  const { content, cardCount } = buildAnkiTsvExport({
    deck: SAMPLE_DECK,
    germanSentences: SYNTAX_SENTENCES,
  });

  assert.equal(cardCount, 3);
  const lines = content.trimEnd().split('\n');
  assert.equal(lines[0], '#separator:tab');
  assert.equal(lines[1], '#html:false');
  assert.equal(lines[2], '#tags column:3');

  const dataRows = lines.slice(3);
  assert.equal(dataRows.length, 3);

  // Every data row must have exactly 3 tab-separated columns (no embedded tabs or newlines)
  for (const row of dataRows) {
    assert.equal(row.split('\t').length, 3);
  }

  // Enriched German vocab card: ger-m1-sent token 4 is Krankenhaus (das Krankenhaus)
  const germanRow = dataRows.find((r) => r.startsWith('Krankenhaus (das Krankenhaus)\t'));
  assert.ok(germanRow, 'Expected enriched German vocab row for Krankenhaus');
  assert.ok(germanRow.includes('Compound · Neut. sg. — Split right-to-left:'));
  assert.ok(germanRow.includes('(Context: the dream and the hospital)'));
  assert.ok(germanRow.endsWith('\tmastery-workbench german-reading ger-m1 vocab'));

  // Standard active card formatting
  const probRow = dataRows.find((r) => r.startsWith('Probability · prob-m1-p1\t'));
  assert.ok(probRow, 'Expected standard Probability card row');
  assert.ok(probRow.includes('Stability: 2.3d · Reps: 2 · Difficulty: 6.8'));
  assert.ok(probRow.endsWith('\tmastery-workbench probability'));

  // Embedded \t and \n stripped safely
  const sanitizedRow = dataRows.find((r) => r.startsWith('Rust · kc-l1-1 with break\t'));
  assert.ok(sanitizedRow, 'Expected tabs and newlines to be replaced with spaces');

  // Suspended card (st === 4) excluded
  assert.equal(content.includes('suspended-card'), false);
});

test('buildObsidianMarkdownStudyPack emits YAML frontmatter, course sections, formulas, and due checklist', () => {
  const md = buildObsidianMarkdownStudyPack({
    deck: SAMPLE_DECK,
    cribSheet: SAMPLE_CRIB_SHEET,
    generatedAtIso: '2026-06-15T12:00:00.000Z',
  });

  assert.ok(md.startsWith('---\ntitle: "Mastery Workbench Study Pack"\n'));
  assert.ok(md.includes('exported_at: "2026-06-15T12:00:00.000Z"'));
  assert.ok(md.includes('tags: [mastery-workbench, study-pack]'));
  assert.ok(md.includes('### Probability (EL2002) — M1: Foundations'));
  assert.ok(md.includes('**Bayes Rule:** $P(B \\mid A) = \\frac{P(A \\mid B)\\,P(B)}{P(A)}$ _(P(A) > 0)_'));
  assert.ok(md.includes('**Base-Rate Neglect:** Always multiply likelihood by the prior P(B) before normalizing.'));
  assert.ok(md.includes('## Due FSRS Review Checklist'));
  assert.ok(md.includes('- [ ] Probability · `prob-m1-p1`'));
  assert.ok(md.includes('- [ ] German Reading · `vocab:ger-m1-sent:4`'));
  // Future & suspended cards must not appear in due checklist
  assert.equal(md.includes('suspended-card'), false);
  assert.equal(md.includes('kc-l1-1'), false);
});

test('triggerTextFileDownload returns false safely in Node/SSR environments', () => {
  assert.equal(
    triggerTextFileDownload('deck.tsv', '#separator:tab\n', 'text/tab-separated-values'),
    false
  );
});
