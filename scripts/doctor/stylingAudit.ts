/**
 * Styling System Hygiene Audit (`scripts/doctor/stylingAudit.ts`).
 *
 * Permanent Doctor Check [17] enforcing 4 structural styling invariants:
 *  1. Canvas Token Sync Guard — `--surface-canvas` in `src/index.css` must match
 *     `index.html`'s `<meta name="theme-color">` and `<body class="bg-[#...]">` exactly.
 *  2. Ratcheting Hardcoded-Hex Guard — non-test UI components in `src/components/**\/*.tsx`
 *     (excluding data-viz/SVG files) may not exceed `MAX_LEGACY_UI_HEX_OCCURRENCES`.
 *  3. Ratcheting Micro/Half-Pixel Typography Guard — non-test `src/components/**\/*.tsx`
 *     may not exceed `MAX_LEGACY_MICRO_TEXT_OCCURRENCES` sub-11px or half-pixel font classes.
 *  4. Zero Legacy `[var(--...)]` Token Guard — non-test `src/components/**\/*.tsx` must use
 *     `@theme` utility classes (`bg-surface-*`, `text-ink-*`, `border-subtle/strong`) instead
 *     of redundant arbitrary `[var(--...)]` syntax.
 */
import { createRepoSnapshot, type RepoSnapshot } from './repoSnapshot.ts';

export const MAX_LEGACY_UI_HEX_OCCURRENCES = 96;
export const MAX_LEGACY_MICRO_TEXT_OCCURRENCES = 14;

const DATA_VIZ_EXCLUDE_RE = /Svg|Specimen|Visualizer|Canvas|Plot|BitLab|AreaVisualizer/i;
const HEX_COLOR_RE = /#[0-9a-fA-F]{6}\b/g;
const MICRO_TEXT_RE = /text-\[(?:8|9|9\.5|10|10\.5|11\.5|13\.5|14\.5)px\]/g;
const LEGACY_VAR_TOKEN_RE =
  /(?:bg|text|border)-\[var\(--(?:surface-(?:canvas|panel|elevated|overlay|interactive)|text-(?:primary|secondary|muted)|border-(?:subtle|strong))\)\]/g;

export interface StylingAuditOptions {
  maxLegacyUiHex?: number;
  maxLegacyMicroText?: number;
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
}

function normalizeHex(hex: string): string {
  return hex.trim().toUpperCase();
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

/**
 * Runs all 4 permanent styling-system hygiene invariants for Doctor Check [17].
 */
export function runStylingAudit(
  rootDir: string,
  options: StylingAuditOptions = {}
): StylingAuditResult {
  const snap = options.snapshot ?? createRepoSnapshot(rootDir);
  const maxHex = options.maxLegacyUiHex ?? MAX_LEGACY_UI_HEX_OCCURRENCES;
  const maxMicroText = options.maxLegacyMicroText ?? MAX_LEGACY_MICRO_TEXT_OCCURRENCES;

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

  for (const file of componentFiles) {
    const relPath = file.relPath;
    const source = file.content;

    if (!DATA_VIZ_EXCLUDE_RE.test(relPath)) {
      const hexMatches = source.match(HEX_COLOR_RE);
      if (hexMatches && hexMatches.length > 0) {
        uiHexCount += hexMatches.length;
        uiHexFileCount += 1;
      }
    }

    const microMatches = source.match(MICRO_TEXT_RE);
    if (microMatches && microMatches.length > 0) {
      microTextCount += microMatches.length;
      microTextFileCount += 1;
    }

    const legacyVarMatches = source.match(LEGACY_VAR_TOKEN_RE);
    if (legacyVarMatches && legacyVarMatches.length > 0) {
      legacyVarTokenCount += legacyVarMatches.length;
      legacyVarTokenFileCount += 1;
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

  return {
    issues,
    canvasHex: canvasResult.canvasHex,
    uiHexCount,
    uiHexFileCount,
    microTextCount,
    microTextFileCount,
    legacyVarTokenCount,
    legacyVarTokenFileCount,
  };
}
