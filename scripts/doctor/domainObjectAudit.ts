import type { RepoSnapshot } from './repoSnapshot.ts';

const DIRECT_MANIPULATION_ATTR = 'data-interaction-surface="direct-manipulation"';
const USER_MANAGEMENT_KIND_ATTR = 'data-object-kind="user-management"';
const LAB_ID_ENTRY_RE = /id:\s*['"]([a-z0-9-]+)['"]/g;
const PAGE_STATUS_STATE_RE = /\b(?:statusMsg|errorMsg)\b/;

const UNIVERSAL_LAW_DOCS = [
  'docs/APP_CONSTITUTION.md',
  'docs/DESIGN_STANDARD.md',
  'docs/CODE_ARCHITECTURE_STANDARD.md',
] as const;

const FEATURE_PARTICULARISM_RE = /\b(?:chess|lozza|rustc|rust\b|ieee\s*754)\b/i;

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
    if (!constitutionFile.content.includes('User Data')) {
      issues.push(
        'docs/APP_CONSTITUTION.md must define "User Data" in the Canonical Domain Objects taxonomy.'
      );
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

  // Zero-Particularism Law Guard: core law documents must govern Object Kinds, never specific features.
  for (const relPath of UNIVERSAL_LAW_DOCS) {
    const docFile = snapshot.getFile(relPath);
    if (!docFile) continue;
    const match = docFile.content.match(FEATURE_PARTICULARISM_RE);
    if (match) {
      issues.push(
        `Zero-Particularism Law violation in ${relPath}: universal law documents must govern Object Kinds (Identities), never feature-specific token "${match[0]}".`
      );
    }
  }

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

  return issues;
}
