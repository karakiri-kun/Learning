import fs from 'node:fs';
import path from 'node:path';
import { stripComments, toPosix } from './doctorFsUtils.ts';

export const CORE_MEMOIZED_PROVIDER_HOOKS = [
  'src/context/useWorkbenchDerivedState.ts',
  'src/context/useWorkbenchHandlers.ts',
  'src/context/useWorkbenchCoordinatorActions.ts',
  'src/context/useWorkbenchExecutionCoach.ts',
  'src/hooks/planner/useStrictLockIn.ts',
  'src/hooks/planner/usePlannerNotifications.ts',
  'src/hooks/planner/usePlannerSchedule.ts',
  'src/hooks/planner/useFocusTimer.ts',
  'src/hooks/useMasteryMentor.ts',
  'src/hooks/usePostRunVerifier.ts',
  'src/hooks/useRustRunner.ts',
  'src/hooks/useWorkbenchNavigation.ts',
] as const;

const EFFECT_CALL_RE = /\b(useEffect|useLayoutEffect)\s*\(/g;
const TEST_FILE_RE = /\.test\.(?:ts|tsx|mts|cts|js|jsx|mjs|cjs)$/;

function walkNonTestSrcFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.git') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkNonTestSrcFiles(full));
    } else if ((entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) && !TEST_FILE_RE.test(entry.name)) {
      results.push(path.resolve(full));
    }
  }
  return results;
}

function lineNumberAt(src: string, index: number): number {
  let line = 1;
  for (let i = 0; i < index; i++) {
    if (src.charCodeAt(i) === 10) line++;
  }
  return line;
}

/** Balanced paren/quote/comment scanner starting at `(` to locate the matching `)` and final top-level arg. */
function inspectCallArgs(
  src: string,
  openParenIdx: number
): { hasComma: boolean; lastTokenChar: string } | null {
  let depth = 1;
  let braceDepth = 0;
  let bracketDepth = 0;
  let quote: string | null = null;
  let inLineComment = false;
  let inBlockComment = false;
  let hasComma = false;
  let lastTokenChar = '';
  let prevTokenChar = '';

  for (let i = openParenIdx + 1; i < src.length; i++) {
    const ch = src[i];
    const next = src[i + 1] ?? '';

    if (inLineComment) {
      if (ch === '\n') inLineComment = false;
      continue;
    }
    if (inBlockComment) {
      if (ch === '*' && next === '/') { inBlockComment = false; i++; }
      continue;
    }
    if (quote) {
      if (ch === '\\') { i++; continue; }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '/' && next === '/') { inLineComment = true; i++; continue; }
    if (ch === '/' && next === '*') { inBlockComment = true; i++; continue; }
    if (ch === '\'' || ch === '"' || ch === '`') {
      quote = ch;
      prevTokenChar = lastTokenChar;
      lastTokenChar = ch;
      continue;
    }

    if (ch === '(') {
      depth++;
    } else if (ch === ')') {
      depth--;
      if (depth === 0) {
        return { hasComma, lastTokenChar: lastTokenChar === ',' ? prevTokenChar : lastTokenChar };
      }
    } else if (depth === 1) {
      if (ch === '{') braceDepth++;
      else if (ch === '}') braceDepth = Math.max(0, braceDepth - 1);
      else if (ch === '[') bracketDepth++;
      else if (ch === ']') bracketDepth = Math.max(0, bracketDepth - 1);
      else if (ch === ',' && braceDepth === 0 && bracketDepth === 0) hasComma = true;
    }

    if (!/\s/.test(ch)) {
      prevTokenChar = lastTokenChar;
      lastTokenChar = ch;
    }
  }
  return null;
}

/** Flags any `useEffect`/`useLayoutEffect` call whose final argument is not a dependency array (`]`). */
export function findMissingDepEffects(src: string, relPath: string): string[] {
  const issues: string[] = [];
  const cleaned = stripComments(src);

  for (const match of cleaned.matchAll(EFFECT_CALL_RE)) {
    const hookName = match[1];
    const matchStart = match.index ?? 0;
    if (/\bfunction\s+$/.test(cleaned.slice(Math.max(0, matchStart - 20), matchStart))) continue;

    const result = inspectCallArgs(cleaned, matchStart + match[0].length - 1);
    if (!result) continue;

    if (!result.hasComma || result.lastTokenChar !== ']') {
      issues.push(
        `Missing dependency array in ${hookName}(...) at ${relPath}:${lineNumberAt(cleaned, matchStart)} — add an explicit dependency array so the effect cannot run on every render.`
      );
    }
  }
  return issues;
}

/** Verifies each core provider/planner hook returns `useMemo(...)` rather than an unmemoized object literal. */
export function auditCoreProviderHookMemoization(rootDir: string): string[] {
  const issues: string[] = [];

  for (const relPath of CORE_MEMOIZED_PROVIDER_HOOKS) {
    const absPath = path.join(rootDir, relPath);
    if (!fs.existsSync(absPath)) {
      issues.push(`Core memoized provider hook missing: ${relPath}`);
      continue;
    }
    const cleaned = stripComments(fs.readFileSync(absPath, 'utf8'));
    if (!/\breturn\s+useMemo\s*\(/.test(cleaned)) {
      issues.push(
        `Unmemoized provider hook return in ${relPath} — wrap the returned object in return useMemo(() => ({ ... }), [...]) to prevent WorkbenchProvider broadcast storms.`
      );
    }
  }
  return issues;
}

/** Runs both static runtime stability guards (missing-deps effects + core provider hook memoization). */
export function auditRuntimeStability(rootDir: string): string[] {
  const issues: string[] = [];
  for (const file of walkNonTestSrcFiles(path.join(rootDir, 'src'))) {
    issues.push(...findMissingDepEffects(fs.readFileSync(file, 'utf8'), toPosix(rootDir, file)));
  }
  issues.push(...auditCoreProviderHookMemoization(rootDir));
  return issues.sort();
}
