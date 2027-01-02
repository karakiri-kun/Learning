import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { UI_TIER_ATTR, resolveStorageDurability } from '../../shared/objectKinds.ts';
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
  assert.equal(UI_TIER_ATTR, 'data-ui-tier');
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

test('auditDomainObjectAndManagementPurity rejects feature-specific component paths in universal law docs', () => {
  for (const docPath of ['docs/LAYOUT_STANDARD.md', 'docs/DESIGN_STANDARD.md'] as const) {
    withTempRepo((dir) => {
      writeFile(dir, docPath, '# Universal Law\nSee `src/components/chess/Foo.tsx`.\n');
      const issues = auditDomainObjectAndManagementPurity(createRepoSnapshot(dir));
      assert.ok(
        issues.some(
          (m) =>
            m.includes('Zero-Particularism Law violation') &&
            m.includes(docPath) &&
            m.includes('src/components/chess/Foo.tsx')
        ),
        `Expected component-path rejection for ${docPath}, got:\n${issues.join('\n')}`
      );
    });
  }
});

test('auditDomainObjectAndManagementPurity rejects hardcoded feature component paths in universal enforcers', () => {
  withTempRepo((dir) => {
    writeFile(
      dir,
      'scripts/doctor/aiOutputAudit.ts',
      "export const BAD_TARGET = 'src/components/chess/Foo.tsx';\n"
    );
    const issues = auditDomainObjectAndManagementPurity(createRepoSnapshot(dir));
    assert.ok(
      issues.some(
        (m) =>
          m.includes('Doctor-Audits-Doctor violation') &&
          m.includes('scripts/doctor/aiOutputAudit.ts') &&
          m.includes('src/components/chess/Foo.tsx')
      ),
      issues.join('\n')
    );
  });
});

test('resolveStorageDurability classifies ephemeral caches vs persistent stores', () => {
  assert.equal(resolveStorageDurability('cache'), 'ephemeral');
  assert.equal(resolveStorageDurability('progress'), 'persistent');
  assert.equal(resolveStorageDurability('preference'), 'persistent');
  assert.equal(resolveStorageDurability('governance'), 'persistent');
});

test('auditDomainObjectAndManagementPurity requires Persistent Storage, Request, and Error in Constitution', () => {
  withTempRepo((dir) => {
    writeFile(
      dir,
      'docs/APP_CONSTITUTION.md',
      '# App Constitution\nInteractive Lab, User Management, User Data, Universalism, Canonical Primitive Sovereignty, Data Safety.\n'
    );
    const issues = auditDomainObjectAndManagementPurity(createRepoSnapshot(dir));
    assert.ok(issues.some((m) => m.includes('"Persistent Storage"')), issues.join('\n'));
    assert.ok(issues.some((m) => m.includes('"Request"')), issues.join('\n'));
    assert.ok(issues.some((m) => m.includes('"Error"')), issues.join('\n'));
  });
});

test('auditDomainObjectAndManagementPurity rejects unconditional h-12 header on interactive-lab with SegmentedControl', () => {
  withTempRepo((dir) => {
    writeFile(
      dir,
      'src/components/sample/SampleLabPage.tsx',
      `export const SampleLabPage = () => (
        <section data-object-kind="interactive-lab" data-ui-tier="3" className="h-full min-h-0 overflow-hidden">
          <header className="h-12 flex items-center"><SegmentedControl /></header>
          <main className="flex-1 min-h-0 overflow-y-auto" />
        </section>
      );\n`
    );
    const issues = auditDomainObjectAndManagementPurity(createRepoSnapshot(dir));
    assert.ok(
      issues.some((m) => m.includes('Mobile Equivalence violation') && m.includes('SampleLabPage.tsx')),
      issues.join('\n')
    );
  });
});

test('auditDomainObjectAndManagementPurity rejects legacy exemption ratchet Sets in Doctor audits', () => {
  withTempRepo((dir) => {
    writeFile(
      dir,
      'scripts/doctor/aiOutputAudit.ts',
      "const LEGACY_FOO_FILES = new Set(['a.tsx']);\nexport { LEGACY_FOO_FILES };\n"
    );
    const issues = auditDomainObjectAndManagementPurity(createRepoSnapshot(dir));
    assert.ok(
      issues.some(
        (m) =>
          m.includes('Zero-New-Ratchet Lock violation') &&
          m.includes('scripts/doctor/aiOutputAudit.ts')
      ),
      issues.join('\n')
    );
  });
});
