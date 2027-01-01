const RESTING_CHROME_FORBIDDEN_TEXT_RE =
  /\btext-(?:tone-(?:ok|warn|error|info)|(?:sky|emerald|green|amber|yellow|rose|red|violet|purple|indigo|cyan|teal|orange|pink)-[0-9]+)\b/g;
const TOP_SHELL_FORBIDDEN_TONE_TEXT_RE = /\btext-tone-(?:ok|warn|error|info)\b/g;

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
  }
  return issues;
}
