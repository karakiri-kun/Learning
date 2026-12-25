import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { findMergedLocalBranches } from '../git-prune-merged.mjs';
import {
  MAX_MERGED_LOCAL_BRANCHES,
  auditGitHygiene,
  parseMergedLocalBranches,
} from './gitHygieneAudit.ts';

function git(cwd: string, args: string[]): string {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

test('parseMergedLocalBranches excludes protected and current branches while catching stale feature branches', () => {
  const sampleOutput = [
    '  dev',
    '  feat/already-shipped',
    '  fix/old-bug',
    '  kaiser',
    '  main',
    '  master',
    '* chore/current-work',
    '+ chore/worktree-branch',
  ].join('\n');

  assert.deepEqual(parseMergedLocalBranches(sampleOutput), [
    'feat/already-shipped',
    'fix/old-bug',
  ]);
});

test('findMergedLocalBranches excludes protected branches and explicit currentBranch', () => {
  const sampleOutput = [
    '  main',
    '  master',
    '  dev',
    '  kaiser',
    '  feat/active',
    '* feat/checked-out',
    '  chore/stale-1',
  ].join('\n');

  assert.deepEqual(findMergedLocalBranches(sampleOutput, 'feat/active'), ['chore/stale-1']);
});

test('auditGitHygiene passes with <= 3 merged local branches and fails with >= 4', () => {
  const tmpRepo = fs.mkdtempSync(path.join(os.tmpdir(), 'learning-git-hygiene-'));
  try {
    git(tmpRepo, ['init', '-b', 'main']);
    git(tmpRepo, ['config', 'user.name', 'Test User']);
    git(tmpRepo, ['config', 'user.email', 'test@example.com']);
    fs.writeFileSync(path.join(tmpRepo, 'README.md'), '# test\n');
    git(tmpRepo, ['add', 'README.md']);
    git(tmpRepo, ['commit', '-m', 'init']);
    git(tmpRepo, ['update-ref', 'refs/remotes/origin/main', 'HEAD']);

    // Protected branches merged into origin/main should not count toward the limit.
    git(tmpRepo, ['branch', 'dev']);
    git(tmpRepo, ['branch', 'kaiser']);

    // Up to MAX_MERGED_LOCAL_BRANCHES (3) stale merged branches should pass.
    for (let i = 1; i <= MAX_MERGED_LOCAL_BRANCHES; i += 1) {
      git(tmpRepo, ['branch', `feat/merged-${i}`]);
    }
    assert.deepEqual(auditGitHygiene(tmpRepo), []);

    // A 4th stale merged branch should trip the guard with an actionable message.
    git(tmpRepo, ['branch', 'feat/merged-4']);
    const issues = auditGitHygiene(tmpRepo);
    assert.equal(issues.length, 1);
    assert.match(issues[0], /Found 4 stale merged local branches \(limit 3\)/);
    assert.match(issues[0], /feat\/merged-4/);
    assert.match(issues[0], /npm run git:prune/);

    // Shallow/no-origin checkout without origin/main should silently skip the check.
    git(tmpRepo, ['update-ref', '-d', 'refs/remotes/origin/main']);
    assert.deepEqual(auditGitHygiene(tmpRepo), []);
  } finally {
    fs.rmSync(tmpRepo, { recursive: true, force: true });
  }
});
