import fs from 'node:fs';
import path from 'node:path';
import * as ts from 'typescript';
import { findImportCycles } from './cycleGraph.ts';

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

function hasRuntimeImportClause(clause: ts.ImportClause | undefined): boolean {
  if (!clause) return true;
  if (clause.isTypeOnly) return false;
  if (clause.name) return true;
  const bindings = clause.namedBindings;
  if (!bindings) return false;
  if (ts.isNamespaceImport(bindings)) return true;
  return bindings.elements.some((element) => !element.isTypeOnly);
}

function isRuntimeExport(node: ts.ExportDeclaration): boolean {
  if (node.isTypeOnly) return false;
  if (!node.exportClause || ts.isNamespaceExport(node.exportClause)) return true;
  return node.exportClause.elements.some((element) => !element.isTypeOnly);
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

function resolveRuntimeSpecifiers(filePath: string, repoRoot: string, knownFiles: Set<string>): string[] {
  const ext = path.extname(filePath);
  const scriptKind = ext === '.tsx' ? ts.ScriptKind.TSX : /\.(?:js|jsx|mjs|cjs)$/.test(ext) ? ts.ScriptKind.JS : ts.ScriptKind.TS;
  const source = ts.createSourceFile(filePath, fs.readFileSync(filePath, 'utf8'), ts.ScriptTarget.Latest, true, scriptKind);
  const specifiers: string[] = [];

  function visit(node: ts.Node): void {
    if (ts.isImportDeclaration(node) && hasRuntimeImportClause(node.importClause) && ts.isStringLiteral(node.moduleSpecifier)) {
      specifiers.push(node.moduleSpecifier.text);
    } else if (ts.isExportDeclaration(node) && isRuntimeExport(node) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
      specifiers.push(node.moduleSpecifier.text);
    } else if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments.length === 1 &&
      ts.isStringLiteral(node.arguments[0])
    ) {
      specifiers.push(node.arguments[0].text);
    } else if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === 'require' &&
      node.arguments.length === 1 &&
      ts.isStringLiteral(node.arguments[0])
    ) {
      specifiers.push(node.arguments[0].text);
    }
    ts.forEachChild(node, visit);
  }

  visit(source);
  return specifiers
    .map((specifier) => resolveLocalImport(filePath, specifier, repoRoot, knownFiles))
    .filter((resolved): resolved is string => resolved !== null);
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
  for (const file of sourceFiles) graph.set(file, new Set(resolveRuntimeSpecifiers(file, repoRoot, knownFiles)));
  return findImportCycles(graph).map((cycle) =>
    'Circular runtime source imports: ' +
    cycle.map((file) => path.relative(repoRoot, file).replace(/\\/g, '/')).join(' -> ')
  );
}
