import { stripComments } from './doctorFsUtils.ts';
import { createRepoSnapshot, type RepoSnapshot } from './repoSnapshot.ts';

export const CORE_MEMOIZED_PROVIDER_HOOKS = [
  'src/context/useWorkbenchDerivedState.ts',
  'src/context/useWorkbenchHandlers.ts',
  'src/context/useWorkbenchCoordinatorActions.ts',
  'src/context/useWorkbenchExecutionCoach.ts',
  'src/hooks/planner/useStrictLockIn.ts',
  'src/hooks/planner/usePlannerNotifications.ts',
  'src/hooks/planner/usePlannerSchedule.ts',
  'src/hooks/planner/useFocusTimer.ts',
  'src/hooks/planner/useGoogleCalendarSync.ts',
  'src/hooks/progress/useCodeBuffers.ts',
  'src/hooks/progress/useLearningTelemetry.ts',
  'src/hooks/progress/useProgressImportExport.ts',
  'src/hooks/useEditorSessionController.ts',
  'src/hooks/useMasteryMentor.ts',
  'src/hooks/usePostRunVerifier.ts',
  'src/hooks/useRustRunner.ts',
  'src/hooks/useTutorCoach.ts',
  'src/hooks/useWorkbenchNavigation.ts',
] as const;

const EFFECT_CALL_RE = /\b(useEffect|useLayoutEffect)\s*\(/g;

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
export function findMissingDepEffects(
  src: string,
  relPath: string,
  alreadyStripped = false
): string[] {
  const issues: string[] = [];
  const cleaned = alreadyStripped ? src : stripComments(src);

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
export function auditCoreProviderHookMemoization(
  rootDir: string,
  snapshot?: RepoSnapshot
): string[] {
  const snap = snapshot ?? createRepoSnapshot(rootDir);
  const issues: string[] = [];

  for (const relPath of CORE_MEMOIZED_PROVIDER_HOOKS) {
    const cleaned = snap.getStrippedContent(relPath);
    if (cleaned === null) {
      issues.push(`Core memoized provider hook missing: ${relPath}`);
      continue;
    }
    if (!/\breturn\s+useMemo\s*\(/.test(cleaned)) {
      issues.push(
        `Unmemoized provider hook return in ${relPath} — wrap the returned object in return useMemo(() => ({ ... }), [...]) to prevent WorkbenchProvider broadcast storms.`
      );
    }
  }
  return issues;
}

/** Runs both static runtime stability guards (missing-deps effects + core provider hook memoization). */
export function auditRuntimeStability(rootDir: string, snapshot?: RepoSnapshot): string[] {
  const snap = snapshot ?? createRepoSnapshot(rootDir);
  const issues: string[] = [];
  for (const rel of snap.getRelPaths({ dir: 'src', exts: ['.ts', '.tsx'], includeTests: false })) {
    const cleaned = snap.getStrippedContent(rel);
    if (cleaned !== null) {
      issues.push(...findMissingDepEffects(cleaned, rel, true));
    }
  }
  issues.push(...auditCoreProviderHookMemoization(rootDir, snap));
  return issues.sort();
}
