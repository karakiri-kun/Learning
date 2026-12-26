/**
 * Shared in-memory repository snapshot (`scripts/doctor/repoSnapshot.ts`).
 *
 * Walks the repository tree once (skipping `node_modules`, `dist`, and `.git`) and
 * caches `{ absPath, relPath, content, lines }` plus comment-stripped source per file
 * so all 19 Doctor audits share a single pass instead of repeating thousands of
 * NTFS/POSIX directory walks, `statSync`, and `readFileSync` syscalls.
 */
import fs from 'node:fs';
import path from 'node:path';
import { stripComments, toPosix } from './doctorFsUtils.ts';

const IGNORED_DIRS = new Set(['node_modules', 'dist', '.git', '.playwright-cli', '.firebase']);
const TEST_FILE_RE = /\.test\.(?:ts|tsx|mts|cts|js|jsx|mjs|cjs)$/;

export interface SnapshotFile {
  readonly absPath: string;
  readonly relPath: string;
  readonly content: string;
  readonly lines: readonly string[];
}

export interface SnapshotFileFilter {
  /** Restrict to a single POSIX directory prefix (e.g. `'src'` or `'src/components'`). */
  dir?: string;
  /** Restrict to one of several POSIX directory prefixes (e.g. `['src', 'server']`). */
  dirs?: readonly string[];
  /** Restrict to files ending with one of these extensions (e.g. `['.ts', '.tsx']`). */
  exts?: readonly string[];
  /** Include `*.test.*` files (default: `true`). Set `false` to exclude test files. */
  includeTests?: boolean;
  /** Only return `*.test.*` files (default: `false`). */
  onlyTests?: boolean;
  /** Restrict to immediate children of `dir` without recursing into subdirectories. */
  shallow?: boolean;
}

export interface RepoSnapshot {
  readonly rootDir: string;
  readonly allRelPaths: readonly string[];
  hasFile(relOrAbsPath: string): boolean;
  getFile(relOrAbsPath: string): SnapshotFile | null;
  getStrippedContent(relOrAbsPath: string): string | null;
  getRelPaths(filter?: SnapshotFileFilter): string[];
  getFiles(filter?: SnapshotFileFilter): SnapshotFile[];
}

function normalizeRelPath(rootDir: string, relOrAbsPath: string): string {
  if (path.isAbsolute(relOrAbsPath)) {
    return toPosix(rootDir, relOrAbsPath);
  }
  return relOrAbsPath.replace(/\\/g, '/').replace(/^\.\//, '');
}

function matchesDir(relPath: string, dir: string, shallow: boolean): boolean {
  const cleanDir = dir.replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/+$/, '');
  if (!cleanDir || cleanDir === '.') {
    return shallow ? !relPath.includes('/') : true;
  }
  const prefix = `${cleanDir}/`;
  if (!relPath.startsWith(prefix)) return false;
  if (shallow) {
    return !relPath.slice(prefix.length).includes('/');
  }
  return true;
}

function matchesFilter(relPath: string, filter?: SnapshotFileFilter): boolean {
  if (!filter) return true;

  const shallow = filter.shallow ?? false;
  if (filter.dir !== undefined && !matchesDir(relPath, filter.dir, shallow)) {
    return false;
  }
  if (filter.dirs !== undefined && !filter.dirs.some((d) => matchesDir(relPath, d, shallow))) {
    return false;
  }

  const baseName = relPath.slice(relPath.lastIndexOf('/') + 1);
  if (filter.exts !== undefined && !filter.exts.some((ext) => baseName.endsWith(ext))) {
    return false;
  }

  const isTest = TEST_FILE_RE.test(baseName);
  if (filter.onlyTests && !isTest) return false;
  if (filter.includeTests === false && isTest) return false;

  return true;
}

/**
 * Walks `repoRoot` once (ignoring `node_modules`, `dist`, and `.git`) and returns a
 * `RepoSnapshot` with lazy per-file content/line/stripped-source memoization.
 */
export function createRepoSnapshot(repoRoot: string): RepoSnapshot {
  const resolvedRoot = path.resolve(repoRoot);
  const relToAbs = new Map<string, string>();

  const walk = (dir: string) => {
    if (!fs.existsSync(dir)) return;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile()) {
        const relPath = toPosix(resolvedRoot, fullPath);
        relToAbs.set(relPath, path.resolve(fullPath));
      }
    }
  };

  walk(resolvedRoot);

  const allRelPaths = [...relToAbs.keys()].sort((a, b) => a.localeCompare(b));
  const fileCache = new Map<string, SnapshotFile>();
  const strippedCache = new Map<string, string>();

  const hasFile = (relOrAbsPath: string): boolean => {
    const rel = normalizeRelPath(resolvedRoot, relOrAbsPath);
    return relToAbs.has(rel);
  };

  const getFile = (relOrAbsPath: string): SnapshotFile | null => {
    const rel = normalizeRelPath(resolvedRoot, relOrAbsPath);
    const cached = fileCache.get(rel);
    if (cached) return cached;

    const absPath = relToAbs.get(rel);
    if (!absPath) return null;

    const content = fs.readFileSync(absPath, 'utf8');
    const entry: SnapshotFile = {
      absPath,
      relPath: rel,
      content,
      lines: content.split(/\r?\n/),
    };
    fileCache.set(rel, entry);
    return entry;
  };

  const getStrippedContent = (relOrAbsPath: string): string | null => {
    const rel = normalizeRelPath(resolvedRoot, relOrAbsPath);
    const cached = strippedCache.get(rel);
    if (cached !== undefined) return cached;

    const file = getFile(rel);
    if (!file) return null;

    const stripped = stripComments(file.content);
    strippedCache.set(rel, stripped);
    return stripped;
  };

  const getRelPaths = (filter?: SnapshotFileFilter): string[] => {
    if (!filter) return [...allRelPaths];
    return allRelPaths.filter((rel) => matchesFilter(rel, filter));
  };

  const getFiles = (filter?: SnapshotFileFilter): SnapshotFile[] => {
    const rels = getRelPaths(filter);
    const results: SnapshotFile[] = [];
    for (const rel of rels) {
      const file = getFile(rel);
      if (file) results.push(file);
    }
    return results;
  };

  return {
    rootDir: resolvedRoot,
    allRelPaths,
    hasFile,
    getFile,
    getStrippedContent,
    getRelPaths,
    getFiles,
  };
}
