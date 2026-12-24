import path from 'node:path';

/**
 * Converts an absolute or relative path into a POSIX-normalized path relative to `rootDir`.
 */
export function toPosix(rootDir: string, filePath: string): string {
  return path.relative(rootDir, filePath).replace(/\\/g, '/');
}

/**
 * Strips block comments and line comments from JS/TS source without clobbering
 * URLs (`http://`, `https://`) or escaped slashes inside regex literals.
 */
export function stripComments(source: string): string {
  return source
    .replace(/(^|[\s;,({])\/\*[\s\S]*?\*\//gm, '$1')
    .replace(/(^|[^:\\])\/\/.*$/gm, '$1');
}
