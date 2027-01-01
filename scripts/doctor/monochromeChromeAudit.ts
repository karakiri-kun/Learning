const RESTING_CHROME_FORBIDDEN_TEXT_RE =
  /\btext-(?:tone-(?:ok|warn|error|info)|(?:sky|emerald|green|amber|yellow|rose|red|violet|purple|indigo|cyan|teal|orange|pink)-[0-9]+)\b/g;
const TOP_SHELL_FORBIDDEN_TONE_TEXT_RE = /\btext-tone-(?:ok|warn|error|info)\b/g;
const TAXONOMY_BADGE_MAP_RE =
  /const\s+([A-Z0-9_]+(?:TYPE_BADGE|CATEGORY_BADGE))\b[^=]*=\s*\{[\s\S]*?\};/g;
const TAXONOMY_BADGE_FORBIDDEN_RE = /\b(?:tone-(?:ok|warn|error|info)|brand-accent)\b/g;
const STATIC_KPI_EMERALD_RE =
  /<p\b[^>]*\bclassName="([^"]*\bfont-mono\b[^"]*\btext-emerald-400\b[^"]*|[^"]*\btext-emerald-400\b[^"]*\bfont-mono\b[^"]*)"/g;

function extractRestingUtilityBlocks(content: string): string[] {
  const blocks: string[] = [];
  const marker = 'data-chrome-scope="resting-utility"';
  let idx = 0;
  while ((idx = content.indexOf(marker, idx)) !== -1) {
    const closeIdx = content.indexOf('</div>', idx);
    blocks.push(closeIdx === -1 ? content.slice(idx, idx + 1500) : content.slice(idx, closeIdx));
    idx += marker.length;
  }
  return blocks;
}

export function auditMonochromeRestingChrome(
  componentFiles: Array<{ relPath: string; content: string }>
): string[] {
  const issues: string[] = [];
  for (const file of componentFiles) {
    if (file.content.includes('data-testid="app-top-shell"')) {
      const toneHits = file.content.match(TOP_SHELL_FORBIDDEN_TONE_TEXT_RE);
      if (toneHits && toneHits.length > 0) {
        issues.push(
          `Monochrome resting chrome regression: ${file.relPath} declares data-testid="app-top-shell" and must not use status tone text classes (${Array.from(new Set(toneHits)).join(', ')}) on resting topbar buttons. Use neutral ink tokens per docs/STYLING_STANDARD.md §1.`
        );
      }
    }

    if (file.content.includes('data-chrome-scope="resting-utility"')) {
      const forbidden = new Set<string>();
      for (const block of extractRestingUtilityBlocks(file.content)) {
        for (const hit of block.matchAll(RESTING_CHROME_FORBIDDEN_TEXT_RE)) {
          forbidden.add(hit[0]);
        }
      }
      if (forbidden.size > 0) {
        issues.push(
          `Monochrome resting chrome regression: ${file.relPath} uses non-neutral text classes (${Array.from(forbidden).sort().join(', ')}) inside data-chrome-scope="resting-utility". Use neutral ink tokens per docs/STYLING_STANDARD.md §1.`
        );
      }
    }

    for (const mapMatch of file.content.matchAll(TAXONOMY_BADGE_MAP_RE)) {
      const mapName = mapMatch[1];
      const mapBody = mapMatch[0];
      const hits = mapBody.match(TAXONOMY_BADGE_FORBIDDEN_RE);
      if (hits && hits.length > 0) {
        issues.push(
          `Monochrome taxonomy badge regression: ${file.relPath} defines ${mapName} with status/accent tokens (${Array.from(new Set(hits)).sort().join(', ')}). Use neutral structural tokens (border-subtle bg-surface-canvas text-ink-secondary) per docs/DESIGN_STANDARD.md §4.9.`
        );
      }
    }

    for (const kpiMatch of file.content.matchAll(STATIC_KPI_EMERALD_RE)) {
      issues.push(
        `Static KPI polarity regression: ${file.relPath} uses hardcoded emerald text on a literal font-mono <p> KPI readout (className="${kpiMatch[1]}"). Drive polarity conditionally from the numeric value (e.g., value > 0 ? 'text-tone-ok' : 'text-ink-muted').`
      );
    }
  }
  return issues;
}
