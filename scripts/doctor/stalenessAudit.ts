import fs from 'node:fs';
import path from 'node:path';
import { stripComments, toPosix } from './doctorFsUtils.ts';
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

function isTestFile(name: string): boolean {
  return /\.test\.(?:ts|tsx|mts|cts|js|jsx|mjs|cjs)$/.test(name);
}

function walkFiles(dir: string, exts: readonly string[]): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.git') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext)) && !isTestFile(entry.name)) {
      results.push(path.resolve(full));
    }
  }
  return results;
}

function extractRelativeImports(source: string): string[] {
  const cleaned = stripComments(source);
  const specifiers: string[] = [];
  const patterns = [
    /\b(?:import|export)\s+(?:type\s+)?[^;'"`]*?\bfrom\s+['"](\.[^'"]+)['"]/g,
    /\bimport\s+['"](\.[^'"]+)['"]/g,
    /\bimport\s*\(\s*['"](\.[^'"]+)['"]\s*\)/g,
  ];
  for (const pattern of patterns) {
    for (const match of cleaned.matchAll(pattern)) {
      specifiers.push(match[1]);
    }
  }
  return specifiers;
}

function resolveImportPath(importer: string, specifier: string): string | null {
  const base = path.resolve(path.dirname(importer), specifier);
  const candidates = [base];
  for (const ext of CODE_EXTS) {
    candidates.push(base + ext);
    candidates.push(path.join(base, `index${ext}`));
  }
  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return path.resolve(candidate);
    }
  }
  return null;
}

function collectEntryPoints(repoRoot: string): string[] {
  const entries: string[] = [];
  for (const rel of ['src/main.tsx', 'server.ts', 'vite.config.ts']) {
    const abs = path.resolve(repoRoot, rel);
    if (fs.existsSync(abs)) entries.push(abs);
  }
  const scriptsDir = path.join(repoRoot, 'scripts');
  if (fs.existsSync(scriptsDir)) {
    for (const entry of fs.readdirSync(scriptsDir, { withFileTypes: true })) {
      if (
        entry.isFile() &&
        (entry.name.endsWith('.mjs') || entry.name.endsWith('.ts')) &&
        !isTestFile(entry.name)
      ) {
        entries.push(path.resolve(scriptsDir, entry.name));
      }
    }
  }
  return entries;
}

export function auditOrphanedProdFiles(repoRoot: string): string[] {
  const visited = new Set<string>();
  const stack = collectEntryPoints(repoRoot);

  while (stack.length > 0) {
    const current = stack.pop()!;
    if (visited.has(current)) continue;
    visited.add(current);
    if (!CODE_EXTS.some((ext) => current.endsWith(ext))) continue;

    const source = fs.readFileSync(current, 'utf8');
    for (const spec of extractRelativeImports(source)) {
      const target = resolveImportPath(current, spec);
      if (target && !visited.has(target)) {
        stack.push(target);
      }
    }
  }

  const issues: string[] = [];
  for (const rootDir of ['src', 'server', 'shared']) {
    for (const file of walkFiles(path.join(repoRoot, rootDir), ['.ts', '.tsx'])) {
      const rel = toPosix(repoRoot, file);
      if (PROD_FILE_ALLOWLIST.has(rel) || rel.startsWith('src/testUtils/')) continue;
      if (!visited.has(file)) {
        issues.push(`Orphaned production file (unreachable from entry points): ${rel}`);
      }
    }
  }
  return issues.sort();
}

function extractTranslationKeys(block: string): string[] {
  return [...block.matchAll(/^\s*'([^']+)'\s*:/gm)].map((m) => m[1]);
}

export function auditUnusedI18nKeys(repoRoot: string): string[] {
  const translationsPath = path.join(repoRoot, 'src', 'utils', 'i18nTranslations.ts');
  if (!fs.existsSync(translationsPath)) return [];

  const source = fs.readFileSync(translationsPath, 'utf8');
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

  const srcFiles = walkFiles(path.join(repoRoot, 'src'), ['.ts', '.tsx']).filter(
    (f) => path.resolve(f) !== path.resolve(translationsPath)
  );
  const corpus = srcFiles.map((f) => fs.readFileSync(f, 'utf8'));
  const dynamicPrefixes = new Set<string>();
  for (const content of corpus) {
    for (const m of content.matchAll(/\b(?:t|translate)\(\s*`([^`$]+)\$\{/g)) {
      dynamicPrefixes.add(m[1]);
    }
  }

  for (const key of enKeys) {
    if ([...dynamicPrefixes].some((prefix) => key.startsWith(prefix))) continue;
    const isReferenced = corpus.some(
      (c) => c.includes(`'${key}'`) || c.includes(`"${key}"`) || c.includes(`\`${key}\``)
    );
    if (!isReferenced) {
      issues.push(`Unused i18n key in src/utils/i18nTranslations.ts: '${key}'`);
    }
  }

  return issues;
}

function walkAllCodeFiles(dir: string, exts: readonly string[]): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.git') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkAllCodeFiles(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(path.resolve(full));
    }
  }
  return results;
}

export function findTrulyDeadExports(repoRoot: string): string[] {
  const candidateFiles = RUNTIME_EXPORT_SCAN_DIRS.flatMap((dir) =>
    walkFiles(path.join(repoRoot, dir), RUNTIME_EXPORT_EXTS)
  ).filter((file) => !BARREL_FILE_NAMES.has(path.basename(file)));

  const corpusFiles = RUNTIME_EXPORT_SCAN_DIRS.flatMap((dir) =>
    walkAllCodeFiles(path.join(repoRoot, dir), CODE_EXTS)
  );
  for (const relRootFile of ROOT_CORPUS_FILES) {
    const abs = path.resolve(repoRoot, relRootFile);
    if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
      corpusFiles.push(abs);
    }
  }

  const corpusByFile = new Map<string, string>();
  const tokenCountsByFile = new Map<string, Map<string, number>>();
  const globalTokenCount = new Map<string, number>();

  for (const file of corpusFiles) {
    const raw = fs.readFileSync(file, 'utf8');
    const cleaned =
      file.endsWith('.json') || file.endsWith('.html') ? raw : stripComments(raw);
    corpusByFile.set(file, cleaned);
    const counts = new Map<string, number>();
    for (const match of cleaned.matchAll(/\b[A-Za-z_$][A-Za-z0-9_$]*\b/g)) {
      const tok = match[0];
      counts.set(tok, (counts.get(tok) ?? 0) + 1);
      globalTokenCount.set(tok, (globalTokenCount.get(tok) ?? 0) + 1);
    }
    tokenCountsByFile.set(file, counts);
  }

  const issues: string[] = [];
  const declRe = /^export\s+(?:async\s+)?(?:function|const|class)\s+([A-Za-z_$][A-Za-z0-9_$]*)\b/gm;

  for (const file of candidateFiles) {
    const cleaned = corpusByFile.get(file) ?? '';
    const fileCounts = tokenCountsByFile.get(file);
    for (const match of cleaned.matchAll(declRe)) {
      const name = match[1];
      if (name.length < 3) continue;
      const selfCount = fileCounts?.get(name) ?? 0;
      const totalCount = globalTokenCount.get(name) ?? 0;
      if (selfCount === 1 && totalCount === 1) {
        issues.push(
          `Dead runtime export (0 external refs, 0 self-uses): ${toPosix(repoRoot, file)}#${name} — remove or wire into runtime/tests.`
        );
      }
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

export function findIneffectiveDynamicImports(repoRoot: string): string[] {
  const srcFiles = walkFiles(path.join(repoRoot, 'src'), ['.ts', '.tsx']);
  const issues: string[] = [];

  const staticClauseRe = /^\s*import\s+([^;'"`]+?)\bfrom\s+['"]([^'"]+)['"]/gm;
  const staticSideEffectRe = /^\s*import\s+['"]([^'"]+)['"]/gm;
  const dynamicImportRe = /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g;

  for (const file of srcFiles) {
    const cleaned = stripComments(fs.readFileSync(file, 'utf8'));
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
          `Ineffective dynamic import (also statically imported in same file, defeating Vite code-splitting): ${toPosix(repoRoot, file)} -> '${spec}'`
        );
      }
    }
  }

  return issues.sort();
}

export function auditRepoStaleness(repoRoot: string): string[] {
  return [
    ...auditOrphanedProdFiles(repoRoot),
    ...auditUnusedI18nKeys(repoRoot),
    ...findTrulyDeadExports(repoRoot),
    ...findIneffectiveDynamicImports(repoRoot),
    ...auditRuntimeStability(repoRoot),
  ];
}
