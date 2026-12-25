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
  findIneffectiveDynamicImports,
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

test('Dead Runtime Export Guard scans shared/server/worker/scripts, skips barrels, and allows self/root-referenced exports', () => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'learning-dead-exports-'));
  try {
    fs.mkdirSync(path.join(fixture, 'shared'), { recursive: true });
    fs.mkdirSync(path.join(fixture, 'server'), { recursive: true });
    fs.mkdirSync(path.join(fixture, 'worker'), { recursive: true });
    fs.mkdirSync(path.join(fixture, 'scripts'), { recursive: true });

    fs.writeFileSync(
      path.join(fixture, 'shared', 'helpers.ts'),
      [
        'export const DEAD_SHARED_REGEX = /foo/;',
        'export function selfUsedHelper(x: number) { return x + 1; }',
        'export const usesSelf = selfUsedHelper(2);',
        'export const ab = 1;',
      ].join('\n')
    );
    fs.writeFileSync(
      path.join(fixture, 'shared', 'index.ts'),
      'export const BARREL_ONLY_CONST = 42;\n'
    );
    fs.writeFileSync(
      path.join(fixture, 'server', 'boot.ts'),
      'export async function startFromRoot() { return true; }\n'
    );
    fs.writeFileSync(
      path.join(fixture, 'server.ts'),
      "import { startFromRoot } from './server/boot.ts';\nstartFromRoot();\n"
    );
    fs.writeFileSync(
      path.join(fixture, 'worker', 'deadWorker.ts'),
      'export class DeadWorkerClass {}\n'
    );
    fs.writeFileSync(
      path.join(fixture, 'scripts', 'deadScript.mjs'),
      'export function deadScriptFn() { return 0; }\n'
    );

    const issues = findTrulyDeadExports(fixture);
    assert.ok(issues.some((i) => i.includes('shared/helpers.ts#DEAD_SHARED_REGEX')));
    assert.ok(issues.some((i) => i.includes('shared/helpers.ts#usesSelf')));
    assert.ok(issues.some((i) => i.includes('worker/deadWorker.ts#DeadWorkerClass')));
    assert.ok(issues.some((i) => i.includes('scripts/deadScript.mjs#deadScriptFn')));

    // Self-referenced, root-referenced, short (< 3 chars), and barrel exports must NOT be flagged
    assert.ok(!issues.some((i) => i.includes('selfUsedHelper')));
    assert.ok(!issues.some((i) => i.includes('startFromRoot')));
    assert.ok(!issues.some((i) => i.includes('#ab')));
    assert.ok(!issues.some((i) => i.includes('BARREL_ONLY_CONST')));
  } finally {
    fs.rmSync(fixture, { recursive: true, force: true });
  }
});

test('Dual Static+Dynamic Import Guard catches ineffective lazy imports while allowing type-only static imports', () => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'learning-dual-import-'));
  try {
    fs.mkdirSync(path.join(fixture, 'src', 'components'), { recursive: true });

    fs.writeFileSync(
      path.join(fixture, 'src', 'components', 'BadView.tsx'),
      [
        "import { SmallWidget } from './HeavyDrawer';",
        "const HeavyDrawer = lazy(() => import('./HeavyDrawer'));",
        'export const BadView = () => [SmallWidget, HeavyDrawer];',
      ].join('\n')
    );

    fs.writeFileSync(
      path.join(fixture, 'src', 'components', 'GoodTypeOnlyView.tsx'),
      [
        "import type { HeavyDrawerProps } from './HeavyDrawer';",
        "import { type OtherType } from './OtherModal';",
        "const HeavyDrawer = lazy(() => import('./HeavyDrawer'));",
        "const OtherModal = lazy(() => import('./OtherModal'));",
        'export type Props = HeavyDrawerProps | OtherType;',
        'export const GoodTypeOnlyView = () => [HeavyDrawer, OtherModal];',
      ].join('\n')
    );

    const issues = findIneffectiveDynamicImports(fixture);
    assert.equal(issues.length, 1, issues.join('\n'));
    assert.ok(issues[0].includes('src/components/BadView.tsx'));
    assert.ok(issues[0].includes("'./HeavyDrawer'"));
    assert.ok(!issues.some((i) => i.includes('GoodTypeOnlyView.tsx')));
  } finally {
    fs.rmSync(fixture, { recursive: true, force: true });
  }
});
