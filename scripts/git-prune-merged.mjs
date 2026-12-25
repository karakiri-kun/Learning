#!/usr/bin/env node
/**
 * Prune local git branches already merged into origin/main (or main).
 *
 *   npm run git:prune
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PROTECTED_BRANCHES = new Set(['main', 'master', 'dev', 'kaiser']);

/**
 * Parse `git branch --merged <base>` output and return deletable local branches,
 * excluding protected branches (`main`, `master`, `dev`, `kaiser`), the current
 * branch (`*` or `currentBranch`), and branches checked out in worktrees (`+`).
 */
export function findMergedLocalBranches(mergedOutput, currentBranch = '') {
  return mergedOutput
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => {
      if (!line || line.startsWith('*') || line.startsWith('+')) return false;
      return !PROTECTED_BRANCHES.has(line) && line !== currentBranch;
    });
}

function git(args, cwd = ROOT) {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function resolveBaseRef(cwd = ROOT) {
  try {
    git(['rev-parse', '--verify', '--quiet', 'origin/main'], cwd);
    return 'origin/main';
  } catch {
    return 'main';
  }
}

function runCli() {
  try {
    git(['fetch', 'origin', '--prune']);
  } catch (err) {
    console.warn(`[git:prune] warning: git fetch origin --prune failed (${err.message.trim()})`);
  }

  const baseRef = resolveBaseRef();
  const currentBranch = git(['rev-parse', '--abbrev-ref', 'HEAD']).trim();
  const mergedOutput = git(['branch', '--merged', baseRef]);
  const staleBranches = findMergedLocalBranches(mergedOutput, currentBranch);

  if (staleBranches.length === 0) {
    console.log(`[git:prune] 0 merged local branches to delete (base: ${baseRef}).`);
    return;
  }

  const deleted = [];
  for (const branch of staleBranches) {
    git(['branch', '-d', branch]);
    deleted.push(branch);
  }
  console.log(
    `[git:prune] Deleted ${deleted.length} merged local branch${deleted.length === 1 ? '' : 'es'} (base: ${baseRef}): ${deleted.join(', ')}`
  );
}

const isDirectExecution =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectExecution) {
  runCli();
}
