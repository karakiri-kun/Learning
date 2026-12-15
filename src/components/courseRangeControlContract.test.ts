import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const COMPONENTS_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../components');

function collectComponentFiles(directory: string): string[] {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) return collectComponentFiles(fullPath);
    return entry.isFile() && /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)
      ? [fullPath]
      : [];
  });
}

test('every course range input is controlled and has a change handler', () => {
  const files = collectComponentFiles(COMPONENTS_ROOT);
  const violations: string[] = [];
  let rangeCount = 0;

  for (const file of files) {
    const source = fs.readFileSync(file, 'utf8');
    let cursor = 0;
    while ((cursor = source.indexOf('type="range"', cursor)) !== -1) {
      rangeCount++;
      const inputStart = source.lastIndexOf('<input', cursor);
      const inputEnd = source.indexOf('/>', cursor);
      const relativePath = path.relative(COMPONENTS_ROOT, file).replace(/\\/g, '/');

      if (inputStart === -1 || inputEnd === -1) {
        violations.push(`${relativePath}: could not locate the complete range input`);
        cursor += 'type="range"'.length;
        continue;
      }

      const input = source.slice(inputStart, inputEnd + 2);
      if (!/\bvalue\s*=/.test(input)) {
        violations.push(`${relativePath}: range input must bind its value to state`);
      }
      if (!/\bonChange\s*=/.test(input)) {
        violations.push(`${relativePath}: range input must handle state changes`);
      }
      cursor += 'type="range"'.length;
    }
  }

  assert.ok(rangeCount > 0, 'Expected to discover course range inputs');
  assert.deepEqual(violations, [], violations.join('\\n'));
});
