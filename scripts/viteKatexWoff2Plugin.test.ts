import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  createKatexWoff2OnlyPlugin,
  isKatexCssModule,
  stripLegacyKatexFonts,
} from './viteKatexWoff2Plugin.ts';

test('stripLegacyKatexFonts removes .woff and .ttf while preserving .woff2 and font metadata', () => {
  const minified =
    '@font-face{font-display:block;font-family:KaTeX_AMS;font-style:normal;font-weight:400;' +
    'src:url(fonts/KaTeX_AMS-Regular.woff2) format("woff2"),' +
    'url(fonts/KaTeX_AMS-Regular.woff) format("woff"),' +
    'url(fonts/KaTeX_AMS-Regular.ttf) format("truetype")}';

  const result = stripLegacyKatexFonts(minified);
  assert.equal(
    result,
    '@font-face{font-display:block;font-family:KaTeX_AMS;font-style:normal;font-weight:400;' +
      'src:url(fonts/KaTeX_AMS-Regular.woff2) format("woff2")}'
  );
  assert.ok(result.includes('font-family:KaTeX_AMS'));
  assert.ok(result.includes('font-style:normal'));
  assert.ok(result.includes('font-weight:400'));
  assert.ok(!result.includes('.woff)'));
  assert.ok(!result.includes('.ttf)'));
});

test('stripLegacyKatexFonts handles unminified whitespace and single or double quotes', () => {
  const unminified = `@font-face {
  font-family: 'KaTeX_Main';
  font-style: italic;
  font-weight: 700;
  src: url("fonts/KaTeX_Main-BoldItalic.woff2") format('woff2'),
       url('fonts/KaTeX_Main-BoldItalic.woff') format("woff"),
       url("fonts/KaTeX_Main-BoldItalic.ttf") format('truetype');
}`;

  const result = stripLegacyKatexFonts(unminified);
  assert.ok(result.includes(`url("fonts/KaTeX_Main-BoldItalic.woff2") format('woff2');`));
  assert.ok(result.includes(`font-family: 'KaTeX_Main';`));
  assert.ok(result.includes('font-style: italic;'));
  assert.ok(result.includes('font-weight: 700;'));
  assert.ok(!result.includes('format("woff")'));
  assert.ok(!result.includes(`format('truetype')`));
});

test('isKatexCssModule matches katex.min.css and katex.css across platforms and ignores other CSS', () => {
  assert.equal(isKatexCssModule('/repo/node_modules/katex/dist/katex.min.css'), true);
  assert.equal(isKatexCssModule('C:\\repo\\node_modules\\katex\\dist\\katex.css?direct'), true);
  assert.equal(isKatexCssModule('/repo/src/index.css'), false);
  assert.equal(isKatexCssModule('/repo/node_modules/katex/dist/katex.mjs'), false);
});

test('createKatexWoff2OnlyPlugin transforms real katex.min.css to woff2-only', () => {
  const katexCssPath = path.resolve(import.meta.dirname, '..', 'node_modules/katex/dist/katex.min.css');
  const rawCss = fs.readFileSync(katexCssPath, 'utf8');
  const plugin = createKatexWoff2OnlyPlugin();
  const transform =
    typeof plugin.transform === 'function' ? plugin.transform : plugin.transform?.handler;
  assert.equal(typeof transform, 'function');

  const out = (transform as (code: string, id: string) => { code: string } | null)(
    rawCss,
    katexCssPath
  );
  assert.ok(out && typeof out === 'object' && 'code' in out);
  const code = String(out.code);

  const woff2Count = (code.match(/KaTeX_[^)]+\.woff2/g) ?? []).length;
  const woffCount = (code.match(/KaTeX_[^)]+\.woff\b/g) ?? []).length;
  const ttfCount = (code.match(/KaTeX_[^)]+\.ttf\b/g) ?? []).length;

  assert.equal(woff2Count, 20);
  assert.equal(woffCount, 0);
  assert.equal(ttfCount, 0);
});
