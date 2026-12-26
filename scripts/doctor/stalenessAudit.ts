import path from 'node:path';
import { createRepoSnapshot, type RepoSnapshot } from './repoSnapshot.ts';
import { auditRuntimeStability } from './runtimeStabilityAudit.ts';

const CODE_EXTS = ['.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs'];
const RUNTIME_EXPORT_SCAN_DIRS = ['src', 'server', 'worker', 'shared', 'scripts'] as const;
const RUNTIME_EXPORT_EXTS = ['.ts', '.tsx', '.mjs'] as const;
const ROOT_CORPUS_FILES = [
  'server.ts',
  'vite.config.ts',
  'package.json',
  'index.html',
  'wrangler.jsonc',
] as const;
const BARREL_FILE_NAMES = new Set(['index.ts', 'index.tsx']);
const PROD_FILE_ALLOWLIST = new Set([
  'server/testHelpers.ts',
  'src/vite-env.d.ts',
]);

function extractRelativeImports(cleanedSource: string): string[] {
  const specifiers: string[] = [];
  const patterns = [
    /\b(?:import|export)\s+(?:type\s+)?[^;'"`]*?\bfrom\s+['"](\.[^'"]+)['"]/g,
    /\bimport\s+['"](\.[^'"]+)['"]/g,
    /\bimport\s*\(\s*['"](\.[^'"]+)['"]\s*\)/g,
  ];
  for (const pattern of patterns) {
    for (const match of cleanedSource.matchAll(pattern)) {
      specifiers.push(match[1]);
    }
  }
  return specifiers;
}

function resolveImportPath(
  importerRel: string,
  specifier: string,
  snapshot: RepoSnapshot
): string | null {
  const importerAbs = path.resolve(snapshot.rootDir, importerRel);
  const base = path.resolve(path.dirname(importerAbs), specifier);
  const candidates = [base];
  for (const ext of CODE_EXTS) {
    candidates.push(base + ext);
    candidates.push(path.join(base, `index${ext}`));
  }
  for (const candidate of candidates) {
    if (snapshot.hasFile(candidate)) {
      const file = snapshot.getFile(candidate);
      if (file) return file.relPath;
    }
  }
  return null;
}

function collectEntryPoints(snapshot: RepoSnapshot): string[] {
  const entries: string[] = [];
  for (const rel of ['src/main.tsx', 'server.ts', 'vite.config.ts']) {
    if (snapshot.hasFile(rel)) entries.push(rel);
  }
  entries.push(
    ...snapshot.getRelPaths({
      dir: 'scripts',
      exts: ['.mjs', '.ts'],
      includeTests: false,
      shallow: true,
    })
  );
  return entries;
}

export function auditOrphanedProdFiles(repoRoot: string, snapshot?: RepoSnapshot): string[] {
  const snap = snapshot ?? createRepoSnapshot(repoRoot);
  const visited = new Set<string>();
  const stack = collectEntryPoints(snap);

  while (stack.length > 0) {
    const current = stack.pop()!;
    if (visited.has(current)) continue;
    visited.add(current);
    if (!CODE_EXTS.some((ext) => current.endsWith(ext))) continue;

    const cleaned = snap.getStrippedContent(current);
    if (cleaned === null) continue;
    for (const spec of extractRelativeImports(cleaned)) {
      const target = resolveImportPath(current, spec, snap);
      if (target && !visited.has(target)) {
        stack.push(target);
      }
    }
  }

  const issues: string[] = [];
  const prodFiles = snap.getRelPaths({
    dirs: ['src', 'server', 'shared'],
    exts: ['.ts', '.tsx'],
    includeTests: false,
  });
  for (const rel of prodFiles) {
    if (PROD_FILE_ALLOWLIST.has(rel) || rel.startsWith('src/testUtils/')) continue;
    if (!visited.has(rel)) {
      issues.push(`Orphaned production file (unreachable from entry points): ${rel}`);
    }
  }
  return issues.sort();
}

function extractTranslationKeys(block: string): string[] {
  return [...block.matchAll(/^\s*'([^']+)'\s*:/gm)].map((m) => m[1]);
}

export function auditUnusedI18nKeys(repoRoot: string, snapshot?: RepoSnapshot): string[] {
  const snap = snapshot ?? createRepoSnapshot(repoRoot);
  const translationsRel = 'src/utils/i18nTranslations.ts';
  const translationsFile = snap.getFile(translationsRel);
  if (!translationsFile) return [];

  const source = translationsFile.content;
  const enMatch = source.match(/EN_TRANSLATIONS\s*=\s*\{([\s\S]*?)\}\s*as\s*const\s*;/);
  const idMatch = source.match(/ID_TRANSLATIONS[^=]*=\s*\{([\s\S]*?)\}\s*;/);
  if (!enMatch || !idMatch) {
    return ['Could not parse EN_TRANSLATIONS / ID_TRANSLATIONS blocks in src/utils/i18nTranslations.ts.'];
  }

  const enKeys = extractTranslationKeys(enMatch[1]);
  const idKeys = extractTranslationKeys(idMatch[1]);
  const enSet = new Set(enKeys);
  const idSet = new Set(idKeys);
  const issues: string[] = [];

  for (const key of enKeys) {
    if (!idSet.has(key)) issues.push(`i18n key missing in ID_TRANSLATIONS: '${key}'`);
  }
  for (const key of idKeys) {
    if (!enSet.has(key)) issues.push(`i18n key missing in EN_TRANSLATIONS: '${key}'`);
  }

  const srcFiles = snap
    .getFiles({ dir: 'src', exts: ['.ts', '.tsx'], includeTests: false })
    .filter((f) => f.relPath !== translationsRel);
  const joinedCorpus = srcFiles.map((f) => f.content).join('\n');
  const dynamicPrefixes: string[] = [];
  const dynamicPrefixSet = new Set<string>();
  for (const m of joinedCorpus.matchAll(/\b(?:t|translate)\(\s*`([^`$]+)\$\{/g)) {
    if (!dynamicPrefixSet.has(m[1])) {
      dynamicPrefixSet.add(m[1]);
      dynamicPrefixes.push(m[1]);
    }
  }

  for (const key of enKeys) {
    if (dynamicPrefixes.some((prefix) => key.startsWith(prefix))) continue;
    const isReferenced =
      joinedCorpus.includes(`'${key}'`) ||
      joinedCorpus.includes(`"${key}"`) ||
      joinedCorpus.includes(`\`${key}\``);
    if (!isReferenced) {
      issues.push(`Unused i18n key in src/utils/i18nTranslations.ts: '${key}'`);
    }
  }

  return issues;
}

export function findTrulyDeadExports(repoRoot: string, snapshot?: RepoSnapshot): string[] {
  const snap = snapshot ?? createRepoSnapshot(repoRoot);
  const candidateRels = snap
    .getRelPaths({
      dirs: RUNTIME_EXPORT_SCAN_DIRS,
      exts: RUNTIME_EXPORT_EXTS,
      includeTests: false,
    })
    .filter((rel) => !BARREL_FILE_NAMES.has(path.basename(rel)));

  const corpusRels = snap.getRelPaths({
    dirs: RUNTIME_EXPORT_SCAN_DIRS,
    exts: CODE_EXTS,
  });
  for (const relRootFile of ROOT_CORPUS_FILES) {
    if (snap.hasFile(relRootFile)) {
      corpusRels.push(relRootFile);
    }
  }

  const declRe = /^export\s+(?:async\s+)?(?:function|const|class)\s+([A-Za-z_$][A-Za-z0-9_$]*)\b/gm;
  const candidateExports: Array<{ rel: string; name: string }> = [];
  const candidateNameSet = new Set<string>();

  for (const rel of candidateRels) {
    const cleaned = snap.getStrippedContent(rel);
    if (cleaned === null) continue;
    for (const match of cleaned.matchAll(declRe)) {
      const name = match[1];
      if (name.length < 3) continue;
      candidateExports.push({ rel, name });
      candidateNameSet.add(name);
    }
  }

  if (candidateExports.length === 0) return [];

  const tokenCountsByFile = new Map<string, Map<string, number>>();
  const globalTokenCount = new Map<string, number>();
  const tokenRe = /\b[A-Za-z_$][A-Za-z0-9_$]*\b/g;

  for (const rel of corpusRels) {
    const file = snap.getFile(rel);
    if (!file) continue;
    const cleaned =
      rel.endsWith('.json') || rel.endsWith('.html')
        ? file.content
        : (snap.getStrippedContent(rel) ?? file.content);
    const counts = new Map<string, number>();
    tokenRe.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = tokenRe.exec(cleaned)) !== null) {
      const tok = match[0];
      if (!candidateNameSet.has(tok)) continue;
      counts.set(tok, (counts.get(tok) ?? 0) + 1);
      globalTokenCount.set(tok, (globalTokenCount.get(tok) ?? 0) + 1);
    }
    tokenCountsByFile.set(rel, counts);
  }

  const issues: string[] = [];
  for (const { rel, name } of candidateExports) {
    const selfCount = tokenCountsByFile.get(rel)?.get(name) ?? 0;
    const totalCount = globalTokenCount.get(name) ?? 0;
    if (selfCount === 1 && totalCount === 1) {
      issues.push(
        `Dead runtime export (0 external refs, 0 self-uses): ${rel}#${name} — remove or wire into runtime/tests.`
      );
    }
  }
  return issues.sort();
}

function isTypeOnlyImportClause(clause: string): boolean {
  const trimmed = clause.trim();
  if (/^type\b/.test(trimmed)) return true;
  if (/^\{[\s\S]*\}$/.test(trimmed)) {
    const inner = trimmed.slice(1, -1).trim();
    if (!inner) return true;
    const specifiers = inner
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return specifiers.length > 0 && specifiers.every((s) => /^type\s+/.test(s));
  }
  return false;
}

export function findIneffectiveDynamicImports(repoRoot: string, snapshot?: RepoSnapshot): string[] {
  const snap = snapshot ?? createRepoSnapshot(repoRoot);
  const srcRels = snap.getRelPaths({ dir: 'src', exts: ['.ts', '.tsx'], includeTests: false });
  const issues: string[] = [];

  const staticClauseRe = /^\s*import\s+([^;'"`]+?)\bfrom\s+['"]([^'"]+)['"]/gm;
  const staticSideEffectRe = /^\s*import\s+['"]([^'"]+)['"]/gm;
  const dynamicImportRe = /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g;

  for (const rel of srcRels) {
    const cleaned = snap.getStrippedContent(rel);
    if (cleaned === null) continue;
    const staticValueSpecs = new Set<string>();
    const dynamicSpecs = new Set<string>();

    for (const match of cleaned.matchAll(staticClauseRe)) {
      if (!isTypeOnlyImportClause(match[1])) {
        staticValueSpecs.add(match[2]);
      }
    }
    for (const match of cleaned.matchAll(staticSideEffectRe)) {
      staticValueSpecs.add(match[1]);
    }
    for (const match of cleaned.matchAll(dynamicImportRe)) {
      dynamicSpecs.add(match[1]);
    }

    for (const spec of dynamicSpecs) {
      if (staticValueSpecs.has(spec)) {
        issues.push(
          `Ineffective dynamic import (also statically imported in same file, defeating Vite code-splitting): ${rel} -> '${spec}'`
        );
      }
    }
  }

  return issues.sort();
}

export function auditRepoStaleness(repoRoot: string, snapshot?: RepoSnapshot): string[] {
  const snap = snapshot ?? createRepoSnapshot(repoRoot);
  return [
    ...auditOrphanedProdFiles(repoRoot, snap),
    ...auditUnusedI18nKeys(repoRoot, snap),
    ...findTrulyDeadExports(repoRoot, snap),
    ...findIneffectiveDynamicImports(repoRoot, snap),
    ...auditRuntimeStability(repoRoot, snap),
  ];
}
