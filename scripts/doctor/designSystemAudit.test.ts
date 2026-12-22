import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  MAX_LEGACY_MICRO_TEXT_OCCURRENCES,
  MAX_LEGACY_UI_HEX_OCCURRENCES,
  runDesignSystemAudit,
} from './designSystemAudit.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function withTempRepo(setup: (dir: string) => void): void {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mw-design-audit-'));
  try {
    setup(tmpDir);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function writeFile(root: string, relPath: string, content: string): void {
  const fullPath = path.join(root, relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content, 'utf8');
}

function seedSyncedShell(dir: string, canvasHex = '#090B0F', metaHex = canvasHex, bodyHex = canvasHex): void {
  writeFile(dir, 'src/index.css', `:root {\n  --surface-canvas: ${canvasHex};\n}\n`);
  writeFile(
    dir,
    'index.html',
    `<html><head><meta name="theme-color" content="${metaHex}" /></head><body class="bg-[${bodyHex}] text-[#F5F7FA]"></body></html>\n`
  );
}

test('runDesignSystemAudit passes on the live repository with exact synced canvas token', () => {
  const result = runDesignSystemAudit(REPO_ROOT);
  assert.deepEqual(result.issues, [], result.issues.join('\n'));
  assert.equal(result.canvasHex, '#090B0F');
  assert.ok(result.uiHexCount <= MAX_LEGACY_UI_HEX_OCCURRENCES);
  assert.ok(result.microTextCount <= MAX_LEGACY_MICRO_TEXT_OCCURRENCES);
  assert.equal(result.legacyVarTokenCount, 0);
});

test('runDesignSystemAudit flags canvas mismatch between index.css and index.html', () => {
  withTempRepo((dir) => {
    seedSyncedShell(dir, '#090B0F', '#0D0F13', '#11151D');
    const result = runDesignSystemAudit(dir, { maxLegacyUiHex: 0, maxLegacyMicroText: 0 });
    assert.equal(result.issues.length, 2, result.issues.join('\n'));
    assert.ok(result.issues.some((m) => m.includes('theme-color') && m.includes('#0D0F13')));
    assert.ok(result.issues.some((m) => m.includes('<body>') && m.includes('#11151D')));
  });
});

test('runDesignSystemAudit flags hardcoded UI hex regressions while excluding data-viz and tests', () => {
  withTempRepo((dir) => {
    seedSyncedShell(dir);
    writeFile(dir, 'src/components/Panel.tsx', 'export const P = () => <div className="bg-[#112233] text-[#445566]" />;');
    writeFile(dir, 'src/components/WaveSvg.tsx', 'export const S = () => <svg fill="#AABBCC" />;');
    writeFile(dir, 'src/components/ChartVisualizer.tsx', 'export const V = () => <div data-c="#DDEEFF" />;');
    writeFile(dir, 'src/components/Panel.test.tsx', 'export const T = "#998877";');

    const result = runDesignSystemAudit(dir, { maxLegacyUiHex: 1, maxLegacyMicroText: 0 });
    assert.equal(result.uiHexCount, 2);
    assert.equal(result.uiHexFileCount, 1);
    assert.equal(result.issues.length, 1);
    assert.match(result.issues[0], /Hardcoded UI hex regression: found 2/);
  });
});

test('runDesignSystemAudit flags sub-11px and half-pixel font-size regressions', () => {
  withTempRepo((dir) => {
    seedSyncedShell(dir);
    writeFile(
      dir,
      'src/components/Labels.tsx',
      'export const L = () => <><span className="text-[10px]" /><span className="text-[13.5px]" /><span className="text-[11px]" /></>;'
    );
    writeFile(dir, 'src/components/Labels.test.tsx', 'export const ignore = "text-[9px]";');

    const result = runDesignSystemAudit(dir, { maxLegacyUiHex: 0, maxLegacyMicroText: 1 });
    assert.equal(result.microTextCount, 2);
    assert.equal(result.microTextFileCount, 1);
    assert.equal(result.issues.length, 1);
    assert.match(result.issues[0], /Micro\/half-pixel typography regression: found 2/);
  });
});

test('runDesignSystemAudit flags legacy [var(--...)] token syntax regressions', () => {
  withTempRepo((dir) => {
    seedSyncedShell(dir);
    writeFile(
      dir,
      'src/components/TokenPanel.tsx',
      'export const T = () => <div className="bg-[var(--surface-panel)] text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] bg-[var(--surface-code)]" />;'
    );
    writeFile(dir, 'src/components/TokenPanel.test.tsx', 'export const ignore = "text-[var(--text-primary)]";');

    const result = runDesignSystemAudit(dir, { maxLegacyUiHex: 0, maxLegacyMicroText: 0 });
    assert.equal(result.legacyVarTokenCount, 3);
    assert.equal(result.legacyVarTokenFileCount, 1);
    assert.equal(result.issues.length, 1);
    assert.match(result.issues[0], /Legacy \[var\(--\.\.\.\)\] token syntax regression: found 3/);
  });
});
