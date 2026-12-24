/**
 * Product Design & Standards Audit (`scripts/doctor/productDesignAudit.ts`).
 *
 * Permanent Doctor Check [18] enforcing 4 product-design & governance invariants
 * (separate from Check [17] Styling System Hygiene):
 *  1. Copy-to-State Coherence Guard — bans dangling meta-references and brittle
 *     directional layout copy in non-test `src/` files (ceiling: 0).
 *  2. Affordance Honesty Guard — bans non-interactive `<div>`/`<span>` tags with
 *     `cursor-pointer` lacking `onClick` or an interactive `role=` (ceiling: 0).
 *  3. Component Primary-CTA Discipline Guard — flags non-test `src/components/**\/*.tsx`
 *     files with >= 3 `tactile-primary` solid CTA usages.
 *  4. `AGENTS.md` Executable-Standard Binding Guard — verifies core standard sections
 *     (Pedagogy, Testing, Styling, Product Design) and every `### ... Standard` heading
 *     declare `Enforced by: Doctor Check [N]` pointing to a real Check ID in
 *     `scripts/curriculum-doctor.mjs`.
 */
import fs from 'node:fs';
import path from 'node:path';

export const MAX_TACTILE_PRIMARY_PER_COMPONENT = 2;

const COPY_LEAK_PATTERNS: readonly { label: string; regex: RegExp }[] = [
  { label: 'dangling meta-reference "our target"', regex: /\bour target\b/gi },
  { label: 'dangling meta-reference "later we will"', regex: /\blater we will\b/gi },
  { label: 'dangling meta-reference "in the banner"', regex: /\bin the banner\b/gi },
  {
    label: 'brittle directional layout copy',
    regex: /\b(?:switches below|sliders below|buttons below|table below)\b/gi,
  },
];

const INTERACTIVE_ROLE_RE =
  /\brole\s*=\s*(?:["'](?:button|tab|link|checkbox|switch|option)["']|\{\s*["'](?:button|tab|link|checkbox|switch|option)["']\s*\})/;

const REQUIRED_CORE_STANDARDS: readonly { label: string; headingRe: RegExp }[] = [
  { label: 'Pedagogy', headingRe: /\bPedagogy\b.*\bStandard\b/i },
  { label: 'Ground-Truth Oracle', headingRe: /\bGround-Truth Oracle\b.*\bStandard\b/i },
  { label: 'Testing', headingRe: /\bTesting\b.*\bStandard\b/i },
  { label: 'Styling', headingRe: /\bStyling\b.*\bStandard\b/i },
  { label: 'Product Design', headingRe: /\bProduct Design\b.*\bStandard\b/i },
];

export interface ProductDesignAuditResult {
  issues: string[];
  copyLeakCount: number;
  fakeAffordanceCount: number;
  overloadedCtaFileCount: number;
  boundStandardCount: number;
  brokenBindingCount: number;
}

function collectFiles(baseDir: string, exts: readonly string[]): string[] {
  if (!fs.existsSync(baseDir)) return [];
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.git') continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(fullPath);
      else if (entry.isFile() && exts.some((ext) => entry.name.endsWith(ext)) && !/\.test\.(?:ts|tsx|mjs)$/.test(entry.name)) {
        files.push(fullPath);
      }
    }
  };
  walk(baseDir);
  return files.sort((a, b) => a.localeCompare(b));
}

function relPosix(rootDir: string, fullPath: string): string {
  return path.relative(rootDir, fullPath).replace(/\\/g, '/');
}

function extractOpeningTags(source: string, tagNames: readonly string[]): { tag: string; line: number }[] {
  const results: { tag: string; line: number }[] = [];
  const startRe = new RegExp(`<(${tagNames.join('|')})(?=[\\s>/])`, 'g');
  let match: RegExpExecArray | null;

  while ((match = startRe.exec(source)) !== null) {
    let i = match.index + match[0].length;
    let braceDepth = 0;
    let quote: '"' | "'" | '`' | null = null;
    while (i < source.length) {
      const ch = source[i];
      if (quote) {
        if (ch === '\\') { i += 2; continue; }
        if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'" || ch === '`') quote = ch;
      else if (ch === '{') braceDepth += 1;
      else if (ch === '}') braceDepth = Math.max(0, braceDepth - 1);
      else if (ch === '>' && braceDepth === 0) {
        results.push({ tag: source.slice(match.index, i + 1), line: source.slice(0, match.index).split(/\r?\n/).length });
        break;
      }
      i += 1;
    }
  }
  return results;
}

function auditCopyToStateCoherence(rootDir: string, srcFiles: readonly string[]): {
  issues: string[];
  copyLeakCount: number;
} {
  const issues: string[] = [];
  let copyLeakCount = 0;

  for (const fullPath of srcFiles) {
    const rel = relPosix(rootDir, fullPath);
    const lines = fs.readFileSync(fullPath, 'utf8').split(/\r?\n/);
    for (let idx = 0; idx < lines.length; idx += 1) {
      const line = lines[idx];
      for (const { label, regex } of COPY_LEAK_PATTERNS) {
        regex.lastIndex = 0;
        const matches = line.match(regex);
        if (!matches) continue;
        copyLeakCount += matches.length;
        issues.push(
          `Copy-to-state leak in ${rel}:${idx + 1} (${label}: "${matches.join('", "')}"). Write self-contained, layout-independent copy.`
        );
      }
    }
  }
  return { issues, copyLeakCount };
}

function auditAffordanceHonestyAndCtas(
  rootDir: string,
  componentFiles: readonly string[]
): {
  issues: string[];
  fakeAffordanceCount: number;
  overloadedCtaFileCount: number;
} {
  const issues: string[] = [];
  let fakeAffordanceCount = 0;
  let overloadedCtaFileCount = 0;

  for (const fullPath of componentFiles) {
    const rel = relPosix(rootDir, fullPath);
    const source = fs.readFileSync(fullPath, 'utf8');

    for (const { tag, line } of extractOpeningTags(source, ['div', 'span'])) {
      if (!/\bcursor-pointer\b/.test(tag)) continue;
      if (/\bonClick\s*=/.test(tag) || INTERACTIVE_ROLE_RE.test(tag)) continue;
      fakeAffordanceCount += 1;
      issues.push(
        `Affordance honesty violation in ${rel}:${line}: non-interactive element uses cursor-pointer without onClick or an interactive role=.`
      );
    }

    const ctaMatches = source.match(/\btactile-primary\b/g);
    const ctaCount = ctaMatches ? ctaMatches.length : 0;
    if (ctaCount > MAX_TACTILE_PRIMARY_PER_COMPONENT) {
      overloadedCtaFileCount += 1;
      issues.push(
        `Primary-CTA discipline violation in ${rel}: found ${ctaCount} tactile-primary usages (max ${MAX_TACTILE_PRIMARY_PER_COMPONENT}). Consolidate to a single primary CTA or demote secondary actions.`
      );
    }
  }

  return { issues, fakeAffordanceCount, overloadedCtaFileCount };
}

function parseRegisteredDoctorCheckIds(doctorSource: string): Set<number> {
  const ids = new Set<number>();
  const checkRe = /\[(\d+)\]\s+[^:\n`]+:/g;
  let match: RegExpExecArray | null;
  while ((match = checkRe.exec(doctorSource)) !== null) {
    ids.add(Number(match[1]));
  }
  return ids;
}

function auditAgentsStandardBindings(rootDir: string): {
  issues: string[];
  boundStandardCount: number;
  brokenBindingCount: number;
} {
  const issues: string[] = [];
  let boundStandardCount = 0;
  let brokenBindingCount = 0;

  const agentsPath = path.join(rootDir, 'AGENTS.md');
  const doctorPath = path.join(rootDir, 'scripts', 'curriculum-doctor.mjs');
  if (!fs.existsSync(agentsPath)) {
    return { issues: ['AGENTS.md not found for executable-standard binding check.'], boundStandardCount, brokenBindingCount };
  }
  if (!fs.existsSync(doctorPath)) {
    return { issues: ['scripts/curriculum-doctor.mjs not found for executable-standard binding check.'], boundStandardCount, brokenBindingCount };
  }

  const agentsSource = fs.readFileSync(agentsPath, 'utf8');
  const registeredIds = parseRegisteredDoctorCheckIds(fs.readFileSync(doctorPath, 'utf8'));
  const lines = agentsSource.split(/\r?\n/);

  const headingIndices: { level: number; title: string; lineIndex: number }[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const m = lines[i].match(/^(#{2,3})\s+(.+)$/);
    if (m) headingIndices.push({ level: m[1].length, title: m[2].trim(), lineIndex: i });
  }

  const standardSections = headingIndices.filter(
    (h) => h.level === 3 && /\bStandard\b/i.test(h.title)
  );
  const bindingRe = /Enforced by:\s*Doctor Check \[(\d+)\]/g;

  for (const sec of standardSections) {
    const nextHeading = headingIndices.find(
      (h) => h.lineIndex > sec.lineIndex && h.level <= sec.level
    );
    const bodyEnd = nextHeading ? nextHeading.lineIndex : lines.length;
    const body = lines.slice(sec.lineIndex + 1, bodyEnd).join('\n');
    const secBindings = [...body.matchAll(bindingRe)].map((m) => Number(m[1]));

    if (secBindings.length === 0) {
      issues.push(
        `AGENTS.md standard section "${sec.title}" is missing an "Enforced by: Doctor Check [N]" binding.`
      );
      continue;
    }
    boundStandardCount += 1;
  }

  for (const required of REQUIRED_CORE_STANDARDS) {
    const found = standardSections.find((s) => required.headingRe.test(s.title));
    if (!found) {
      issues.push(
        `AGENTS.md is missing required core standard section for "${required.label}" (### ... ${required.label} Standard).`
      );
    }
  }

  for (const match of agentsSource.matchAll(bindingRe)) {
    const checkId = Number(match[1]);
    if (!registeredIds.has(checkId)) {
      brokenBindingCount += 1;
      issues.push(
        `AGENTS.md references "Enforced by: Doctor Check [${checkId}]", which does not exist in scripts/curriculum-doctor.mjs.`
      );
    }
  }

  return { issues, boundStandardCount, brokenBindingCount };
}

/**
 * Runs all 4 permanent product-design & standard-binding invariants for Doctor Check [18].
 */
export function runProductDesignAudit(rootDir: string): ProductDesignAuditResult {
  const srcFiles = collectFiles(path.join(rootDir, 'src'), ['.ts', '.tsx']);
  const componentFiles = collectFiles(path.join(rootDir, 'src', 'components'), ['.tsx']);

  const copyResult = auditCopyToStateCoherence(rootDir, srcFiles);
  const uiResult = auditAffordanceHonestyAndCtas(rootDir, componentFiles);
  const bindingResult = auditAgentsStandardBindings(rootDir);

  return {
    issues: [...copyResult.issues, ...uiResult.issues, ...bindingResult.issues],
    copyLeakCount: copyResult.copyLeakCount,
    fakeAffordanceCount: uiResult.fakeAffordanceCount,
    overloadedCtaFileCount: uiResult.overloadedCtaFileCount,
    boundStandardCount: bindingResult.boundStandardCount,
    brokenBindingCount: bindingResult.brokenBindingCount,
  };
}
