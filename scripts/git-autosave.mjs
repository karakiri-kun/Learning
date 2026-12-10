#!/usr/bin/env node
/**
 * Git autosave guard: nobody has to remember to commit.
 *
 *   npm run autosave        -> watch the repo and auto-commit 45s after the last change
 *   npm run autosave:once   -> commit any pending changes right now (used by doctor/CI/agents)
 *
 * Commits are prefixed "autosave:" so they are easy to squash/filter later.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEBOUNCE_MS = 45_000;
const IGNORED = /(^|[\\/])(\.git|node_modules|dist|build|coverage|\.playwright-cli|\.aistudio|\.firebase)([\\/]|$)/;

function git(args) {
  return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function ensureRepo() {
  if (!fs.existsSync(path.join(ROOT, '.git'))) {
    git(['init', '-b', 'main']);
    console.log('[autosave] initialized missing git repository');
  }
}

export function commitPending(reason = 'autosave') {
  ensureRepo();
  const status = git(['status', '--porcelain']).trim();
  if (!status) return false;
  const count = status.split('\n').length;
  git(['add', '-A']);
  const stamp = new Date().toISOString().replace('T', ' ').slice(0, 19);
  git([
    '-c', 'user.name=Autosave',
    '-c', 'user.email=autosave@localhost',
    'commit', '-q', '-m', `${reason}: ${stamp} (${count} file${count === 1 ? '' : 's'})`,
  ]);
  console.log(`[autosave] committed ${count} change(s) at ${stamp}`);
  return true;
}

const args = process.argv.slice(2);
if (args.includes('--once')) {
  commitPending('autosave');
} else {
  ensureRepo();
  commitPending('autosave');
  let timer = null;
  console.log(`[autosave] watching ${ROOT} (commit ${DEBOUNCE_MS / 1000}s after last change). Ctrl+C to stop.`);
  fs.watch(ROOT, { recursive: true }, (_event, filename) => {
    if (!filename || IGNORED.test(filename)) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      try {
        commitPending('autosave');
      } catch (err) {
        console.error('[autosave] commit failed:', err.message);
      }
    }, DEBOUNCE_MS);
  });
}
