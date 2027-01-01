import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  MAX_LEGACY_ARBITRARY_MAX_WIDTH_OCCURRENCES,
  MAX_LEGACY_ARBITRARY_RADIUS_OCCURRENCES,
  MAX_LEGACY_ARBITRARY_TEXT_SIZE_OCCURRENCES,
  MAX_LEGACY_MICRO_TEXT_OCCURRENCES,
  MAX_LEGACY_NEUTRAL_PALETTE_OCCURRENCES,
  MAX_LEGACY_UI_HEX_OCCURRENCES,
  runStylingAudit,
} from './stylingAudit.ts';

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
  writeFile(
    dir,
    'src/index.css',
    `@theme {\n  --font-display: "Inter", ui-sans-serif, system-ui, sans-serif;\n  --font-sans: "Inter", ui-sans-serif, system-ui, sans-serif;\n}\n:root {\n  --surface-canvas: ${canvasHex};\n}\nhtml { -webkit-font-smoothing: antialiased; }\nh1 { text-wrap: balance; }\np { text-wrap: pretty; }\n`
  );
  writeFile(
    dir,
    'index.html',
    `<html><head><meta name="theme-color" content="${metaHex}" /></head><body class="bg-[${bodyHex}] text-[#F5F7FA]"></body></html>\n`
  );
}

test('runStylingAudit passes on the live repository with exact synced canvas token', () => {
  const result = runStylingAudit(REPO_ROOT);
  assert.deepEqual(result.issues, [], result.issues.join('\n'));
  assert.equal(result.canvasHex, '#090B0F');
  assert.equal(result.uiHexCount, 0);
  assert.equal(MAX_LEGACY_UI_HEX_OCCURRENCES, 0);
  assert.equal(result.microTextCount, 0);
  assert.equal(MAX_LEGACY_MICRO_TEXT_OCCURRENCES, 0);
  assert.equal(result.legacyVarTokenCount, 0);
  assert.equal(result.neutralPaletteCount, 0);
  assert.equal(MAX_LEGACY_NEUTRAL_PALETTE_OCCURRENCES, 0);
  assert.equal(result.arbitraryRadiusCount, 0);
  assert.equal(MAX_LEGACY_ARBITRARY_RADIUS_OCCURRENCES, 0);
  assert.equal(result.arbitraryTextSizeCount, 0);
  assert.equal(MAX_LEGACY_ARBITRARY_TEXT_SIZE_OCCURRENCES, 0);
  assert.equal(result.arbitraryMaxWidthCount, 0);
  assert.equal(MAX_LEGACY_ARBITRARY_MAX_WIDTH_OCCURRENCES, 0);
  assert.equal(result.crampedHeadingStackCount, 0);
  assert.equal(result.crampedParagraphLeadingCount, 0);
});

test('runStylingAudit flags canvas mismatch between index.css and index.html', () => {
  withTempRepo((dir) => {
    seedSyncedShell(dir, '#090B0F', '#0D0F13', '#11151D');
    const result = runStylingAudit(dir, { maxLegacyUiHex: 0, maxLegacyMicroText: 0 });
    assert.equal(result.issues.length, 2, result.issues.join('\n'));
    assert.ok(result.issues.some((m) => m.includes('theme-color') && m.includes('#0D0F13')));
    assert.ok(result.issues.some((m) => m.includes('<body>') && m.includes('#11151D')));
  });
});

test('runStylingAudit flags hardcoded UI hex regressions while excluding data-viz and tests', () => {
  withTempRepo((dir) => {
    seedSyncedShell(dir);
    writeFile(dir, 'src/components/Panel.tsx', 'export const P = () => <div className="bg-[#112233] text-[#445566]" />;');
    writeFile(dir, 'src/components/WaveSvg.tsx', 'export const S = () => <svg viewBox="0 0 24 24" fill="#AABBCC" />;');
    writeFile(dir, 'src/components/ChartVisualizer.tsx', 'export const V = () => <div data-c="#DDEEFF" />;');
    writeFile(dir, 'src/components/Panel.test.tsx', 'export const T = "#998877";');

    const result = runStylingAudit(dir, { maxLegacyUiHex: 1, maxLegacyMicroText: 0 });
    assert.equal(result.uiHexCount, 2);
    assert.equal(result.uiHexFileCount, 1);
    assert.equal(result.issues.length, 1);
    assert.match(result.issues[0], /Hardcoded UI hex regression: found 2/);
  });
});

test('runStylingAudit flags sub-11px and half-pixel font-size regressions', () => {
  withTempRepo((dir) => {
    seedSyncedShell(dir);
    writeFile(
      dir,
      'src/components/Labels.tsx',
      'export const L = () => <><span className="text-[10px]" /><span className="text-[13.5px]" /><span className="text-[11px]" /></>;'
    );
    writeFile(dir, 'src/components/Labels.test.tsx', 'export const ignore = "text-[9px]";');

    const result = runStylingAudit(dir, { maxLegacyUiHex: 0, maxLegacyMicroText: 1 });
    assert.equal(result.microTextCount, 2);
    assert.equal(result.microTextFileCount, 1);
    assert.equal(result.issues.length, 1);
    assert.match(result.issues[0], /Micro\/half-pixel typography regression: found 2/);
  });
});

test('runStylingAudit flags legacy [var(--...)] token syntax regressions', () => {
  withTempRepo((dir) => {
    seedSyncedShell(dir);
    writeFile(
      dir,
      'src/components/TokenPanel.tsx',
      'export const T = () => <div className="bg-[var(--surface-panel)] text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] bg-[var(--surface-code)]" />;'
    );
    writeFile(dir, 'src/components/TokenPanel.test.tsx', 'export const ignore = "text-[var(--text-primary)]";');

    const result = runStylingAudit(dir, { maxLegacyUiHex: 0, maxLegacyMicroText: 0 });
    assert.equal(result.legacyVarTokenCount, 3);
    assert.equal(result.legacyVarTokenFileCount, 1);
    assert.equal(result.issues.length, 1);
    assert.match(result.issues[0], /Legacy \[var\(--\.\.\.\)\] token syntax regression: found 3/);
  });
});

test('runStylingAudit flags raw neutral Tailwind palette regressions', () => {
  withTempRepo((dir) => {
    seedSyncedShell(dir);
    writeFile(
      dir,
      'src/components/NeutralCard.tsx',
      'export const C = () => <div className="bg-slate-900/80 text-zinc-400 border-gray-700 bg-surface-panel" />;'
    );
    writeFile(dir, 'src/components/NeutralCard.test.tsx', 'export const ignore = "bg-slate-800";');

    const result = runStylingAudit(dir, { maxLegacyNeutralPalette: 2 });
    assert.equal(result.neutralPaletteCount, 3);
    assert.equal(result.neutralPaletteFileCount, 1);
    assert.equal(result.issues.length, 1);
    assert.match(result.issues[0], /Raw neutral Tailwind palette regression: found 3/);
  });
});

test('runStylingAudit flags arbitrary pixel border-radius regressions', () => {
  withTempRepo((dir) => {
    seedSyncedShell(dir);
    writeFile(
      dir,
      'src/components/Box.tsx',
      'export const B = () => <div className="rounded-[4px] rounded-[12.5px] rounded-xl" />;'
    );
    writeFile(dir, 'src/components/Box.test.tsx', 'export const ignore = "rounded-[6px]";');

    const result = runStylingAudit(dir, { maxLegacyArbitraryRadius: 1 });
    assert.equal(result.arbitraryRadiusCount, 2);
    assert.equal(result.arbitraryRadiusFileCount, 1);
    assert.equal(result.issues.length, 1);
    assert.match(result.issues[0], /Arbitrary pixel border-radius regression: found 2/);
  });
});

test('runStylingAudit flags non-canonical arbitrary font-size regressions while keeping text-[11px] separate', () => {
  withTempRepo((dir) => {
    seedSyncedShell(dir);
    writeFile(
      dir,
      'src/components/TypeSample.tsx',
      'export const T = () => <><span className="text-[12.5px]" /><span className="text-[15px]" /><span className="text-[24px]" /><span className="text-[11px]" /><span className="text-sm" /></>;'
    );
    writeFile(dir, 'src/components/TypeSample.test.tsx', 'export const ignore = "text-[14px]";');

    const result = runStylingAudit(dir, { maxLegacyArbitraryTextSize: 2 });
    assert.equal(result.arbitraryTextSizeCount, 3);
    assert.equal(result.arbitraryTextSizeFileCount, 1);
    assert.equal(result.issues.length, 1);
    assert.match(result.issues[0], /Non-canonical arbitrary font-size regression: found 3/);
  });
});

test('runStylingAudit flags arbitrary page container max-w-[...px] regressions', () => {
  withTempRepo((dir) => {
    seedSyncedShell(dir);
    writeFile(
      dir,
      'src/components/LayoutShell.tsx',
      'export const L = () => <div className="max-w-[660px] max-w-[1340px] max-w-6xl max-w-[48px]" />;'
    );
    writeFile(dir, 'src/components/LayoutShell.test.tsx', 'export const ignore = "max-w-[1060px]";');

    const result = runStylingAudit(dir, { maxLegacyArbitraryMaxWidth: 1 });
    assert.equal(result.arbitraryMaxWidthCount, 2);
    assert.equal(result.arbitraryMaxWidthFileCount, 1);
    assert.equal(result.issues.length, 1);
    assert.match(result.issues[0], /Arbitrary page container width regression: found 2/);
  });
});

test('runStylingAudit flags static TYPE_BADGE maps using tone or brand-accent classes', () => {
  withTempRepo((dir) => {
    seedSyncedShell(dir);
    writeFile(
      dir,
      'src/components/EntityList.tsx',
      `const ENTITY_TYPE_BADGE: Record<string, string> = {\n  primary: 'border-tone-ok/30 text-tone-ok',\n  special: 'border-brand-accent/30 text-brand-accent',\n};\nexport const EntityList = () => <span className={ENTITY_TYPE_BADGE.primary} />;\n`
    );

    const result = runStylingAudit(dir);
    assert.ok(
      result.issues.some((m) => m.includes('ENTITY_TYPE_BADGE') && m.includes('Monochrome taxonomy badge regression')),
      result.issues.join('\n')
    );
  });
});

test('runStylingAudit flags missing base typography ergonomics declarations in index.css', () => {
  withTempRepo((dir) => {
    writeFile(
      dir,
      'src/index.css',
      '@theme {\n  --font-display: "Inter", sans-serif;\n  --font-sans: "Inter", sans-serif;\n}\n:root {\n  --surface-canvas: #090B0F;\n}\n'
    );
    writeFile(
      dir,
      'index.html',
      '<html><head><meta name="theme-color" content="#090B0F" /></head><body class="bg-[#090B0F]"></body></html>\n'
    );
    const result = runStylingAudit(dir);
    assert.equal(result.issues.length, 3);
    assert.ok(result.issues.some((m) => m.includes('text-wrap: pretty')));
    assert.ok(result.issues.some((m) => m.includes('text-wrap: balance')));
    assert.ok(result.issues.some((m) => m.includes('-webkit-font-smoothing: antialiased')));
  });
});

test('runStylingAudit flags cramped heading stacks and leading-snug paragraphs', () => {
  withTempRepo((dir) => {
    seedSyncedShell(dir);
    writeFile(
      dir,
      'src/components/Cramped.tsx',
      'export const C = () => (\n  <div className="space-y-0.5 max-w-prose">\n    <h2>Title</h2>\n    <p className="text-sm leading-snug">Copy</p>\n  </div>\n);\n'
    );
    writeFile(
      dir,
      'src/components/Cramped.test.tsx',
      'export const ignore = `<div className="space-y-0.5"><h1>X</h1><p className="leading-snug">Y</p></div>`;'
    );
    const result = runStylingAudit(dir);
    assert.equal(result.crampedHeadingStackCount, 1);
    assert.equal(result.crampedParagraphLeadingCount, 1);
    assert.equal(result.issues.length, 2);
    assert.ok(result.issues.some((m) => m.includes('Heading rhythm regression')));
    assert.ok(result.issues.some((m) => m.includes('Paragraph leading regression')));
  });
});

test('runStylingAudit flags font-mono on TopicModeHeader itemSubtitle', () => {
  withTempRepo((dir) => {
    seedSyncedShell(dir);
    writeFile(
      dir,
      'src/components/navigation/TopicModeHeader.tsx',
      'export const H = ({ itemSubtitle }: { itemSubtitle: string }) => <span className="hidden md:inline font-mono text-ink-muted truncate">{itemSubtitle}</span>;'
    );
    const result = runStylingAudit(dir);
    assert.equal(result.issues.length, 1);
    assert.ok(result.issues[0].includes('Font-role regression'));
  });
});

test('runStylingAudit flags foundation chapter subtitles exceeding 105 characters', () => {
  withTempRepo((dir) => {
    seedSyncedShell(dir);
    writeFile(
      dir,
      'src/utils/math/foundationsEngine.ts',
      `export const x = { subtitle: '${'a'.repeat(106)}' };\n`
    );
    writeFile(
      dir,
      'src/components/math/foundationLabRegistry.tsx',
      `export const y = { subtitle: '${'b'.repeat(105)}' };\n`
    );
    const result = runStylingAudit(dir);
    assert.equal(result.issues.length, 1);
    assert.ok(result.issues[0].includes('Subtitle copy-economy regression'));
  });
});

test('runStylingAudit flags legacy font stacks or positive html letter-spacing in src/index.css', () => {
  withTempRepo((dir) => {
    seedSyncedShell(dir);
    writeFile(
      dir,
      'src/index.css',
      `@theme {\n  --font-display: "Bricolage Grotesque", sans-serif;\n  --font-sans: "Plus Jakarta Sans", sans-serif;\n}\n:root {\n  --surface-canvas: #090B0F;\n}\nhtml { letter-spacing: 0.004em; -webkit-font-smoothing: antialiased; }\nh1 { text-wrap: balance; }\np { text-wrap: pretty; }\n`
    );
    const result = runStylingAudit(dir);
    assert.equal(result.issues.length, 3);
    assert.ok(result.issues.every((m) => m.includes('Canonical typeface regression')));
  });
});

test('runStylingAudit flags text-ink-secondary subtitle under h1/h2 across src/components', () => {
  withTempRepo((dir) => {
    seedSyncedShell(dir);
    writeFile(
      dir,
      'src/components/SomeModal.tsx',
      '<div><h1>Title</h1><p className="text-sm leading-relaxed text-ink-secondary">Subtitle</p></div>'
    );
    writeFile(
      dir,
      'src/components/SomeModal.test.tsx',
      'export const ignore = `<h2>T</h2><p className="text-ink-secondary">S</p>`;'
    );
    const result = runStylingAudit(dir);
    assert.equal(result.issues.length, 1);
    assert.match(result.issues[0], /Ink hierarchy regression: found 1/);
  });
});

test('runStylingAudit flags font-mono on h1/h2/h3 headings across src/components', () => {
  withTempRepo((dir) => {
    seedSyncedShell(dir);
    writeFile(
      dir,
      'src/components/SectionHeader.tsx',
      '<div><h2 className="text-xs font-mono uppercase text-ink-muted">Heading</h2></div>'
    );
    writeFile(
      dir,
      'src/components/SectionHeader.test.tsx',
      'export const ignore = `<h3 className="font-mono">X</h3>`;'
    );
    const result = runStylingAudit(dir);
    assert.equal(result.issues.length, 1);
    assert.match(result.issues[0], /Font-role regression: found 1/);
  });
});

test('runStylingAudit flags inline borderColor overrides in Tier-1/Tier-2 lobby card grids', () => {
  withTempRepo((dir) => {
    seedSyncedShell(dir);
    writeFile(
      dir,
      'src/components/home/HomeCourseBentoGrid.tsx',
      'export const G = () => <button style={{ borderColor: "#ffffff55" }} />;'
    );
    const result = runStylingAudit(dir);
    assert.equal(result.issues.length, 1);
    assert.match(result.issues[0], /Border discipline regression: src\/components\/home\/HomeCourseBentoGrid\.tsx/);
  });
});

test('runStylingAudit flags inline <svg> elements missing explicit viewBox', () => {
  withTempRepo((dir) => {
    seedSyncedShell(dir);
    writeFile(
      dir,
      'src/components/Diagram.tsx',
      'export const D = () => <svg className="w-6 h-6"><circle cx="12" cy="12" r="10" /></svg>;'
    );
    writeFile(
      dir,
      'src/components/DiagramOk.tsx',
      'export const Ok = () => <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" /></svg>;'
    );
    const result = runStylingAudit(dir);
    assert.equal(result.issues.length, 1);
    assert.match(result.issues[0], /SVG viewBox regression: found 1/);
  });
});

test('runStylingAudit flags undefined semantic color utilities when @theme declares --color-* tokens', () => {
  withTempRepo((dir) => {
    seedSyncedShell(dir);
    writeFile(
      dir,
      'src/index.css',
      `@theme {\n  --font-display: "Inter", sans-serif;\n  --font-sans: "Inter", sans-serif;\n  --color-brand-accent: var(--brand-accent);\n}\n:root {\n  --surface-canvas: #090B0F;\n}\nhtml { -webkit-font-smoothing: antialiased; }\nh1 { text-wrap: balance; }\np { text-wrap: pretty; }\n`
    );
    writeFile(
      dir,
      'src/components/PhantomToken.tsx',
      'export const P = () => <button className="bg-accent-amber text-brand-accent">Go</button>;'
    );
    const result = runStylingAudit(dir);
    assert.equal(result.issues.length, 1);
    assert.match(result.issues[0], /Undefined semantic token regression in src\/components\/PhantomToken\.tsx: accent-amber/);
  });
});

test('runStylingAudit flags non-neutral hues or status tones inside monochrome resting chrome', () => {
  withTempRepo((dir) => {
    seedSyncedShell(dir);
    writeFile(
      dir,
      'src/components/UtilityBar.tsx',
      'export const U = () => <div data-chrome-scope="resting-utility"><button className="text-sky-400">A</button><button className="text-tone-ok">B</button></div>;'
    );
    const result = runStylingAudit(dir);
    assert.equal(result.issues.length, 1);
    assert.match(result.issues[0], /Monochrome resting chrome regression: src\/components\/UtilityBar\.tsx/);
    assert.match(result.issues[0], /text-sky-400/);
    assert.match(result.issues[0], /text-tone-ok/);
  });
});

test('runStylingAudit flags static emerald text on font-mono KPI <p> readouts', () => {
  withTempRepo((dir) => {
    seedSyncedShell(dir);
    writeFile(
      dir,
      'src/components/KpiCard.tsx',
      'export const K = () => <p className="text-base font-semibold font-mono text-emerald-400">$0.00</p>;'
    );
    const result = runStylingAudit(dir);
    assert.equal(result.issues.length, 1);
    assert.match(result.issues[0], /Static KPI polarity regression: src\/components\/KpiCard\.tsx/);
  });
});
