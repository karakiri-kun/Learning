/**
 * Styling System Hygiene Audit (`scripts/doctor/stylingAudit.ts`).
 *
 * Permanent Doctor Check [17] enforcing 8 structural styling & layout invariants
 * from `docs/STYLING_STANDARD.md` and `docs/LAYOUT_STANDARD.md`:
 *  1. Canvas Token Sync Guard — `--surface-canvas` in `src/index.css` must match
 *     `index.html`'s `<meta name="theme-color">` and `<body class="bg-[#...]">` exactly.
 *  2. Ratcheting Hardcoded-Hex Guard — non-test UI components in `src/components/**\/*.tsx`
 *     (excluding data-viz/SVG files) may not exceed `MAX_LEGACY_UI_HEX_OCCURRENCES`.
 *  3. Ratcheting Micro/Half-Pixel Typography Guard — non-test `src/components/**\/*.tsx`
 *     may not exceed `MAX_LEGACY_MICRO_TEXT_OCCURRENCES` sub-11px or half-pixel font classes.
 *  4. Zero Legacy `[var(--...)]` Token Guard — non-test `src/components/**\/*.tsx` must use
 *     `@theme` utility classes (`bg-surface-*`, `text-ink-*`, `border-subtle/strong`) instead
 *     of redundant arbitrary `[var(--...)]` syntax.
 *  5. Ratcheting Raw Neutral Tailwind Palette Guard — non-test `src/components/**\/*.tsx`
 *     may not exceed `MAX_LEGACY_NEUTRAL_PALETTE_OCCURRENCES` raw `slate|zinc|gray` utilities.
 *  6. Ratcheting Arbitrary Pixel Border-Radius Guard — non-test `src/components/**\/*.tsx`
 *     may not exceed `MAX_LEGACY_ARBITRARY_RADIUS_OCCURRENCES` `rounded-[...px]` classes.
 *  7. Ratcheting Non-Canonical Arbitrary Font-Size Guard — non-test `src/components/**\/*.tsx`
 *     may not exceed `MAX_LEGACY_ARBITRARY_TEXT_SIZE_OCCURRENCES` `text-[12..24px]` classes.
 *  8. Ratcheting Arbitrary Page Container Width Guard — non-test `src/components/**\/*.tsx`
 *     may not exceed `MAX_LEGACY_ARBITRARY_MAX_WIDTH_OCCURRENCES` `max-w-[...px]` containers.
 */
import { createRepoSnapshot, type RepoSnapshot } from './repoSnapshot.ts';
import { auditMonochromeRestingChrome } from './monochromeChromeAudit.ts';

export const MAX_LEGACY_UI_HEX_OCCURRENCES = 0;
export const MAX_LEGACY_MICRO_TEXT_OCCURRENCES = 0;
export const MAX_LEGACY_NEUTRAL_PALETTE_OCCURRENCES = 0;
export const MAX_LEGACY_ARBITRARY_RADIUS_OCCURRENCES = 0;
export const MAX_LEGACY_ARBITRARY_TEXT_SIZE_OCCURRENCES = 0;
export const MAX_LEGACY_ARBITRARY_MAX_WIDTH_OCCURRENCES = 0;
export const MAX_FOUNDATION_SUBTITLE_CHARS = 105;

const DATA_VIZ_EXCLUDE_RE = /Svg|Specimen|Visualizer|Canvas|Plot|BitLab|AreaVisualizer/i;
const HEX_COLOR_RE = /#[0-9a-fA-F]{6}\b/g;
const MICRO_TEXT_RE = /text-\[(?:8|9|9\.5|10|10\.5|11\.5|13\.5|14\.5)px\]/g;
const LEGACY_VAR_TOKEN_RE =
  /(?:bg|text|border)-\[var\(--(?:surface-(?:canvas|panel|elevated|overlay|interactive)|text-(?:primary|secondary|muted)|border-(?:subtle|strong))\)\]/g;
const NEUTRAL_PALETTE_RE = /\b(?:bg|text|border)-(?:slate|zinc|gray)-\d+(?:\/\d+)?\b/g;
const ARBITRARY_RADIUS_RE = /\brounded-\[\d+(?:\.\d+)?px\]/g;
const ARBITRARY_TEXT_SIZE_RE = /\btext-\[(?:12|12\.5|13|14|15|16|17|18|19|20|21|22|23|24)px\]/g;
const ARBITRARY_MAX_WIDTH_RE = /\bmax-w-\[\d{3,4}px\]/g;
const CRAMPED_HEADING_STACK_RE = /\bspace-y-0\.5\b[^>]*>[\s\r\n]*<h[1-3]\b/g;
const CRAMPED_PARAGRAPH_LEADING_RE = /<p\b[^>]*\bleading-snug\b/g;
const HEADER_SUBTITLE_MONO_RE = /<span\b[^>]*\bfont-mono\b[^>]*>[\s\r\n]*\{itemSubtitle\}/;
const SUBTITLE_SECONDARY_INK_RE = /<h[12][^>]*>[\s\S]{0,220}<p[^>]*text-ink-secondary/g;
const HEADING_FONT_MONO_RE = /<h[123][^>]*font-mono/g;
const HTML_RULE_RE = /(?:^|\})\s*html\s*\{([^}]*)\}/;
const POSITIVE_LETTER_SPACING_RE = /letter-spacing\s*:\s*(?!-)(?:0*[1-9]|\d*\.[0-9]*[1-9])/;
const SUBTITLE_LITERAL_RE = /subtitle:\s*'([^']*)'/g;
const FOUNDATION_SUBTITLE_FILES = [
  'src/utils/math/foundationsEngine.ts',
  'src/components/math/foundationLabRegistry.tsx',
] as const;
const LOBBY_CARD_GRID_FILES = [
  'src/components/home/HomeCourseBentoGrid.tsx',
  'src/components/math/CourseTopicsBentoGrid.tsx',
  'src/components/code/RustCourseLobbyView.tsx',
] as const;
const INLINE_BORDER_COLOR_RE = /borderColor\s*:/;
const SVG_MISSING_VIEWBOX_RE = /<svg\b(?![^>]*\bviewBox\s*=)[^>]*>/g;
const SEMANTIC_COLOR_UTILITY_RE =
  /\b(?:bg|text|border|ring|outline|from|to|via|fill|stroke)-((?:surface|ink|tone|brand|accent)-[a-z0-9-]+)(?:\/[0-9]+)?\b/g;

function extractDeclaredThemeColors(snapshot: RepoSnapshot): Set<string> {
  const cssFile = snapshot.getFile('src/index.css');
  const declared = new Set<string>();
  if (!cssFile) return declared;
  const themeMatch = cssFile.content.match(/@theme\s*\{([\s\S]*?)\}/);
  if (!themeMatch) return declared;
  for (const match of themeMatch[1].matchAll(/--color-([a-z0-9-]+)\s*:/g)) {
    declared.add(match[1]);
  }
  return declared;
}

export interface StylingAuditOptions {
  maxLegacyUiHex?: number;
  maxLegacyMicroText?: number;
  maxLegacyNeutralPalette?: number;
  maxLegacyArbitraryRadius?: number;
  maxLegacyArbitraryTextSize?: number;
  maxLegacyArbitraryMaxWidth?: number;
  snapshot?: RepoSnapshot;
}

export interface StylingAuditResult {
  issues: string[];
  canvasHex: string | null;
  uiHexCount: number;
  uiHexFileCount: number;
  microTextCount: number;
  microTextFileCount: number;
  legacyVarTokenCount: number;
  legacyVarTokenFileCount: number;
  neutralPaletteCount: number;
  neutralPaletteFileCount: number;
  arbitraryRadiusCount: number;
  arbitraryRadiusFileCount: number;
  arbitraryTextSizeCount: number;
  arbitraryTextSizeFileCount: number;
  arbitraryMaxWidthCount: number;
  arbitraryMaxWidthFileCount: number;
  crampedHeadingStackCount: number;
  crampedParagraphLeadingCount: number;
}

function normalizeHex(hex: string): string {
  return hex.trim().toUpperCase();
}

function countMatches(source: string, pattern: RegExp): number {
  return source.match(pattern)?.length ?? 0;
}

function auditCanvasTokenSync(snapshot: RepoSnapshot): { issues: string[]; canvasHex: string | null } {
  const issues: string[] = [];
  const cssFile = snapshot.getFile('src/index.css');
  const htmlFile = snapshot.getFile('index.html');

  if (!cssFile) {
    return { issues: ['src/index.css not found for canvas token sync check.'], canvasHex: null };
  }
  if (!htmlFile) {
    return { issues: ['index.html not found for canvas token sync check.'], canvasHex: null };
  }

  const canvasMatch = cssFile.content.match(/--surface-canvas\s*:\s*(#[0-9a-fA-F]{6})\s*;/);
  if (!canvasMatch) {
    return {
      issues: ['Could not parse --surface-canvas (#RRGGBB) from src/index.css.'],
      canvasHex: null,
    };
  }
  const canvasHex = normalizeHex(canvasMatch[1]);

  const htmlSource = htmlFile.content;
  const metaMatch = htmlSource.match(/<meta\s+name="theme-color"\s+content="(#[0-9a-fA-F]{6})"/i);
  if (!metaMatch) {
    issues.push('index.html is missing <meta name="theme-color" content="#RRGGBB" />.');
  } else if (normalizeHex(metaMatch[1]) !== canvasHex) {
    issues.push(
      `Canvas token mismatch: index.html <meta name="theme-color"> is ${normalizeHex(metaMatch[1])}, expected ${canvasHex} (--surface-canvas).`
    );
  }

  const bodyClassMatch = htmlSource.match(/<body[^>]*class="([^"]*)"/i);
  const bodyBgMatch = bodyClassMatch?.[1].match(/(?:^|\s)bg-\[(#[0-9a-fA-F]{6})\](?=\s|$)/i);
  if (!bodyBgMatch) {
    issues.push('index.html <body> is missing bg-[#RRGGBB] canvas background class.');
  } else if (normalizeHex(bodyBgMatch[1]) !== canvasHex) {
    issues.push(
      `Canvas token mismatch: index.html <body> background is ${normalizeHex(bodyBgMatch[1])}, expected ${canvasHex} (--surface-canvas).`
    );
  }

  return { issues, canvasHex };
}

function auditTypographyErgonomics(
  snapshot: RepoSnapshot,
  componentFiles: Array<{ relPath: string; content: string }>
): { issues: string[]; crampedHeadingStackCount: number; crampedParagraphLeadingCount: number } {
  const issues: string[] = [];
  const cssFile = snapshot.getFile('src/index.css');
  if (!cssFile) {
    issues.push('src/index.css not found for typography ergonomics check.');
  } else {
    const css = cssFile.content;
    for (const req of ['text-wrap: pretty', 'text-wrap: balance', '-webkit-font-smoothing: antialiased']) {
      if (!css.includes(req)) {
        issues.push(`Typography ergonomics regression: src/index.css is missing "${req}".`);
      }
    }
    if (!/--font-display\s*:\s*"Inter"/.test(css) || !/--font-sans\s*:\s*"Inter"/.test(css)) {
      issues.push(
        'Canonical typeface regression: src/index.css must declare "Inter" for both --font-display and --font-sans.'
      );
    }
    if (/Bricolage Grotesque|Plus Jakarta Sans/.test(css)) {
      issues.push(
        'Canonical typeface regression: src/index.css must not reference legacy Bricolage Grotesque or Plus Jakarta Sans fonts.'
      );
    }
    const htmlBlock = css.match(HTML_RULE_RE)?.[1] ?? '';
    if (POSITIVE_LETTER_SPACING_RE.test(htmlBlock)) {
      issues.push(
        'Canonical typeface regression: src/index.css html block must not apply positive letter-spacing (Inter has native optical spacing).'
      );
    }
  }

  let crampedHeadingStackCount = 0;
  let crampedParagraphLeadingCount = 0;
  let subtitleSecondaryCount = 0;
  let headingMonoCount = 0;
  for (const file of componentFiles) {
    crampedHeadingStackCount += countMatches(file.content, CRAMPED_HEADING_STACK_RE);
    crampedParagraphLeadingCount += countMatches(file.content, CRAMPED_PARAGRAPH_LEADING_RE);
    subtitleSecondaryCount += countMatches(file.content, SUBTITLE_SECONDARY_INK_RE);
    headingMonoCount += countMatches(file.content, HEADING_FONT_MONO_RE);
  }
  if (crampedHeadingStackCount > 0) {
    issues.push(
      `Heading rhythm regression: found ${crampedHeadingStackCount} space-y-0.5 heading wrapper(s) in src/components (ceiling: 0). Use >= space-y-1.5 per docs/STYLING_STANDARD.md.`
    );
  }
  if (crampedParagraphLeadingCount > 0) {
    issues.push(
      `Paragraph leading regression: found ${crampedParagraphLeadingCount} <p> element(s) using leading-snug in src/components (ceiling: 0). Use leading-relaxed per docs/STYLING_STANDARD.md.`
    );
  }
  if (subtitleSecondaryCount > 0) {
    issues.push(
      `Ink hierarchy regression: found ${subtitleSecondaryCount} <h1|h2> subtitle <p> element(s) using text-ink-secondary in src/components (ceiling: 0). Use text-ink-muted per docs/STYLING_STANDARD.md.`
    );
  }
  if (headingMonoCount > 0) {
    issues.push(
      `Font-role regression: found ${headingMonoCount} <h1|h2|h3> heading(s) using font-mono in src/components (ceiling: 0). Use proportional sans per docs/STYLING_STANDARD.md.`
    );
  }
  const headerFile = snapshot.getFile('src/components/navigation/TopicModeHeader.tsx');
  if (headerFile && HEADER_SUBTITLE_MONO_RE.test(headerFile.content)) {
    issues.push(
      'Font-role regression: src/components/navigation/TopicModeHeader.tsx applies font-mono to {itemSubtitle}. Use proportional sans per docs/STYLING_STANDARD.md.'
    );
  }
  for (const relPath of FOUNDATION_SUBTITLE_FILES) {
    const file = snapshot.getFile(relPath);
    if (!file) continue;
    for (const match of file.content.matchAll(SUBTITLE_LITERAL_RE)) {
      const len = match[1].length;
      if (len > MAX_FOUNDATION_SUBTITLE_CHARS) {
        issues.push(
          `Subtitle copy-economy regression: ${relPath} has subtitle of ${len} chars (max ${MAX_FOUNDATION_SUBTITLE_CHARS}): "${match[1].slice(0, 40)}..."`
        );
      }
    }
  }
  return { issues, crampedHeadingStackCount, crampedParagraphLeadingCount };
}

/**
 * Runs all 8 permanent styling & layout hygiene invariants for Doctor Check [17].
 */
export function runStylingAudit(
  rootDir: string,
  options: StylingAuditOptions = {}
): StylingAuditResult {
  const snap = options.snapshot ?? createRepoSnapshot(rootDir);
  const maxHex = options.maxLegacyUiHex ?? MAX_LEGACY_UI_HEX_OCCURRENCES;
  const maxMicroText = options.maxLegacyMicroText ?? MAX_LEGACY_MICRO_TEXT_OCCURRENCES;
  const maxNeutralPalette =
    options.maxLegacyNeutralPalette ?? MAX_LEGACY_NEUTRAL_PALETTE_OCCURRENCES;
  const maxArbitraryRadius =
    options.maxLegacyArbitraryRadius ?? MAX_LEGACY_ARBITRARY_RADIUS_OCCURRENCES;
  const maxArbitraryTextSize =
    options.maxLegacyArbitraryTextSize ?? MAX_LEGACY_ARBITRARY_TEXT_SIZE_OCCURRENCES;
  const maxArbitraryMaxWidth =
    options.maxLegacyArbitraryMaxWidth ?? MAX_LEGACY_ARBITRARY_MAX_WIDTH_OCCURRENCES;

  const canvasResult = auditCanvasTokenSync(snap);
  const issues: string[] = [...canvasResult.issues];

  const componentFiles = snap.getFiles({
    dir: 'src/components',
    exts: ['.tsx'],
    includeTests: false,
  });
  let uiHexCount = 0;
  let uiHexFileCount = 0;
  let microTextCount = 0;
  let microTextFileCount = 0;
  let legacyVarTokenCount = 0;
  let legacyVarTokenFileCount = 0;
  let neutralPaletteCount = 0;
  let neutralPaletteFileCount = 0;
  let arbitraryRadiusCount = 0;
  let arbitraryRadiusFileCount = 0;
  let arbitraryTextSizeCount = 0;
  let arbitraryTextSizeFileCount = 0;
  let arbitraryMaxWidthCount = 0;
  let arbitraryMaxWidthFileCount = 0;

  for (const file of componentFiles) {
    const { relPath, content } = file;

    if (!DATA_VIZ_EXCLUDE_RE.test(relPath)) {
      const hexHits = countMatches(content, HEX_COLOR_RE);
      if (hexHits > 0) {
        uiHexCount += hexHits;
        uiHexFileCount += 1;
      }
    }

    const microHits = countMatches(content, MICRO_TEXT_RE);
    if (microHits > 0) {
      microTextCount += microHits;
      microTextFileCount += 1;
    }

    const legacyVarHits = countMatches(content, LEGACY_VAR_TOKEN_RE);
    if (legacyVarHits > 0) {
      legacyVarTokenCount += legacyVarHits;
      legacyVarTokenFileCount += 1;
    }

    const neutralHits = countMatches(content, NEUTRAL_PALETTE_RE);
    if (neutralHits > 0) {
      neutralPaletteCount += neutralHits;
      neutralPaletteFileCount += 1;
    }

    const radiusHits = countMatches(content, ARBITRARY_RADIUS_RE);
    if (radiusHits > 0) {
      arbitraryRadiusCount += radiusHits;
      arbitraryRadiusFileCount += 1;
    }

    const textSizeHits = countMatches(content, ARBITRARY_TEXT_SIZE_RE);
    if (textSizeHits > 0) {
      arbitraryTextSizeCount += textSizeHits;
      arbitraryTextSizeFileCount += 1;
    }

    const maxWidthHits = countMatches(content, ARBITRARY_MAX_WIDTH_RE);
    if (maxWidthHits > 0) {
      arbitraryMaxWidthCount += maxWidthHits;
      arbitraryMaxWidthFileCount += 1;
    }
  }

  if (uiHexCount > maxHex) {
    issues.push(
      `Hardcoded UI hex regression: found ${uiHexCount} #RRGGBB occurrences across ${uiHexFileCount} non-viz UI files (ceiling: ${maxHex}). Use @theme surface/ink/tone tokens instead.`
    );
  }

  if (microTextCount > maxMicroText) {
    issues.push(
      `Micro/half-pixel typography regression: found ${microTextCount} sub-11px or half-pixel text-[...] utilities across ${microTextFileCount} component files (ceiling: ${maxMicroText}). Use standard integer >= 11px type scale.`
    );
  }

  if (legacyVarTokenCount > 0) {
    issues.push(
      `Legacy [var(--...)] token syntax regression: found ${legacyVarTokenCount} occurrences across ${legacyVarTokenFileCount} component files (ceiling: 0). Use @theme utilities (bg-surface-*, text-ink-*, border-subtle, border-strong) instead.`
    );
  }

  if (neutralPaletteCount > maxNeutralPalette) {
    issues.push(
      `Raw neutral Tailwind palette regression: found ${neutralPaletteCount} slate/zinc/gray occurrences across ${neutralPaletteFileCount} component files (ceiling: ${maxNeutralPalette}). Use @theme tokens (bg-surface-*, text-ink-*, border-subtle/strong) per docs/STYLING_STANDARD.md.`
    );
  }

  if (arbitraryRadiusCount > maxArbitraryRadius) {
    issues.push(
      `Arbitrary pixel border-radius regression: found ${arbitraryRadiusCount} rounded-[...px] occurrences across ${arbitraryRadiusFileCount} component files (ceiling: ${maxArbitraryRadius}). Use canonical radius scale (rounded-md/lg/xl/2xl/full) per docs/STYLING_STANDARD.md.`
    );
  }

  if (arbitraryTextSizeCount > maxArbitraryTextSize) {
    issues.push(
      `Non-canonical arbitrary font-size regression: found ${arbitraryTextSizeCount} text-[12..24px] occurrences across ${arbitraryTextSizeFileCount} component files (ceiling: ${maxArbitraryTextSize}). Use Tailwind integer scale (text-xs..text-2xl) per docs/STYLING_STANDARD.md.`
    );
  }

  if (arbitraryMaxWidthCount > maxArbitraryMaxWidth) {
    issues.push(
      `Arbitrary page container width regression: found ${arbitraryMaxWidthCount} max-w-[...px] occurrences across ${arbitraryMaxWidthFileCount} component files (ceiling: ${maxArbitraryMaxWidth}). Use the 4-tier container width ladder (max-w-2xl, max-w-4xl, max-w-6xl, w-full) per docs/LAYOUT_STANDARD.md.`
    );
  }

  const typographyResult = auditTypographyErgonomics(snap, componentFiles);
  issues.push(...typographyResult.issues);

  for (const relPath of LOBBY_CARD_GRID_FILES) {
    const file = snap.getFile(relPath);
    if (file && INLINE_BORDER_COLOR_RE.test(file.content)) {
      issues.push(
        `Border discipline regression: ${relPath} applies inline borderColor override on peer lobby cards (ceiling: 0). Use uniform border-subtle / hover:border-strong per docs/STYLING_STANDARD.md.`
      );
    }
  }

  let missingViewBoxCount = 0;
  let missingViewBoxFileCount = 0;
  for (const file of componentFiles) {
    const hits = countMatches(file.content, SVG_MISSING_VIEWBOX_RE);
    if (hits > 0) {
      missingViewBoxCount += hits;
      missingViewBoxFileCount += 1;
    }
  }
  if (missingViewBoxCount > 0) {
    issues.push(
      `SVG viewBox regression: found ${missingViewBoxCount} inline <svg> element(s) missing explicit viewBox across ${missingViewBoxFileCount} component file(s) (ceiling: 0). Per docs/STYLING_STANDARD.md §5.`
    );
  }

  for (const file of componentFiles) {
    if (!file.content.includes('data-table-kind="comparative"')) continue;
    if (!file.content.includes('resolveComparativeTone')) {
      issues.push(
        `Comparative table regression: ${file.relPath} declares data-table-kind="comparative" without using resolveComparativeTone. Per docs/STYLING_STANDARD.md §1.`
      );
    }
    if (file.content.includes('resolveMetricToneClass')) {
      issues.push(
        `Comparative table regression: ${file.relPath} declares data-table-kind="comparative" and must not call resolveMetricToneClass. Use resolveComparativeTone per docs/STYLING_STANDARD.md §1.`
      );
    }
    if (!file.content.includes('tabular-nums')) {
      issues.push(
        `Comparative table regression: ${file.relPath} declares data-table-kind="comparative" without tabular-nums. Per docs/STYLING_STANDARD.md §1.`
      );
    }
  }

  for (const file of componentFiles) {
    if (!file.content.includes('data-testid="app-top-shell"')) continue;
    if (file.content.includes('--course-accent')) {
      issues.push(
        `Chrome-scope color sovereignty regression: ${file.relPath} declares data-testid="app-top-shell" and must not reference mutable --course-accent. Use immutable --brand-accent / semantic tokens per docs/STYLING_STANDARD.md §1.`
      );
    }
  }
  issues.push(...auditMonochromeRestingChrome(componentFiles));

  const declaredThemeColors = extractDeclaredThemeColors(snap);
  if (declaredThemeColors.size > 0) {
    const tsAndTsxComponents = snap.getFiles({
      dir: 'src/components',
      exts: ['.ts', '.tsx'],
      includeTests: false,
    });
    for (const file of tsAndTsxComponents) {
      const stripped = snap.getStrippedContent(file.relPath) ?? file.content;
      const unknownTokens = new Set<string>();
      for (const match of stripped.matchAll(SEMANTIC_COLOR_UTILITY_RE)) {
        const token = match[1];
        if (!declaredThemeColors.has(token)) {
          unknownTokens.add(token);
        }
      }
      if (unknownTokens.size > 0) {
        issues.push(
          `Undefined semantic token regression in ${file.relPath}: ${Array.from(unknownTokens).sort().join(', ')} not declared as --color-* in @theme (src/index.css). Per docs/STYLING_STANDARD.md §1.`
        );
      }
    }
  }

  return {
    issues,
    canvasHex: canvasResult.canvasHex,
    uiHexCount,
    uiHexFileCount,
    microTextCount,
    microTextFileCount,
    legacyVarTokenCount,
    legacyVarTokenFileCount,
    neutralPaletteCount,
    neutralPaletteFileCount,
    arbitraryRadiusCount,
    arbitraryRadiusFileCount,
    arbitraryTextSizeCount,
    arbitraryTextSizeFileCount,
    arbitraryMaxWidthCount,
    arbitraryMaxWidthFileCount,
    crampedHeadingStackCount: typographyResult.crampedHeadingStackCount,
    crampedParagraphLeadingCount: typographyResult.crampedParagraphLeadingCount,
  };
}
