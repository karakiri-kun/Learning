import type { RepoSnapshot } from './repoSnapshot.ts';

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
  if (
    designStdFile &&
    !designStdFile.content.includes('## 8. Domain Object & User Management Surface Law')
  ) {
    issues.push(
      'docs/DESIGN_STANDARD.md must include "## 8. Domain Object & User Management Surface Law".'
    );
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

  return issues;
}
