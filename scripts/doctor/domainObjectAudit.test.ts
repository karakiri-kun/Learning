import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { auditDomainObjectAndManagementPurity } from './domainObjectAudit.ts';
import { createRepoSnapshot } from './repoSnapshot.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function withTempRepo(setup: (dir: string) => void): void {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mw-domain-object-audit-'));
  try {
    setup(tmpDir);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function writeFile(root: string, relPath: string, content: string): void {
  const fullPath = path.join(root, relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content, 'utf8');
}

test('auditDomainObjectAndManagementPurity passes on the live repository', () => {
  const issues = auditDomainObjectAndManagementPurity(createRepoSnapshot(REPO_ROOT));
  assert.deepEqual(issues, [], issues.join('\n'));
});

test('auditDomainObjectAndManagementPurity rejects feature-particular names in universal law docs', () => {
  for (const [docPath, token] of [
    ['docs/APP_CONSTITUTION.md', 'Chess'],
    ['docs/DESIGN_STANDARD.md', 'Rust'],
    ['docs/CODE_ARCHITECTURE_STANDARD.md', 'IEEE 754'],
  ] as const) {
    withTempRepo((dir) => {
      writeFile(dir, docPath, `# Universal Law\nForbidden reference to ${token}.\n`);
      const issues = auditDomainObjectAndManagementPurity(createRepoSnapshot(dir));
      assert.ok(
        issues.some(
          (m) =>
            m.includes('Zero-Particularism Law violation') &&
            m.includes(docPath)
        ),
        `Expected Zero-Particularism failure for ${docPath} (${token}), got:\n${issues.join('\n')}`
      );
    });
  }
});

test('auditDomainObjectAndManagementPurity blocks user-management surfaces from embedding registered lab IDs', () => {
  withTempRepo((dir) => {
    writeFile(
      dir,
      'src/utils/labRegistry.ts',
      "export const INTERACTIVE_LABS = [{ id: 'sample-lab', path: '/labs/sample-lab' }] as const;\n"
    );
    writeFile(
      dir,
      'src/components/settings/CustomManager.tsx',
      'export const CustomManager = () => <div data-object-kind="user-management">Launch sample-lab</div>;\n'
    );
    const issues = auditDomainObjectAndManagementPurity(createRepoSnapshot(dir));
    assert.ok(
      issues.some(
        (m) =>
          m.includes('Management Surface Purity violation') &&
          m.includes('src/components/settings/CustomManager.tsx')
      ),
      issues.join('\n')
    );
  });
});
