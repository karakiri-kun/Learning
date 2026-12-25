import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

/** Maximum age (minutes) an uncommitted change may sit before doctor fails. */
export const MAX_UNCOMMITTED_MINUTES = 30;

/** Maximum number of stale merged local branches allowed before doctor fails. */
export const MAX_MERGED_LOCAL_BRANCHES = 3;

const PROTECTED_BRANCHES = new Set(['main', 'master', 'dev', 'kaiser']);

/**
 * Parse `git branch --merged origin/main` output and return stale merged local
 * branches, excluding protected branches (`main`, `master`, `dev`, `kaiser`),
 * the currently checked-out branch (`* ...`), and worktree branches (`+ ...`).
 */
export function parseMergedLocalBranches(mergedOutput: string): string[] {
  return mergedOutput
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => {
      if (!line || line.startsWith('*') || line.startsWith('+')) return false;
      return !PROTECTED_BRANCHES.has(line);
    });
}

/**
 * Git Hygiene Guard:
 * 1. The repo must be a git repository, and no change may stay uncommitted for
 *    longer than MAX_UNCOMMITTED_MINUTES (`npm run autosave:once`).
 * 2. No more than MAX_MERGED_LOCAL_BRANCHES stale local branches already merged
 *    into `origin/main` may accumulate (`npm run git:prune`).
 */
export function auditGitHygiene(repoRoot: string, nowMs = Date.now()): string[] {
  if (!fs.existsSync(path.join(repoRoot, '.git'))) {
    return ['Not a git repository. Run "npm run autosave:once" to initialize and commit.'];
  }
  let porcelain = '';
  try {
    porcelain = execFileSync('git', ['status', '--porcelain'], {
      cwd: repoRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (err) {
    return [`git status failed: ${(err as Error).message}`];
  }

  const issues: string[] = [];
  const files = porcelain
    .split('\n')
    .map((l) => l.slice(3).trim().replace(/^"|"$/g, ''))
    .filter(Boolean);
  let oldestMs = Infinity;
  for (const f of files) {
    try {
      oldestMs = Math.min(oldestMs, fs.statSync(path.join(repoRoot, f)).mtimeMs);
    } catch {
      oldestMs = Math.min(oldestMs, nowMs - (MAX_UNCOMMITTED_MINUTES + 1) * 60_000); // deleted file
    }
  }
  if (Number.isFinite(oldestMs)) {
    const ageMin = (nowMs - oldestMs) / 60_000;
    if (ageMin > MAX_UNCOMMITTED_MINUTES) {
      issues.push(
        `${files.length} file(s) uncommitted for ${Math.round(ageMin)} min (limit ${MAX_UNCOMMITTED_MINUTES}). Run "npm run autosave:once" or keep "npm run autosave" running.`
      );
    }
  }

  try {
    const mergedOutput = execFileSync('git', ['branch', '--merged', 'origin/main'], {
      cwd: repoRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const staleBranches = parseMergedLocalBranches(mergedOutput);
    if (staleBranches.length > MAX_MERGED_LOCAL_BRANCHES) {
      issues.push(
        `Found ${staleBranches.length} stale merged local branches (limit ${MAX_MERGED_LOCAL_BRANCHES}): ${staleBranches.join(', ')}. Run "npm run git:prune" to clean them up.`
      );
    }
  } catch {
    // Silently skip when `origin/main` is unavailable (e.g. shallow CI checkouts).
  }

  return issues;
}
