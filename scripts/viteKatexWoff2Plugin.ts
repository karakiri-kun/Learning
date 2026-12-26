import type { Plugin } from 'vite';

const LEGACY_KATEX_FONT_SRC_RE =
  /,\s*url\(\s*['"]?[^)'"]*KaTeX_[^)'"]*\.(?:woff|ttf)['"]?\s*\)\s*format\(\s*['"](?:woff|truetype)['"]\s*\)/gi;

/** Returns true when a Vite module ID points to KaTeX's stylesheet. */
export function isKatexCssModule(id: string): boolean {
  const cleanId = id.split('?')[0].replace(/\\/g, '/');
  return /(?:^|\/)katex(?:\.min)?\.css$/i.test(cleanId);
}

/**
 * Strips legacy `.woff` and `.ttf` `@font-face` `src` fallbacks from KaTeX CSS,
 * retaining only the `.woff2` entries so Vite does not emit 40 unused font files.
 */
export function stripLegacyKatexFonts(css: string): string {
  return css.replace(LEGACY_KATEX_FONT_SRC_RE, '');
}

/**
 * Vite build plugin that removes legacy `.woff` and `.ttf` font references from
 * KaTeX CSS before Vite's CSS asset resolver emits them into `dist/assets/`.
 */
export function createKatexWoff2OnlyPlugin(): Plugin {
  return {
    name: 'mastery-katex-woff2-only',
    apply: 'build',
    enforce: 'pre',
    transform(code, id) {
      if (!isKatexCssModule(id)) return null;
      const transformed = stripLegacyKatexFonts(code);
      if (transformed === code) return null;
      return { code: transformed, map: null };
    },
  };
}
