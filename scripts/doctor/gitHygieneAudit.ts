import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

/** Maximum age (minutes) an uncommitted change may sit before doctor fails. */
export const MAX_UNCOMMITTED_MINUTES = 30;

/**
 * Git Hygiene Guard: the repo must be a git repository, and no change may stay
 * uncommitted for longer than MAX_UNCOMMITTED_MINUTES. Fix: `npm run autosave:once`
 * (or keep `npm run autosave` running so it never trips).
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
      return [
        `${files.length} file(s) uncommitted for ${Math.round(ageMin)} min (limit ${MAX_UNCOMMITTED_MINUTES}). Run "npm run autosave:once" or keep "npm run autosave" running.`,
      ];
    }
  }
  return [];
}
