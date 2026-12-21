import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  auditOrphanedProdFiles,
  auditRepoStaleness,
  auditUnusedI18nKeys,
  findTrulyDeadExports,
} from './stalenessAudit.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('staleness audit passes cleanly on this repository (0 orphans, 0 dead i18n keys)', () => {
  assert.deepEqual(auditRepoStaleness(REPO_ROOT), []);
});

test('staleness audit catches orphaned files and unused/mismatched i18n keys in fixture', () => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'learning-staleness-'));
  try {
    fs.mkdirSync(path.join(fixture, 'src', 'utils'), { recursive: true });
    fs.writeFileSync(
      path.join(fixture, 'src', 'main.tsx'),
      "import { used } from './used';\nimport { t } from './utils/i18nTranslations';\nconsole.log(used, t('nav.home'));\n"
    );
    fs.writeFileSync(path.join(fixture, 'src', 'used.ts'), 'export const used = 1;\n');
    fs.writeFileSync(path.join(fixture, 'src', 'orphan.ts'), 'export const unusedExportSymbol = 2;\n');
    fs.writeFileSync(
      path.join(fixture, 'src', 'utils', 'i18nTranslations.ts'),
      [
        'export const EN_TRANSLATIONS = {',
        "  'nav.home': 'Home',",
        "  'dead.key': 'Never used',",
        "  'only.en': 'Only EN',",
        '} as const;',
        'export type TranslationKey = keyof typeof EN_TRANSLATIONS;',
        'export const ID_TRANSLATIONS: Record<string, string> = {',
        "  'nav.home': 'Beranda',",
        "  'dead.key': 'Tidak dipakai',",
        '};',
        "export const t = (k: string) => k;",
      ].join('\n')
    );

    const orphanIssues = auditOrphanedProdFiles(fixture);
    assert.equal(orphanIssues.length, 1, orphanIssues.join('\n'));
    assert.ok(orphanIssues[0].includes('src/orphan.ts'));

    const i18nIssues = auditUnusedI18nKeys(fixture);
    assert.ok(i18nIssues.some((i) => i.includes("'only.en'")));
    assert.ok(i18nIssues.some((i) => i.includes("'dead.key'")));
    assert.ok(!i18nIssues.some((i) => i.includes("'nav.home'")));

    const deadExportIssues = findTrulyDeadExports(fixture);
    assert.ok(deadExportIssues.some((i) => i.includes('src/orphan.ts#unusedExportSymbol')));
    assert.ok(!deadExportIssues.some((i) => i.includes('src/used.ts#used')));
  } finally {
    fs.rmSync(fixture, { recursive: true, force: true });
  }
});
