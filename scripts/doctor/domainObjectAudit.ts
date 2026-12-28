import type { RepoSnapshot } from './repoSnapshot.ts';

const DIRECT_MANIPULATION_ATTR = 'data-interaction-surface="direct-manipulation"';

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

  const manageCoursesFile = snapshot.getFile('src/components/courses/ManageCoursesModal.tsx');
  if (
    manageCoursesFile &&
    (manageCoursesFile.content.includes('chess-workbench') ||
      manageCoursesFile.content.includes('openUtilityOverlay') ||
      manageCoursesFile.content.includes('requestUtilityOverlay'))
  ) {
    issues.push(
      'Management Surface Purity violation in src/components/courses/ManageCoursesModal.tsx: Manage My Courses must manage Course enrollment only (no Interactive Lab launchers or utility overlay triggers).'
    );
  }

  for (const relPath of REQUIRED_DIRECT_MANIPULATION_FILES) {
    const file = snapshot.getFile(relPath);
    if (file && !file.content.includes(DIRECT_MANIPULATION_ATTR)) {
      issues.push(
        `Direct-manipulation law regression: ${relPath} must declare ${DIRECT_MANIPULATION_ATTR}.`
      );
    }
  }

  for (const file of snapshot.getFiles({ dir: 'src/components', exts: ['.tsx'], includeTests: false })) {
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
  }

  const chessWorkbenchFile = snapshot.getFile('src/components/chess/ChessWorkbenchPage.tsx');
  if (chessWorkbenchFile) {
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
    if (!chessWorkbenchFile.content.includes('StatusNotice')) {
      issues.push(
        'Ephemeral Feedback Notice Law regression: src/components/chess/ChessWorkbenchPage.tsx must import and use StatusNotice for statusMsg and errorMsg.'
      );
    }
  }

  return issues;
}
