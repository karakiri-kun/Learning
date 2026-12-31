import type { RepoSnapshot } from './repoSnapshot.ts';

const DIRECT_MANIPULATION_ATTR = 'data-interaction-surface="direct-manipulation"';
const LAB_ID_ENTRY_RE = /id:\s*['"]([a-z0-9-]+)['"]/g;
const PAGE_STATUS_STATE_RE = /\b(?:statusMsg|errorMsg)\b/;

export const REQUIRED_DIRECT_MANIPULATION_FILES = [
  'src/components/chess/ChessBoardSvg.tsx',
] as const;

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

  const labRegistryFile = snapshot.getFile('src/utils/labRegistry.ts');
  const registeredLabIds = labRegistryFile
    ? Array.from(labRegistryFile.content.matchAll(LAB_ID_ENTRY_RE), (m) => m[1])
    : [];

  const manageCoursesFile = snapshot.getFile('src/components/courses/ManageCoursesModal.tsx');
  if (manageCoursesFile) {
    const hasLabId = registeredLabIds.some((id) => manageCoursesFile.content.includes(id));
    if (
      hasLabId ||
      manageCoursesFile.content.includes('openUtilityOverlay') ||
      manageCoursesFile.content.includes('requestUtilityOverlay')
    ) {
      issues.push(
        'Management Surface Purity violation in src/components/courses/ManageCoursesModal.tsx: Manage My Courses must manage Course enrollment only (no Interactive Lab launchers or utility overlay triggers).'
      );
    }
  }

  for (const relPath of REQUIRED_DIRECT_MANIPULATION_FILES) {
    const file = snapshot.getFile(relPath);
    if (file && !file.content.includes(DIRECT_MANIPULATION_ATTR)) {
      issues.push(
        `Direct-manipulation law regression: ${relPath} must declare ${DIRECT_MANIPULATION_ATTR}.`
      );
    }
  }

  const componentFiles = snapshot.getFiles({
    dir: 'src/components',
    exts: ['.tsx'],
    includeTests: false,
  });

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
