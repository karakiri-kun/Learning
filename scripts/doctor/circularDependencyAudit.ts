import fs from 'node:fs';
import path from 'node:path';
import { findImportCycles } from './cycleGraph.ts';

type ModuleToken = { kind: 'identifier' | 'string' | 'punctuation'; value: string };

const SOURCE_EXTENSIONS = ['.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs'];

function collectProductionFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const found: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.git') continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      found.push(...collectProductionFiles(fullPath));
    } else if (
      SOURCE_EXTENSIONS.some((extension) => entry.name.endsWith(extension)) &&
      !entry.name.endsWith('.d.ts') &&
      !/\.test\.(?:ts|tsx|mts|cts|js|jsx|mjs|cjs)$/.test(entry.name)
    ) {
      found.push(path.resolve(fullPath));
    }
  }
  return found;
}

function tokenizeModuleSyntax(source: string): ModuleToken[] {
  const tokens: ModuleToken[] = [];
  let index = 0;
  while (index < source.length) {
    const ch = source[index];
    const next = source[index + 1];
    if (/\s/.test(ch)) {
      index++;
      continue;
    }
    if (ch === '/' && next === '/') {
      index = source.indexOf('\n', index + 2);
      if (index === -1) break;
      continue;
    }
    if (ch === '/' && next === '*') {
      const end = source.indexOf('*/', index + 2);
      index = end === -1 ? source.length : end + 2;
      continue;
    }
    if (ch === '"' || ch === "'") {
      const quote = ch;
      let value = '';
      index++;
      while (index < source.length && source[index] !== quote) {
        if (source[index] === '\\' && index + 1 < source.length) {
          value += source[index + 1];
          index += 2;
        } else {
          value += source[index++];
        }
      }
      if (source[index] === quote) index++;
      tokens.push({ kind: 'string', value });
      continue;
    }
    if (ch === '`') {
      index++;
      while (index < source.length) {
        if (source[index] === '\\') {
          index += 2;
        } else if (source[index++] === '`') {
          break;
        }
      }
      continue;
    }
    if (/[A-Za-z_$]/.test(ch)) {
      const start = index++;
      while (index < source.length && /[A-Za-z0-9_$]/.test(source[index])) index++;
      tokens.push({ kind: 'identifier', value: source.slice(start, index) });
      continue;
    }
    tokens.push({ kind: 'punctuation', value: ch });
    index++;
  }
  return tokens;
}

function clauseIsTypeOnly(tokens: ModuleToken[]): boolean {
  if (tokens[0]?.value === 'type') return true;
  if (tokens[0]?.kind === 'identifier') return false;
  const open = tokens.findIndex((token) => token.value === '{');
  const close = tokens.findIndex((token, index) => index > open && token.value === '}');
  if (open === -1 || close === -1) return false;
  const specifiers: ModuleToken[][] = [];
  let current: ModuleToken[] = [];
  let depth = 0;
  for (const token of tokens.slice(open + 1, close)) {
    if (token.value === ',' && depth === 0) {
      specifiers.push(current);
      current = [];
      continue;
    }
    if (token.value === '{') depth++;
    if (token.value === '}') depth--;
    current.push(token);
  }
  if (current.length > 0) specifiers.push(current);
  return specifiers.length > 0 && specifiers.every((specifier) => specifier[0]?.value === 'type');
}

function extractRuntimeImportSpecifiers(source: string): string[] {
  const tokens = tokenizeModuleSyntax(source);
  const specifiers: string[] = [];

  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index];
    const next = tokens[index + 1];
    if (token.kind === 'identifier' && token.value === 'require' && next?.value === '(') {
      if (tokens[index + 2]?.kind === 'string') specifiers.push(tokens[index + 2].value);
      continue;
    }
    if (token.kind !== 'identifier' || (token.value !== 'import' && token.value !== 'export')) continue;
    if (token.value === 'export' && next?.value !== '{' && next?.value !== '*') continue;

    if (token.value === 'import' && next?.value === '(') {
      if (tokens[index + 2]?.kind === 'string') specifiers.push(tokens[index + 2].value);
      continue;
    }
    if (token.value === 'import' && next?.kind === 'string') {
      specifiers.push(next.value);
      continue;
    }

    const clauseStart = index + 1;
    let braceDepth = 0;
    let bracketDepth = 0;
    let parenDepth = 0;
    for (let cursor = clauseStart; cursor < tokens.length; cursor++) {
      const current = tokens[cursor];
      if (
        current.value === ';' &&
        braceDepth === 0 &&
        bracketDepth === 0 &&
        parenDepth === 0
      ) {
        break;
      }
      if (
        current.kind === 'identifier' &&
        current.value === 'from' &&
        braceDepth === 0 &&
        bracketDepth === 0 &&
        parenDepth === 0 &&
        tokens[cursor + 1]?.kind === 'string'
      ) {
        if (!clauseIsTypeOnly(tokens.slice(clauseStart, cursor))) {
          specifiers.push(tokens[cursor + 1].value);
        }
        index = cursor + 1;
        break;
      }
      if (current.value === '{') braceDepth++;
      if (current.value === '}') braceDepth--;
      if (current.value === '[') bracketDepth++;
      if (current.value === ']') bracketDepth--;
      if (current.value === '(') parenDepth++;
      if (current.value === ')') parenDepth--;
    }
  }

  return specifiers;
}

function resolveLocalImport(
  importer: string,
  specifier: string,
  repoRoot: string,
  knownFiles: Set<string>
): string | null {
  let basePath: string;
  if (specifier.startsWith('@/')) {
    basePath = path.resolve(repoRoot, specifier.slice(2));
  } else if (specifier.startsWith('.')) {
    basePath = path.resolve(path.dirname(importer), specifier);
  } else {
    return null;
  }

  const candidates = [basePath];
  for (const extension of SOURCE_EXTENSIONS) {
    candidates.push(basePath + extension);
    candidates.push(path.join(basePath, 'index' + extension));
  }
  return candidates.map((candidate) => path.resolve(candidate)).find((candidate) => knownFiles.has(candidate)) ?? null;
}

export function auditSourceImportCycles(repoRoot: string): string[] {
  const roots = ['src', 'server', 'shared', 'scripts'];
  const sourceFiles = roots.flatMap((root) => collectProductionFiles(path.join(repoRoot, root)));
  for (const entry of fs.readdirSync(repoRoot, { withFileTypes: true })) {
    if (
      entry.isFile() &&
      SOURCE_EXTENSIONS.some((extension) => entry.name.endsWith(extension)) &&
      !entry.name.endsWith('.d.ts') &&
      !/\.test\.(?:ts|tsx|mts|cts|js|jsx|mjs|cjs)$/.test(entry.name)
    ) {
      sourceFiles.push(path.resolve(repoRoot, entry.name));
    }
  }

  const knownFiles = new Set(sourceFiles);
  const graph = new Map<string, Set<string>>();
  for (const file of sourceFiles) {
    const source = fs.readFileSync(file, 'utf8');
    const edges = extractRuntimeImportSpecifiers(source)
      .map((specifier) => resolveLocalImport(file, specifier, repoRoot, knownFiles))
      .filter((resolved): resolved is string => resolved !== null);
    graph.set(file, new Set(edges));
  }

  return findImportCycles(graph).map((cycle) =>
    'Circular runtime source imports: ' +
    cycle.map((file) => path.relative(repoRoot, file).replace(/\\/g, '/')).join(' -> ')
  );
}
