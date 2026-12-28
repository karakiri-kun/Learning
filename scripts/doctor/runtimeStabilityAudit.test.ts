import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  CORE_MEMOIZED_PROVIDER_HOOKS,
  auditCoreProviderHookMemoization,
  auditLazyBoundaryUrlSovereignty,
  auditRuntimeStability,
  findMissingDepEffects,
} from './runtimeStabilityAudit.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('findMissingDepEffects flags missing dependency arrays and allows explicit dep arrays', () => {
  const missingSingleLine = findMissingDepEffects(
    'useEffect(() => { setX(1); });',
    'src/Bad.tsx'
  );
  assert.equal(missingSingleLine.length, 1);
  assert.ok(missingSingleLine[0].includes('src/Bad.tsx:1'));

  const missingMultiLine = findMissingDepEffects(
    [
      'useLayoutEffect(() => {',
      '  const label = "has ) and ] inside string";',
      '  setX(label);',
      '});',
    ].join('\n'),
    'src/BadLayout.tsx'
  );
  assert.equal(missingMultiLine.length, 1);
  assert.ok(missingMultiLine[0].includes('useLayoutEffect'));

  const withDep = findMissingDepEffects(
    'useEffect(() => { setX(1); }, [a]);',
    'src/Good.tsx'
  );
  assert.deepEqual(withDep, []);

  const withEmptyDep = findMissingDepEffects(
    'useEffect(() => {}, []);',
    'src/GoodEmpty.tsx'
  );
  assert.deepEqual(withEmptyDep, []);

  const withTrailingComma = findMissingDepEffects(
    [
      'useEffect(() => {',
      '  doWork();',
      '}, [a, b],);',
    ].join('\n'),
    'src/GoodTrailing.tsx'
  );
  assert.deepEqual(withTrailingComma, []);
});

test('auditCoreProviderHookMemoization passes on the real repo and catches unmemoized fixture hooks', () => {
  assert.equal(CORE_MEMOIZED_PROVIDER_HOOKS.length, 18);
  assert.deepEqual(auditCoreProviderHookMemoization(REPO_ROOT), []);
  assert.deepEqual(auditRuntimeStability(REPO_ROOT), []);

  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'learning-runtime-stability-'));
  try {
    for (const relPath of CORE_MEMOIZED_PROVIDER_HOOKS) {
      const absPath = path.join(fixture, relPath);
      fs.mkdirSync(path.dirname(absPath), { recursive: true });
      const content =
        relPath === CORE_MEMOIZED_PROVIDER_HOOKS[0]
          ? 'export function useUnmemoized() { return { value: 1 }; }\n'
          : 'export function useMemoized() { return useMemo(() => ({ value: 1 }), []); }\n';
      fs.writeFileSync(absPath, content);
    }

    const issues = auditCoreProviderHookMemoization(fixture);
    assert.equal(issues.length, 1, issues.join('\n'));
    assert.ok(issues[0].includes(CORE_MEMOIZED_PROVIDER_HOOKS[0]));
  } finally {
    fs.rmSync(fixture, { recursive: true, force: true });
  }
});

test('auditLazyBoundaryUrlSovereignty passes on the real repo and catches stripped chessRoomCode regressions', () => {
  assert.deepEqual(auditLazyBoundaryUrlSovereignty(REPO_ROOT), []);

  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'learning-url-sovereignty-'));
  try {
    const archPath = path.join(fixture, 'docs/CODE_ARCHITECTURE_STANDARD.md');
    fs.mkdirSync(path.dirname(archPath), { recursive: true });
    fs.writeFileSync(archPath, '# Standard\n\n3. **Lazy-Boundary Intent & URL Sovereignty**\n');

    const syncPath = path.join(fixture, 'src/hooks/useWorkbenchUrlSync.ts');
    fs.mkdirSync(path.dirname(syncPath), { recursive: true });
    fs.writeFileSync(
      syncPath,
      [
        "if (activeLabId === 'chess-workbench') {",
        "  const targetUrl = buildWorkbenchUrl({ labId: 'chess-workbench' });",
        '  syncBrowserUrl(targetUrl, "push");',
        '}',
      ].join('\n')
    );

    const issues = auditLazyBoundaryUrlSovereignty(fixture);
    assert.equal(issues.length, 1, issues.join('\n'));
    assert.ok(issues[0].includes('chessRoomCode'));
  } finally {
    fs.rmSync(fixture, { recursive: true, force: true });
  }
});
