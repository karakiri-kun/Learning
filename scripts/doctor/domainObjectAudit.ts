import {
  INTERACTION_SURFACE_ATTR,
  OBJECT_KIND_ATTR,
} from '../../shared/objectKinds.ts';
import type { RepoSnapshot } from './repoSnapshot.ts';

const DIRECT_MANIPULATION_ATTR = `${INTERACTION_SURFACE_ATTR}="direct-manipulation"`;
const USER_MANAGEMENT_KIND_ATTR = `${OBJECT_KIND_ATTR}="user-management"`;
const INTERACTIVE_LAB_KIND_ATTR = `${OBJECT_KIND_ATTR}="interactive-lab"`;
const LAB_ID_ENTRY_RE = /id:\s*['"]([a-z0-9-]+)['"]/g;
const PAGE_STATUS_STATE_RE = /\b(?:statusMsg|errorMsg)\b/;
const SAMPLE_STATE_INIT_RE = /\buseState\s*(?:<[^>]*>)?\s*\([^)]*(?:createSample|SAMPLE_)/;
const HARDCODED_ACTIVE_LAB_RE = /\bactiveLabId\s*===?\s*['"][^'"]+['"]/;

const UNIVERSAL_LAW_DOCS = [
  'docs/APP_CONSTITUTION.md',
  'docs/DESIGN_STANDARD.md',
  'docs/CODE_ARCHITECTURE_STANDARD.md',
  'docs/LAYOUT_STANDARD.md',
  'docs/STYLING_STANDARD.md',
] as const;

const UNIVERSAL_ENFORCER_MODULES = [
  'scripts/doctor/aiOutputAudit.ts',
  'scripts/doctor/domainObjectAudit.ts',
  'scripts/doctor/hostingHealthAudit.ts',
] as const;

const RATCHET_AUDIT_MODULES = [
  ...UNIVERSAL_ENFORCER_MODULES,
  'scripts/doctor/productDesignAudit.ts',
] as const;

const FEATURE_PARTICULARISM_RE = /\b(?:chess|lozza|rustc|rust\b|ieee\s*754)\b/i;
const FEATURE_COMPONENT_PATH_RE =
  /\bsrc\/components\/(?!ui\/)[a-zA-Z0-9_-]+\/[A-Za-z0-9_.-]+\.tsx\b/;
const LEGACY_RATCHET_SET_RE = /\bconst\s+LEGACY_[A-Z0-9_]+\s*=\s*new\s+Set\b/;
const ALLOWLIST_RATCHET_SET_RE = /\bconst\s+[A-Z0-9_]*ALLOWLIST\s*=\s*new\s+Set\b/;

/**
 * Meta-audit: core law documents must govern Object Kinds, never specific features or paths.
 */
function auditUniversalLawDocs(snapshot: RepoSnapshot): string[] {
  const issues: string[] = [];
  for (const relPath of UNIVERSAL_LAW_DOCS) {
    const docFile = snapshot.getFile(relPath);
    if (!docFile) continue;
    const tokenMatch = docFile.content.match(FEATURE_PARTICULARISM_RE);
    if (tokenMatch) {
      issues.push(
        `Zero-Particularism Law violation in ${relPath}: universal law documents must govern Object Kinds (Identities), never feature-specific token "${tokenMatch[0]}".`
      );
    }
    const pathMatch = docFile.content.match(FEATURE_COMPONENT_PATH_RE);
    if (pathMatch) {
      issues.push(
        `Zero-Particularism Law violation in ${relPath}: universal law documents must not cite feature-specific component path "${pathMatch[0]}".`
      );
    }
  }
  return issues;
}

/**
 * Doctor-Audits-Doctor meta-audit: enforcers must bind to Object Kinds / ui/* primitives,
 * with zero new legacy or allowlist ratchet Sets.
 */
function auditEnforcerUniversalismAndRatchets(snapshot: RepoSnapshot): string[] {
  const issues: string[] = [];
  for (const relPath of UNIVERSAL_ENFORCER_MODULES) {
    const modFile = snapshot.getFile(relPath);
    if (!modFile) continue;
    const stripped = snapshot.getStrippedContent(relPath) ?? modFile.content;
    const pathMatch = stripped.match(FEATURE_COMPONENT_PATH_RE);
    if (pathMatch) {
      issues.push(
        `Doctor-Audits-Doctor violation in ${relPath}: universal enforcers must not hardcode feature component path "${pathMatch[0]}".`
      );
    }
  }
  for (const relPath of RATCHET_AUDIT_MODULES) {
    const modFile = snapshot.getFile(relPath);
    if (!modFile) continue;
    const stripped = snapshot.getStrippedContent(relPath) ?? modFile.content;
    const ratchetMatch =
      stripped.match(LEGACY_RATCHET_SET_RE) ?? stripped.match(ALLOWLIST_RATCHET_SET_RE);
    if (ratchetMatch) {
      issues.push(
        `Zero-New-Ratchet Lock violation in ${relPath}: legacy/allowlist exemption Set "${ratchetMatch[0]}" is forbidden.`
      );
    }
  }
  return issues;
}

export function auditDomainObjectAndManagementPurity(snapshot: RepoSnapshot): string[] {
  const issues: string[] = [];

  const constitutionFile = snapshot.getFile('docs/APP_CONSTITUTION.md');
  if (constitutionFile) {
    if (!constitutionFile.content.includes('Interactive Lab')) {
      issues.push(
        'docs/APP_CONSTITUTION.md must define "Interactive Lab" in the Canonical Domain Objects taxonomy.'
      );
    }
    if (!constitutionFile.content.includes('User Management')) {
      issues.push(
        'docs/APP_CONSTITUTION.md must define "User Management" in the Canonical Domain Objects taxonomy.'
      );
    }
    if (!constitutionFile.content.includes('Universalism')) {
      issues.push(
        'docs/APP_CONSTITUTION.md must explicitly declare "Universalism".'
      );
    }
    if (!constitutionFile.content.includes('Canonical Primitive Sovereignty')) {
      issues.push(
        'docs/APP_CONSTITUTION.md must explicitly declare "Canonical Primitive Sovereignty".'
      );
    }
    for (const term of ['User Data', 'Persistent Storage', 'Request', 'Error'] as const) {
      if (!constitutionFile.content.includes(term)) {
        issues.push(
          `docs/APP_CONSTITUTION.md must define "${term}" in the Canonical Domain Objects taxonomy.`
        );
      }
    }
    if (!constitutionFile.content.includes('Data Safety')) {
      issues.push(
        'docs/APP_CONSTITUTION.md must explicitly declare "Data Safety" under Local-First Persistence.'
      );
    }
  }

  const designStdFile = snapshot.getFile('docs/DESIGN_STANDARD.md');
  if (designStdFile) {
    if (!designStdFile.content.includes('## 8. Domain Object & User Management Surface Law')) {
      issues.push(
        'docs/DESIGN_STANDARD.md must include "## 8. Domain Object & User Management Surface Law".'
      );
    }
    if (!designStdFile.content.includes(DIRECT_MANIPULATION_ATTR)) {
      issues.push(
        `Direct-manipulation law regression: docs/DESIGN_STANDARD.md must declare ${DIRECT_MANIPULATION_ATTR}.`
      );
    }
  }

  issues.push(
    ...auditUniversalLawDocs(snapshot),
    ...auditEnforcerUniversalismAndRatchets(snapshot)
  );

  const labRegistryFile = snapshot.getFile('src/utils/labRegistry.ts');
  const registeredLabIds = labRegistryFile
    ? Array.from(labRegistryFile.content.matchAll(LAB_ID_ENTRY_RE), (m) => m[1])
    : [];

  const componentFiles = snapshot.getFiles({
    dir: 'src/components',
    exts: ['.tsx'],
    includeTests: false,
  });

  // Repo-wide scan of every component declaring data-object-kind="user-management".
  const userManagementFiles = componentFiles.filter((file) =>
    file.content.includes(USER_MANAGEMENT_KIND_ATTR)
  );
  if (componentFiles.length >= 30 && userManagementFiles.length === 0) {
    issues.push(
      `Management Surface Purity regression: at least one component in src/components/ must declare ${USER_MANAGEMENT_KIND_ATTR}.`
    );
  }
  for (const file of userManagementFiles) {
    const hasLabId = registeredLabIds.some((id) => file.content.includes(id));
    if (
      hasLabId ||
      file.content.includes('openUtilityOverlay') ||
      file.content.includes('requestUtilityOverlay')
    ) {
      issues.push(
        `Management Surface Purity violation in ${file.relPath}: components declaring ${USER_MANAGEMENT_KIND_ATTR} must manage user state/enrollment only (no Interactive Lab launchers or utility overlay triggers).`
      );
    }
  }

  // Empty-State Honesty: Interactive Labs must never silently seed useState with sample fixtures.
  const interactiveLabFiles = componentFiles.filter((file) =>
    file.content.includes(INTERACTIVE_LAB_KIND_ATTR)
  );
  for (const file of interactiveLabFiles) {
    const stripped = snapshot.getStrippedContent(file.relPath) ?? file.content;
    const match = stripped.match(SAMPLE_STATE_INIT_RE);
    if (match) {
      issues.push(
        `Empty-State Honesty violation in ${file.relPath}: Interactive Lab must initialize to an honest empty state, never silent sample data (${match[0].trim()}).`
      );
    }
    if (/<nav\b/.test(stripped) && !file.content.includes('SegmentedControl')) {
      issues.push(
        `Canonical Tab Header Sovereignty violation in ${file.relPath}: Interactive Lab renders a hand-rolled <nav> tab bar without importing SegmentedControl from ../ui/SegmentedControl.`
      );
    }
    if (/\bmin-h-screen\b/.test(stripped)) {
      issues.push(
        `Viewport-Fit & Scroll Reachability violation in ${file.relPath}: Interactive Lab must NOT use "min-h-screen" inside the fixed h-full shell.`
      );
    }
    if (!file.content.includes('data-ui-tier="3"')) {
      issues.push(
        `Viewport-Fit & Scroll Reachability violation in ${file.relPath}: Interactive Lab must declare data-ui-tier="3".`
      );
    }
    if (
      !file.content.includes('h-full') ||
      !file.content.includes('min-h-0') ||
      !file.content.includes('overflow-y-auto')
    ) {
      issues.push(
        `Viewport-Fit & Scroll Reachability violation in ${file.relPath}: Interactive Lab must include "h-full", "min-h-0", and "overflow-y-auto" for unclipped scrolling.`
      );
    }
    if (stripped.includes('<header') && stripped.includes('<SegmentedControl')) {
      const headerMatch = stripped.match(/<header[^>]*className="([^"]*)"/);
      if (
        headerMatch &&
        /\bh-12\b/.test(headerMatch[1]) &&
        !/\b(?:lg|md):h-12\b/.test(headerMatch[1])
      ) {
        issues.push(
          `Mobile Equivalence violation in ${file.relPath}: Interactive Lab <header> with <SegmentedControl> must not use unconditional fixed "h-12" on mobile; use responsive stacking with "lg:h-12" or "md:h-12".`
        );
      }
    }
  }

  // Universal discovery of every component declaring data-interaction-surface="direct-manipulation".
  for (const file of componentFiles) {
    if (!file.content.includes(DIRECT_MANIPULATION_ATTR)) continue;

    if (!file.content.includes('touch-none')) {
      issues.push(
        `Direct-manipulation law regression: ${file.relPath} is missing "touch-none".`
      );
    }
    if (
      !file.content.includes('onPointerDown') ||
      !file.content.includes('onPointerMove') ||
      !file.content.includes('onPointerUp')
    ) {
      issues.push(
        `Direct-manipulation law regression: ${file.relPath} must implement onPointerDown, onPointerMove, and onPointerUp.`
      );
    }
    if (!file.content.includes('pointerdown') || !file.content.includes('Escape')) {
      issues.push(
        `Direct-manipulation law regression: ${file.relPath} must dismiss active state on pointerdown and Escape.`
      );
    }
    if (
      (file.content.includes('onStepBack') || file.content.includes('onStepForward')) &&
      !file.content.includes('useSequenceKeyboardNav')
    ) {
      issues.push(
        `Direct-manipulation law regression: ${file.relPath} declares sequence step handlers and must compose useSequenceKeyboardNav.`
      );
    }
  }

  const pageFilesWithStatus = componentFiles.filter(
    (f) => f.relPath.endsWith('Page.tsx') && PAGE_STATUS_STATE_RE.test(f.content)
  );
  if (pageFilesWithStatus.length > 0) {
    const statusNoticeFile = snapshot.getFile('src/components/ui/StatusNotice.tsx');
    if (
      !statusNoticeFile ||
      !statusNoticeFile.content.includes('data-feedback-surface') ||
      !statusNoticeFile.content.includes('autoDismissMs') ||
      !statusNoticeFile.content.includes('onDismiss')
    ) {
      issues.push(
        'Ephemeral Feedback Notice Law regression: src/components/ui/StatusNotice.tsx must exist and implement data-feedback-surface, autoDismissMs, and onDismiss.'
      );
    }
    for (const pageFile of pageFilesWithStatus) {
      if (!pageFile.content.includes('StatusNotice')) {
        issues.push(
          `Ephemeral Feedback Notice Law regression: ${pageFile.relPath} must import and use StatusNotice for statusMsg and errorMsg.`
        );
      }
    }
  }

  const hookFiles = snapshot.getFiles({
    dir: 'src/hooks',
    exts: ['.ts', '.tsx'],
    includeTests: false,
  });
  for (const file of hookFiles) {
    const stripped = snapshot.getStrippedContent(file.relPath) ?? file.content;
    const match = stripped.match(HARDCODED_ACTIVE_LAB_RE);
    if (match) {
      issues.push(
        `Universal Interactive Lab Routing violation in ${file.relPath}: shell hooks must handle InteractiveLabId universally via labRegistry.ts, never hardcode "${match[0]}".`
      );
    }
  }

  // Cardinality-Transition (1 → N) Guard: shared hooks and Tier-1 Home discovery surfaces
  // must resolve Interactive Lab instances dynamically from src/utils/labRegistry.ts rather
  // than hardcoding equality/inequality comparisons against specific registered lab IDs.
  if (registeredLabIds.length > 0) {
    const escapedLabIds = registeredLabIds.map((id) => id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const hardcodedLabIdComparisonRe = new RegExp(
      `(?:===?|!==?)\\s*['"](?:${escapedLabIds.join('|')})['"]`
    );
    const homeFiles = snapshot.getFiles({
      dir: 'src/components/home',
      exts: ['.ts', '.tsx'],
      includeTests: false,
    });
    for (const file of [...hookFiles, ...homeFiles]) {
      const stripped = snapshot.getStrippedContent(file.relPath) ?? file.content;
      const match = stripped.match(hardcodedLabIdComparisonRe);
      if (match) {
        issues.push(
          `Supersession & Cardinality-Transition violation in ${file.relPath}: shared hooks and Tier-1 Home discovery components must resolve registered Interactive Lab IDs dynamically from src/utils/labRegistry.ts, never hardcode "${match[0]}".`
        );
      }
    }
  }

  // Action-Polarity Spatial Separation: destructive row actions must never share a
  // resting shrink-0 flex cluster with an inline editable MorphingNumericField.
  const shrinkFlexClusterRe = /className="[^"]*\bflex\b[^"]*\bshrink-0\b[^"]*"/g;
  for (const file of componentFiles) {
    const stripped = snapshot.getStrippedContent(file.relPath) ?? file.content;
    if (!stripped.includes('<MorphingNumericField') || !stripped.includes('<Trash2')) continue;
    for (const match of stripped.matchAll(shrinkFlexClusterRe)) {
      const start = match.index ?? 0;
      const snippet = stripped.slice(start, start + 1200);
      if (snippet.includes('<MorphingNumericField') && snippet.includes('<Trash2')) {
        issues.push(
          `Action-Polarity Spatial Separation violation in ${file.relPath}: shrink-0 flex cluster (${match[0]}) must not contain both <MorphingNumericField> and <Trash2>.`
        );
        break;
      }
    }
  }

  // External Top-Stacked Field Labels: field labels must sit outside and above their
  // input container (flex flex-col gap-1), never stuffed inside a bordered inline-flex wrapper.
  const inlineBorderedLabelRe =
    /<label[^>]*className="[^"]*\binline-flex\b[^"]*\bborder\b[^"]*"[^>]*>[\s\S]{0,400}<NumericDraftInput/;
  for (const file of componentFiles) {
    const stripped = snapshot.getStrippedContent(file.relPath) ?? file.content;
    if (inlineBorderedLabelRe.test(stripped)) {
      issues.push(
        `External Top-Stacked Field Labels violation in ${file.relPath}: bordered inline-flex <label> must not wrap <NumericDraftInput>. Place the label outside and above the input container (flex flex-col gap-1).`
      );
    }
  }

  return issues;
}
