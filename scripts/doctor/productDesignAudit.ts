/**
 * Product Design & Standards Audit (`scripts/doctor/productDesignAudit.ts`).
 * Permanent Doctor Check [18] enforcing:
 *  1. Copy-to-State Coherence Guard (ceiling: 0).
 *  2. Affordance Honesty & Primary-CTA Discipline Guards (<= 2 tactile-primary/file).
 *  3. `AGENTS.md` Executable-Standard Binding Guard & Constitutional Mandate preamble.
 *  4. App Constitution Governance Guard (7 Articles, bidirectional Standards, action budgets).
 *  5. Three-Tier Law Contract & Tier-3 Signal-First Reading Order Guard.
 */
import { createRepoSnapshot, type RepoSnapshot, type SnapshotFile } from './repoSnapshot.ts';
import { auditDomainObjectAndManagementPurity } from './domainObjectAudit.ts';

export const MAX_TACTILE_PRIMARY_PER_COMPONENT = 2;
export const MAX_HOME_HEADER_UTILITY_BUTTONS = 3;
export const MAX_COURSE_LOBBY_HEADER_BUTTONS = 2;
export const MAX_AGENTS_CONSTITUTION_MANDATE_LINE = 25;

export const REQUIRED_CONSTITUTION_STANDARD_DOCS: ReadonlyArray<string> = [
  'docs/DESIGN_STANDARD.md',
  'docs/STYLING_STANDARD.md',
  'docs/LAYOUT_STANDARD.md',
  'docs/PLATFORM_RUNTIME_STANDARD.md',
  'docs/CODE_ARCHITECTURE_STANDARD.md',
];

const REQUIRED_CONSTITUTION_ARTICLES: readonly { id: string; headingRe: RegExp }[] = [
  { id: 'Article I', headingRe: /^##\s+Article\s+I\b/m },
  { id: 'Article II', headingRe: /^##\s+Article\s+II\b/m },
  { id: 'Article III', headingRe: /^##\s+Article\s+III\b/m },
  { id: 'Article IV', headingRe: /^##\s+Article\s+IV\b/m },
  { id: 'Article V', headingRe: /^##\s+Article\s+V\b/m },
  { id: 'Article VI', headingRe: /^##\s+Article\s+VI\b/m },
  { id: 'Article VII', headingRe: /^##\s+Article\s+VII\b/m },
];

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
  { label: 'Platform & Runtime', headingRe: /\bPlatform\b.*\bStandard\b/i },
];

export interface ProductDesignAuditResult {
  issues: string[];
  copyLeakCount: number;
  fakeAffordanceCount: number;
  overloadedCtaFileCount: number;
  boundStandardCount: number;
  brokenBindingCount: number;
  homeHeaderUtilityButtonCount: number;
  courseLobbyHeaderButtonCount: number;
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

const COPY_LEAK_FAST_RE =
  /\b(?:our target|later we will|in the banner|switches below|sliders below|buttons below|table below)\b/i;

function auditCopyToStateCoherence(srcFiles: readonly SnapshotFile[]): {
  issues: string[];
  copyLeakCount: number;
} {
  const issues: string[] = [];
  let copyLeakCount = 0;

  for (const file of srcFiles) {
    if (!COPY_LEAK_FAST_RE.test(file.content)) continue;
    const rel = file.relPath;
    const lines = file.lines;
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
  componentFiles: readonly SnapshotFile[]
): {
  issues: string[];
  fakeAffordanceCount: number;
  overloadedCtaFileCount: number;
} {
  const issues: string[] = [];
  let fakeAffordanceCount = 0;
  let overloadedCtaFileCount = 0;

  for (const file of componentFiles) {
    const rel = file.relPath;
    const source = file.content;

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

export function parseRegisteredDoctorCheckIds(doctorSource: string): Set<number> {
  const ids = new Set<number>();
  const checkRe = /\[(\d+)\]\s+[^:\n`]+:/g;
  let match: RegExpExecArray | null;
  while ((match = checkRe.exec(doctorSource)) !== null) {
    ids.add(Number(match[1]));
  }
  return ids;
}

function auditAgentsStandardBindings(snapshot: RepoSnapshot): {
  issues: string[];
  boundStandardCount: number;
  brokenBindingCount: number;
} {
  const issues: string[] = [];
  let boundStandardCount = 0;
  let brokenBindingCount = 0;

  const agentsFile = snapshot.getFile('AGENTS.md');
  const doctorFile = snapshot.getFile('scripts/curriculum-doctor.mjs');
  if (!agentsFile) {
    return { issues: ['AGENTS.md not found for executable-standard binding check.'], boundStandardCount, brokenBindingCount };
  }
  if (!doctorFile) {
    return { issues: ['scripts/curriculum-doctor.mjs not found for executable-standard binding check.'], boundStandardCount, brokenBindingCount };
  }

  const agentsSource = agentsFile.content;
  const registeredIds = parseRegisteredDoctorCheckIds(doctorFile.content);
  const lines = agentsFile.lines;

  const preamble = lines.slice(0, MAX_AGENTS_CONSTITUTION_MANDATE_LINE).join('\n');
  if (!preamble.includes('docs/APP_CONSTITUTION.md')) {
    issues.push(
      `AGENTS.md must cite \`docs/APP_CONSTITUTION.md\` within its opening ${MAX_AGENTS_CONSTITUTION_MANDATE_LINE} lines (Constitutional Mandate preamble) so the supreme charter cannot be removed or buried.`
    );
  }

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

export function auditAppConstitution(snapshot: RepoSnapshot): {
  issues: string[];
  homeHeaderUtilityButtonCount: number;
  courseLobbyHeaderButtonCount: number;
} {
  const issues: string[] = [];
  let homeHeaderUtilityButtonCount = 0;
  let courseLobbyHeaderButtonCount = 0;

  const constitutionFile = snapshot.getFile('docs/APP_CONSTITUTION.md');
  const doctorFile = snapshot.getFile('scripts/curriculum-doctor.mjs');
  const registeredCheckIds = doctorFile
    ? parseRegisteredDoctorCheckIds(doctorFile.content)
    : new Set<number>();
  const existingArticles = new Set<string>();

  if (!constitutionFile) {
    issues.push('docs/APP_CONSTITUTION.md not found for App Constitution governance check.');
  } else {
    for (const m of constitutionFile.content.matchAll(/^##\s+Article\s+([IVXLCDM]+)\b/gm)) {
      existingArticles.add(m[1]);
    }
    for (const article of REQUIRED_CONSTITUTION_ARTICLES) {
      if (!article.headingRe.test(constitutionFile.content)) {
        issues.push(
          `docs/APP_CONSTITUTION.md is missing required heading for "${article.id}" (## ${article.id} ...).`
        );
      }
    }
    for (const standardDoc of REQUIRED_CONSTITUTION_STANDARD_DOCS) {
      if (!constitutionFile.content.includes(standardDoc)) {
        issues.push(
          `docs/APP_CONSTITUTION.md must reference binding standard "${standardDoc}".`
        );
      }
    }
  }

  for (const standardDoc of REQUIRED_CONSTITUTION_STANDARD_DOCS) {
    if (!snapshot.hasFile(standardDoc)) {
      issues.push(`Binding constitutional standard "${standardDoc}" does not exist on disk.`);
    }
  }

  const discoveredStandardDocs = snapshot
    .getRelPaths({ dir: 'docs', exts: ['.md'], shallow: true })
    .filter((rel) => /_STANDARD\.md$/.test(rel));
  const articleListRe = /\bArticles?\s+([IVXLCDM]+(?:\s*(?:,|and|&|–|-)\s*[IVXLCDM]+)*)/g;
  const checkCiteRe = /Doctor Check\s+`?\[(\d+)\]`?/g;

  for (const standardDoc of discoveredStandardDocs) {
    if (constitutionFile && !constitutionFile.content.includes(standardDoc) && !REQUIRED_CONSTITUTION_STANDARD_DOCS.includes(standardDoc)) {
      issues.push(`docs/APP_CONSTITUTION.md must reference discovered standard "${standardDoc}".`);
    }
    const stdFile = snapshot.getFile(standardDoc);
    if (!stdFile) continue;

    if (!stdFile.content.includes('docs/APP_CONSTITUTION.md')) {
      issues.push(`Bidirectional binding violation in ${standardDoc}: must cite \`docs/APP_CONSTITUTION.md\`.`);
    }

    const citedArticles: string[] = [];
    for (const m of stdFile.content.matchAll(articleListRe)) {
      for (const numeral of m[1].match(/[IVXLCDM]+/g) ?? []) citedArticles.push(numeral);
    }
    if (citedArticles.length === 0) {
      issues.push(`Bidirectional binding violation in ${standardDoc}: must cite at least one Article from docs/APP_CONSTITUTION.md.`);
    } else if (constitutionFile) {
      for (const numeral of citedArticles) {
        if (!existingArticles.has(numeral)) {
          issues.push(`Bidirectional binding violation in ${standardDoc}: cites "Article ${numeral}", which does not exist in docs/APP_CONSTITUTION.md.`);
        }
      }
    }

    const citedChecks = [...stdFile.content.matchAll(checkCiteRe)].map((m) => Number(m[1]));
    if (citedChecks.length === 0) {
      issues.push(`Bidirectional binding violation in ${standardDoc}: must cite at least one \`Doctor Check [N]\`.`);
    } else if (doctorFile) {
      for (const checkId of citedChecks) {
        if (!registeredCheckIds.has(checkId)) {
          issues.push(`Bidirectional binding violation in ${standardDoc}: cites Doctor Check [${checkId}], which does not exist in scripts/curriculum-doctor.mjs.`);
        }
      }
    }
  }

  const bentoFile = snapshot.getFile('src/components/home/HomeCourseBentoGrid.tsx');
  if (bentoFile) {
    const dataTestIdIdx = bentoFile.content.indexOf('data-testid="home-course-bento-grid"');
    const propTestIdIdx = bentoFile.content.indexOf('testId="home-course-bento-grid"');
    const gridMarkerIdx = dataTestIdIdx >= 0 ? dataTestIdIdx : propTestIdIdx;
    const headerSlice =
      gridMarkerIdx >= 0 ? bentoFile.content.slice(0, gridMarkerIdx) : bentoFile.content;
    const buttonMatches = headerSlice.match(/<button\b/g);
    homeHeaderUtilityButtonCount = buttonMatches ? buttonMatches.length : 0;
    if (homeHeaderUtilityButtonCount > MAX_HOME_HEADER_UTILITY_BUTTONS) {
      issues.push(
        `App Constitution Article III violation in src/components/home/HomeCourseBentoGrid.tsx: header utility action bar has ${homeHeaderUtilityButtonCount} buttons (max ${MAX_HOME_HEADER_UTILITY_BUTTONS}).`
      );
    }
    if (
      homeHeaderUtilityButtonCount > 0 &&
      !/mode\s*!==\s*['"]onboarding['"]/.test(headerSlice)
    ) {
      issues.push(
        `App Constitution Article IV violation in src/components/home/HomeCourseBentoGrid.tsx: header utility action bar must be gated by \`mode !== 'onboarding'\` so onboarding renders zero utility clutter.`
      );
    }
  }

  const courseLobbyFile = snapshot.getFile('src/components/math/CourseTopicsBentoGrid.tsx');
  if (courseLobbyFile) {
    const dataTestIdIdx = courseLobbyFile.content.indexOf('data-testid="course-topics-bento-grid"');
    const propTestIdIdx = courseLobbyFile.content.indexOf('testId="course-topics-bento-grid"');
    const gridMarkerIdx = dataTestIdIdx >= 0 ? dataTestIdIdx : propTestIdIdx;
    const fallbackGridIdx = courseLobbyFile.content.indexOf('topics.map(');
    const sliceEnd = gridMarkerIdx >= 0 ? gridMarkerIdx : fallbackGridIdx;
    const headerSlice =
      sliceEnd >= 0 ? courseLobbyFile.content.slice(0, sliceEnd) : courseLobbyFile.content;
    const topLevelButtons = extractOpeningTags(headerSlice, ['button']).filter(
      ({ tag }) => !/\brole\s*=\s*["']menuitem["']/.test(tag)
    );
    courseLobbyHeaderButtonCount = topLevelButtons.length;
    if (courseLobbyHeaderButtonCount > MAX_COURSE_LOBBY_HEADER_BUTTONS) {
      issues.push(
        `App Constitution Article III violation in src/components/math/CourseTopicsBentoGrid.tsx: Course Lobby header action bar has ${courseLobbyHeaderButtonCount} buttons (max ${MAX_COURSE_LOBBY_HEADER_BUTTONS}).`
      );
    }
  }

  const unifiedGridTargets = [
    'src/components/home/HomeCourseBentoGrid.tsx',
    'src/components/math/CourseTopicsBentoGrid.tsx',
    'src/components/code/RustCourseLobbyView.tsx',
  ] as const;

  for (const relPath of unifiedGridTargets) {
    const targetFile = snapshot.getFile(relPath);
    if (!targetFile) continue;
    if (targetFile.content.includes('md:col-span-6')) {
      issues.push(
        `Layout Standard §2 anti-stretch violation in ${relPath}: banned "md:col-span-6" found on a Tier-1/Tier-2 grid.`
      );
    }
    if (targetFile.content.includes('resolveBentoColumnSpans')) {
      issues.push(
        `Layout Standard §2 anti-stretch violation in ${relPath}: banned "resolveBentoColumnSpans" found on a Tier-1/Tier-2 grid.`
      );
    }
  }

  const mathPaneFile = snapshot.getFile('src/components/math/MathCoursePane.tsx');
  if (mathPaneFile && mathPaneFile.content.includes('CourseTopicHeroCard')) {
    issues.push(
      'Layout Standard §2 anti-hero-hijack violation in src/components/math/MathCoursePane.tsx: CourseTopicHeroCard is banned; render all topics in CourseTopicsBentoGrid.'
    );
  }

  // Domain Object Taxonomy & Management Surface Purity Guard
  issues.push(...auditDomainObjectAndManagementPurity(snapshot));

  return { issues, homeHeaderUtilityButtonCount, courseLobbyHeaderButtonCount };
}

const TIER_STANDARD_DOCS = ['docs/DESIGN_STANDARD.md', 'docs/LAYOUT_STANDARD.md'] as const;
const CANONICAL_VIEW_TIERS: readonly { relPath: string; tier: '1' | '2' | '3' }[] = [
  { relPath: 'src/components/home/HomeDashboardView.tsx', tier: '1' },
  { relPath: 'src/components/math/MathCoursePane.tsx', tier: '2' },
  { relPath: 'src/components/code/RustCourseLobbyView.tsx', tier: '2' },
  { relPath: 'src/components/math/MathTopicLessonStage.tsx', tier: '3' },
  { relPath: 'src/components/math/MathProblemLab.tsx', tier: '3' },
  { relPath: 'src/components/code/CodeLabWorkspace.tsx', tier: '3' },
];

export function auditThreeTierContract(snapshot: RepoSnapshot): string[] {
  const issues: string[] = [];
  for (const docPath of TIER_STANDARD_DOCS) {
    const doc = snapshot.getFile(docPath);
    if (!doc) continue;
    for (const tier of ['Tier 1', 'Tier 2', 'Tier 3'] as const) {
      if (!new RegExp(`\\b${tier}\\b`).test(doc.content)) {
        issues.push(`Three-Tier Law Contract violation in ${docPath}: must explicitly declare ${tier} laws.`);
      }
    }
  }
  for (const { relPath, tier } of CANONICAL_VIEW_TIERS) {
    const file = snapshot.getFile(relPath);
    if (!file) continue;
    const expected = `data-ui-tier="${tier}"`;
    if (!file.content.includes(expected)) {
      issues.push(`Three-Tier Law Contract violation in ${relPath}: missing required ${expected} attribute.`);
    }
  }
  const foundations = snapshot.getFile('src/components/math/MathFoundationsStage.tsx');
  if (foundations) {
    const barIdx = foundations.content.indexOf('<LessonDiscoveryBar');
    const labIdx = foundations.content.indexOf('<LabComponent');
    if (barIdx < 0 || labIdx < 0 || barIdx >= labIdx) {
      issues.push('Tier-3 Signal-First violation in src/components/math/MathFoundationsStage.tsx: <LessonDiscoveryBar> must render before <LabComponent>.');
    }
  }
  const topicStage = snapshot.getFile('src/components/math/MathTopicLessonStage.tsx');
  if (topicStage) {
    const barIdx = topicStage.content.indexOf('<LessonDiscoveryBar');
    const ieeeIdx = topicStage.content.indexOf('<HeroIeee754Stage');
    const vizIdx = topicStage.content.indexOf('<MathVisualizerWidget');
    if (barIdx < 0 || ieeeIdx < 0 || vizIdx < 0 || barIdx >= ieeeIdx || barIdx >= vizIdx) {
      issues.push('Tier-3 Signal-First violation in src/components/math/MathTopicLessonStage.tsx: <LessonDiscoveryBar> must render before <HeroIeee754Stage> and <MathVisualizerWidget>.');
    }
  }
  return issues;
}

/**
 * Runs all permanent product-design, standard-binding & Three-Tier invariants for Doctor Check [18].
 */
export function runProductDesignAudit(
  rootDir: string,
  snapshot?: RepoSnapshot
): ProductDesignAuditResult {
  const snap = snapshot ?? createRepoSnapshot(rootDir);
  const srcFiles = snap.getFiles({ dir: 'src', exts: ['.ts', '.tsx'], includeTests: false });
  const componentFiles = snap.getFiles({ dir: 'src/components', exts: ['.tsx'], includeTests: false });

  const copyResult = auditCopyToStateCoherence(srcFiles);
  const uiResult = auditAffordanceHonestyAndCtas(componentFiles);
  const bindingResult = auditAgentsStandardBindings(snap);
  const constitutionResult = auditAppConstitution(snap);
  const threeTierIssues = auditThreeTierContract(snap);

  return {
    issues: [
      ...copyResult.issues,
      ...uiResult.issues,
      ...bindingResult.issues,
      ...constitutionResult.issues,
      ...threeTierIssues,
    ],
    copyLeakCount: copyResult.copyLeakCount,
    fakeAffordanceCount: uiResult.fakeAffordanceCount,
    overloadedCtaFileCount: uiResult.overloadedCtaFileCount,
    boundStandardCount: bindingResult.boundStandardCount,
    brokenBindingCount: bindingResult.brokenBindingCount,
    homeHeaderUtilityButtonCount: constitutionResult.homeHeaderUtilityButtonCount,
    courseLobbyHeaderButtonCount: constitutionResult.courseLobbyHeaderButtonCount,
  };
}
