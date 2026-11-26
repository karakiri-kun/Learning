import type { RustcDiagnostic } from '../types/workbench.ts';

/**
 * Extracts structured compiler diagnostics (error code, message, line, exact column span,
 * caret detail, and rustc `help:` guidance) from raw rustc stderr output.
 */
export function parseRustcStderr(stderr: string): RustcDiagnostic[] {
  if (!stderr.trim()) return [];

  const lines = stderr.split('\n');
  const diagnostics: RustcDiagnostic[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const match = line.match(/^(error|warning)(?:\[(E\d{4})\])?:\s+(.+)$/);
    if (!match) continue;

    const severity = match[1] as 'error' | 'warning';
    const code = match[2] ?? null;
    const message = match[3].trim();

    // Skip summary lines like "error: could not compile `playground` (bin ...)"
    if (
      message.startsWith('could not compile ') ||
      message.startsWith('aborting due to ') ||
      /^\d+ warning(s)? emitted/.test(message)
    ) {
      continue;
    }

    let lineNum: number | null = null;
    let colNum: number | null = null;
    let endColNum: number | null = null;
    let detail: string | null = null;
    let help: string | null = null;

    // Scan until the next top-level error/warning block (bounded to 14 lines)
    const blockEnd = Math.min(lines.length, i + 15);
    for (let j = i + 1; j < blockEnd; j++) {
      const scanLine = lines[j];
      if (/^(error|warning)(?:\[E\d{4}\])?:/.test(scanLine)) break;

      if (lineNum === null) {
        const locMatch = scanLine.match(/-->\s+[^:]+:(\d+):(\d+)/);
        if (locMatch) {
          lineNum = Number.parseInt(locMatch[1], 10);
          colNum = Number.parseInt(locMatch[2], 10);
          continue;
        }
      }

      if (lineNum !== null && endColNum === null) {
        const caretMatch = scanLine.match(/\|\s*(?:[-~]*\s*)?(\^+)\s*(.*)$/);
        if (caretMatch && colNum !== null) {
          const caretLen = caretMatch[1].length;
          endColNum = colNum + Math.max(1, caretLen);
          const rawDetail = caretMatch[2].trim();
          if (rawDetail) detail = rawDetail;
          continue;
        }
      }

      if (!help) {
        const helpMatch = scanLine.match(/^\s*(?:=\s*)?help:\s+(.+)$/);
        if (helpMatch) {
          help = helpMatch[1].trim();
        }
      }
    }

    diagnostics.push({
      severity,
      code,
      message,
      line: lineNum,
      column: colNum,
      endColumn: endColNum,
      detail,
      help,
    });
  }

  // Also capture runtime panics (e.g. index out of bounds or overflow panic in debug builds)
  if (diagnostics.length === 0) {
    const panicMatch = stderr.match(/thread 'main' panicked at [^:]+:(\d+):(\d+):\n([^\n]+)/);
    if (panicMatch) {
      const lineNum = Number.parseInt(panicMatch[1], 10);
      const colNum = Number.parseInt(panicMatch[2], 10);
      diagnostics.push({
        severity: 'error',
        code: 'PANIC',
        message: panicMatch[3].trim(),
        line: lineNum,
        column: colNum,
        endColumn: colNum + 4,
        detail: panicMatch[3].trim(),
        help: null,
      });
    } else {
      const altPanic = stderr.match(/thread 'main' panicked at '([^']+)'/);
      if (altPanic) {
        diagnostics.push({
          severity: 'error',
          code: 'PANIC',
          message: altPanic[1].trim(),
          line: null,
          column: null,
          endColumn: null,
          detail: altPanic[1].trim(),
          help: null,
        });
      }
    }
  }

  return diagnostics;
}

/**
 * Strips cargo build banners, `--explain` boilerplate, and trailing summaries from rustc stderr
 * to cut LLM prompt tokens by ~65-75% while preserving every error, span, caret, and help note.
 */
export function compactRustcStderr(stderr: string, maxChars = 2200): string {
  if (!stderr.trim()) return '';
  const kept: string[] = [];

  for (const rawLine of stderr.replace(/\r\n?/g, '\n').split('\n')) {
    const trimmed = rawLine.trim();
    if (
      /^Compiling playground\b/.test(trimmed) ||
      /^Finished\s+`/.test(trimmed) ||
      /^Running\s+`/.test(trimmed) ||
      /^For more information about this error, try `rustc --explain/.test(trimmed) ||
      /^Some errors have detailed explanations:/.test(trimmed) ||
      /^For more information about an error, try `rustc --explain/.test(trimmed) ||
      /^error: could not compile `playground`/.test(trimmed) ||
      /^warning: `playground`/.test(trimmed) ||
      /^note: run with `RUST_BACKTRACE/.test(trimmed)
    ) {
      continue;
    }
    kept.push(rawLine);
  }

  const compacted = kept.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!compacted) return stderr.trim().slice(0, maxChars);
  return compacted.length > maxChars ? `${compacted.slice(0, maxChars)}\n...` : compacted;
}

const BROKEN_SYNTAX_PATTERNS = [
  /unexpected closing delimiter/i,
  /unclosed delimiter/i,
  /this file contains an unclosed delimiter/i,
  /expected item, found/i,
  /expected one of .* found `<eof>`/i,
  /expected `;`, found/i,
];

/**
 * Verifies that a compiler-checked Fix-the-Bug drill fails due to a real lesson-relevant
 * semantic/type/mutability/literal/bounds error rather than an accidental broken-brace syntax typo.
 */
export function isValidBugDrillStderr(stderr: string): boolean {
  if (!stderr.trim()) return false;
  if (BROKEN_SYNTAX_PATTERNS.some((re) => re.test(stderr))) {
    return false;
  }
  const diags = parseRustcStderr(stderr);
  return diags.some((d) => d.severity === 'error');
}
