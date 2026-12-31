import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { auditAiOutputPresentationLaw } from './aiOutputAudit.ts';
import { createRepoSnapshot } from './repoSnapshot.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function withTempRepo(setup: (dir: string) => void): void {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mw-ai-output-audit-'));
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

function seedValidCanonicalRenderer(dir: string): void {
  writeFile(
    dir,
    'src/components/ui/StructuredMarkdown.tsx',
    "import { InlineFormattedText } from '../InlineFormattedText';\nexport const StructuredMarkdown = ({ content }: { content: string }) => <div><InlineFormattedText text={content} /></div>;\n"
  );
}

test('auditAiOutputPresentationLaw passes on the live repository', () => {
  const issues = auditAiOutputPresentationLaw(createRepoSnapshot(REPO_ROOT));
  assert.deepEqual(issues, [], issues.join('\n'));
});

test('auditAiOutputPresentationLaw catches missing StructuredMarkdown.tsx', () => {
  withTempRepo((dir) => {
    const issues = auditAiOutputPresentationLaw(createRepoSnapshot(dir));
    assert.ok(
      issues.some((m) => m.includes('missing canonical renderer') && m.includes('StructuredMarkdown.tsx')),
      issues.join('\n')
    );
  });
});

test('auditAiOutputPresentationLaw catches StructuredMarkdown.tsx missing InlineFormattedText or using dangerouslySetInnerHTML', () => {
  withTempRepo((dir) => {
    writeFile(
      dir,
      'src/components/ui/StructuredMarkdown.tsx',
      'export const StructuredMarkdown = ({ content }: { content: string }) => <div dangerouslySetInnerHTML={{ __html: content }} />;\n'
    );
    const issues = auditAiOutputPresentationLaw(createRepoSnapshot(dir));
    assert.ok(issues.some((m) => m.includes('InlineFormattedText')), issues.join('\n'));
    assert.ok(issues.some((m) => m.includes('dangerouslySetInnerHTML')), issues.join('\n'));
  });
});

test('auditAiOutputPresentationLaw rejects arbitrary component streaming LLM without StructuredMarkdown', () => {
  withTempRepo((dir) => {
    seedValidCanonicalRenderer(dir);
    writeFile(
      dir,
      'src/components/math/NewCoachPanel.tsx',
      "import { streamLocalLlmChat } from '../../utils/ai/localLlmClient';\nexport const NewCoachPanel = ({ text }: { text: string }) => { void streamLocalLlmChat; return <div className=\"whitespace-pre-wrap\">{text}</div>; };\n"
    );
    const issues = auditAiOutputPresentationLaw(createRepoSnapshot(dir));
    assert.ok(
      issues.some(
        (m) =>
          m.includes('src/components/math/NewCoachPanel.tsx') &&
          m.includes('StructuredMarkdown')
      ),
      issues.join('\n')
    );
    assert.ok(
      issues.some(
        (m) =>
          m.includes('src/components/math/NewCoachPanel.tsx') &&
          m.includes('whitespace-pre-wrap')
      ),
      issues.join('\n')
    );
  });
});

test('auditAiOutputPresentationLaw allows component streaming LLM with StructuredMarkdown and no raw pre-wrap dump', () => {
  withTempRepo((dir) => {
    seedValidCanonicalRenderer(dir);
    writeFile(
      dir,
      'src/components/math/GoodCoachPanel.tsx',
      "import { streamLocalLlmChat } from '../../utils/ai/localLlmClient';\nimport { StructuredMarkdown } from '../ui/StructuredMarkdown';\nexport const GoodCoachPanel = ({ text }: { text: string }) => { void streamLocalLlmChat; return <StructuredMarkdown content={text} />; };\n"
    );
    const issues = auditAiOutputPresentationLaw(createRepoSnapshot(dir));
    assert.deepEqual(issues, [], issues.join('\n'));
  });
});

test('auditAiOutputPresentationLaw rejects new hand-rolled fixed inset-0 raw modal overlays', () => {
  withTempRepo((dir) => {
    seedValidCanonicalRenderer(dir);
    writeFile(
      dir,
      'src/components/math/NewPopup.tsx',
      'export const NewPopup = () => <div className="fixed inset-0 z-50 bg-black/70">Popup</div>;\n'
    );
    const issues = auditAiOutputPresentationLaw(createRepoSnapshot(dir));
    assert.ok(
      issues.some(
        (m) =>
          m.includes('Canonical Modal Shell violation') &&
          m.includes('src/components/math/NewPopup.tsx')
      ),
      issues.join('\n')
    );
  });
});

test('auditAiOutputPresentationLaw rejects new type="number" inputs outside legacy ratchet', () => {
  withTempRepo((dir) => {
    seedValidCanonicalRenderer(dir);
    writeFile(
      dir,
      'src/components/rust/NewForm.tsx',
      'export const NewForm = () => <input type="number" />;\n'
    );
    const issues = auditAiOutputPresentationLaw(createRepoSnapshot(dir));
    assert.ok(
      issues.some(
        (m) =>
          m.includes('Universal Draft-Commit Semantics violation') &&
          m.includes('src/components/rust/NewForm.tsx')
      ),
      issues.join('\n')
    );
  });
});

test('auditAiOutputPresentationLaw rejects UI component importing buildProfileCoachingMessages', () => {
  withTempRepo((dir) => {
    seedValidCanonicalRenderer(dir);
    writeFile(
      dir,
      'src/components/chess/LegacyPanel.tsx',
      "import { buildProfileCoachingMessages } from '../../utils/chess/chessCoachClient';\nexport const LegacyPanel = () => { void buildProfileCoachingMessages; return <div />; };\n"
    );
    const issues = auditAiOutputPresentationLaw(createRepoSnapshot(dir));
    assert.ok(
      issues.some(
        (m) =>
          m.includes('Oracle-Ownership Law violation') &&
          m.includes('src/components/chess/LegacyPanel.tsx')
      ),
      issues.join('\n')
    );
  });
});

test('auditAiOutputPresentationLaw rejects new collection *Store.ts without delete/remove/clear export', () => {
  withTempRepo((dir) => {
    seedValidCanonicalRenderer(dir);
    writeFile(
      dir,
      'src/utils/notes/notesStore.ts',
      "export function listNotes() { return JSON.parse(localStorage.getItem('notes') || '[]').slice(0, 10); }\n"
    );
    const issues = auditAiOutputPresentationLaw(createRepoSnapshot(dir));
    assert.ok(
      issues.some(
        (m) =>
          m.includes('Persisted Artifact Lifecycle violation') &&
          m.includes('src/utils/notes/notesStore.ts')
      ),
      issues.join('\n')
    );
  });
});

test('auditAiOutputPresentationLaw rejects new *Db.ts using indexedDB without delete and clear exports', () => {
  withTempRepo((dir) => {
    seedValidCanonicalRenderer(dir);
    writeFile(
      dir,
      'src/utils/notes/notesDb.ts',
      "export async function saveNote() { return indexedDB.open('notes-db', 1); }\n"
    );
    const issues = auditAiOutputPresentationLaw(createRepoSnapshot(dir));
    assert.ok(
      issues.some(
        (m) =>
          m.includes('Persisted Artifact Lifecycle violation') &&
          m.includes('src/utils/notes/notesDb.ts')
      ),
      issues.join('\n')
    );
  });
});

test('auditAiOutputPresentationLaw rejects interactive direct-manipulation instrument without tactile sound', () => {
  withTempRepo((dir) => {
    seedValidCanonicalRenderer(dir);
    writeFile(
      dir,
      'src/components/instruments/SampleBoard.tsx',
      'export const SampleBoard = () => <div data-interaction-surface="direct-manipulation" className="touch-none" onPointerDown={() => {}} onPointerMove={() => {}} onPointerUp={() => {}} />;\n'
    );
    writeFile(
      dir,
      'src/components/instruments/SilentBoard.tsx',
      'export const SilentBoard = () => <SampleBoard onSquareClick={() => {}} />;\n'
    );
    const issues = auditAiOutputPresentationLaw(createRepoSnapshot(dir));
    assert.ok(
      issues.some(
        (m) =>
          m.includes('Tactile Audio Feedback violation') &&
          m.includes('src/components/instruments/SilentBoard.tsx')
      ),
      issues.join('\n')
    );
  });
});

test('auditAiOutputPresentationLaw rejects registered lab missing from E2E suite', () => {
  withTempRepo((dir) => {
    seedValidCanonicalRenderer(dir);
    writeFile(
      dir,
      'src/utils/labRegistry.ts',
      "export const INTERACTIVE_LABS = [{ id: 'orphan-lab', path: '/labs/orphan' }] as const;\n"
    );
    writeFile(
      dir,
      'scripts/e2e-workbench.mjs',
      "import { runInteractiveLabE2eFlows } from './e2e/e2eInteractiveLabFlows.mjs';\nawait runInteractiveLabE2eFlows();\n"
    );
    writeFile(
      dir,
      'scripts/e2e/e2eInteractiveLabFlows.mjs',
      'export async function runInteractiveLabE2eFlows() {}\n'
    );
    const issues = auditAiOutputPresentationLaw(createRepoSnapshot(dir));
    assert.ok(
      issues.some(
        (m) =>
          m.includes('Universal E2E Surface Parity violation') &&
          m.includes('orphan-lab')
      ),
      issues.join('\n')
    );
  });
});

test('auditAiOutputPresentationLaw enforces zero-exception CRUD on previously legacy Store and Db files', () => {
  withTempRepo((dir) => {
    seedValidCanonicalRenderer(dir);
    writeFile(
      dir,
      'src/utils/cloudSyncLocalStore.ts',
      "export function listItems() { return JSON.parse(localStorage.getItem('x') || '[]').slice(0, 5); }\n"
    );
    writeFile(
      dir,
      'src/utils/execCacheDb.ts',
      "export async function putExec() { return indexedDB.open('exec', 1); }\n"
    );
    const issues = auditAiOutputPresentationLaw(createRepoSnapshot(dir));
    assert.ok(
      issues.some(
        (m) =>
          m.includes('Persisted Artifact Lifecycle violation') &&
          m.includes('src/utils/cloudSyncLocalStore.ts')
      ),
      issues.join('\n')
    );
    assert.ok(
      issues.some(
        (m) =>
          m.includes('Persisted Artifact Lifecycle violation') &&
          m.includes('src/utils/execCacheDb.ts')
      ),
      issues.join('\n')
    );
  });
});

test('auditAiOutputPresentationLaw enforces zero-exception raw fixed inset-0 and type="number" bans', () => {
  withTempRepo((dir) => {
    seedValidCanonicalRenderer(dir);
    writeFile(
      dir,
      'src/components/social/StudyGroupsModal.tsx',
      'export const StudyGroupsModal = () => <div className="fixed inset-0 z-50">Raw overlay</div>;\n'
    );
    writeFile(
      dir,
      'src/components/math/DesignWorkbenchForm.tsx',
      'export const DesignWorkbenchForm = () => <input type="number" />;\n'
    );
    const issues = auditAiOutputPresentationLaw(createRepoSnapshot(dir));
    assert.ok(
      issues.some(
        (m) =>
          m.includes('Canonical Modal Shell violation') &&
          m.includes('src/components/social/StudyGroupsModal.tsx')
      ),
      issues.join('\n')
    );
    assert.ok(
      issues.some(
        (m) =>
          m.includes('Universal Draft-Commit Semantics violation') &&
          m.includes('src/components/math/DesignWorkbenchForm.tsx')
      ),
      issues.join('\n')
    );
  });
});

test('auditAiOutputPresentationLaw rejects ad-hoc window or document ArrowLeft/ArrowRight keydown listeners', () => {
  withTempRepo((dir) => {
    seedValidCanonicalRenderer(dir);
    writeFile(
      dir,
      'src/components/chess/WindowKeyNav.tsx',
      "window.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') {} });\n"
    );
    writeFile(
      dir,
      'src/components/chess/DocumentKeyNav.tsx',
      "document.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') {} });\n"
    );
    const issues = auditAiOutputPresentationLaw(createRepoSnapshot(dir));
    assert.ok(
      issues.some(
        (m) =>
          m.includes('Canonical Sequence Keyboard Nav violation') &&
          m.includes('src/components/chess/WindowKeyNav.tsx')
      ),
      issues.join('\n')
    );
    assert.ok(
      issues.some(
        (m) =>
          m.includes('Canonical Sequence Keyboard Nav violation') &&
          m.includes('src/components/chess/DocumentKeyNav.tsx')
      ),
      issues.join('\n')
    );
  });
});

test('auditAiOutputPresentationLaw rejects direct-manipulation instrument missing onStepBack or onStepForward', () => {
  withTempRepo((dir) => {
    seedValidCanonicalRenderer(dir);
    writeFile(
      dir,
      'src/components/instruments/StepBoard.tsx',
      'export const StepBoard = ({ onStepBack, onStepForward }: { onStepBack?: () => void; onStepForward?: () => void }) => { void onStepBack; void onStepForward; return <div data-interaction-surface="direct-manipulation" className="touch-none" onPointerDown={() => {}} onPointerMove={() => {}} onPointerUp={() => {}} />; };\n'
    );
    writeFile(
      dir,
      'src/components/instruments/NoStepBoard.tsx',
      'export const NoStepBoard = () => <StepBoard onStepBack={() => {}} />;\n'
    );
    const issues = auditAiOutputPresentationLaw(createRepoSnapshot(dir));
    assert.ok(
      issues.some(
        (m) =>
          m.includes('Universal Board Sequence Nav Parity violation') &&
          m.includes('src/components/instruments/NoStepBoard.tsx')
      ),
      issues.join('\n')
    );
  });
});

test('auditAiOutputPresentationLaw enforces Bulk Destructive Confirmation Guard (§4.8)', () => {
  withTempRepo((dir) => {
    seedValidCanonicalRenderer(dir);
    writeFile(
      dir,
      'src/components/notes/UnsafeClearPanel.tsx',
      "import { clearAllNotes } from '../../utils/notes/notesDb';\nexport const UnsafeClearPanel = () => <button onClick={() => clearAllNotes()}>Clear</button>;\n"
    );
    writeFile(
      dir,
      'src/components/notes/SafeClearPanel.tsx',
      "import { clearAllNotes } from '../../utils/notes/notesDb';\nexport const SafeClearPanel = () => { const confirmingClear = true; return <button onClick={() => confirmingClear && clearAllNotes()}>Confirm Clear</button>; };\n"
    );
    const issues = auditAiOutputPresentationLaw(createRepoSnapshot(dir));
    assert.ok(
      issues.some(
        (m) =>
          m.includes('Bulk Destructive Confirmation violation (§4.8)') &&
          m.includes('src/components/notes/UnsafeClearPanel.tsx')
      ),
      issues.join('\n')
    );
    assert.ok(
      !issues.some((m) => m.includes('src/components/notes/SafeClearPanel.tsx')),
      issues.join('\n')
    );
  });
});

test('auditAiOutputPresentationLaw enforces IndexedDB Connection Pooling Guard (§4.8)', () => {
  withTempRepo((dir) => {
    seedValidCanonicalRenderer(dir);
    writeFile(
      dir,
      'src/utils/notes/unpooledDb.ts',
      "export async function open() { return indexedDB.open('n', 1); }\nexport async function deleteNote() {}\nexport async function clearNotes() {}\n"
    );
    writeFile(
      dir,
      'src/utils/notes/pooledDb.ts',
      "let dbPromise: Promise<IDBDatabase> | null = null;\nexport async function open() { dbPromise ??= Promise.resolve(indexedDB.open('n', 1) as unknown as IDBDatabase); return dbPromise; }\nexport async function deleteNote() {}\nexport async function clearNotes() {}\n"
    );
    const issues = auditAiOutputPresentationLaw(createRepoSnapshot(dir));
    assert.ok(
      issues.some(
        (m) =>
          m.includes('IndexedDB Connection Pooling violation (§4.8)') &&
          m.includes('src/utils/notes/unpooledDb.ts')
      ),
      issues.join('\n')
    );
    assert.ok(
      !issues.some((m) => m.includes('src/utils/notes/pooledDb.ts')),
      issues.join('\n')
    );
  });
});
