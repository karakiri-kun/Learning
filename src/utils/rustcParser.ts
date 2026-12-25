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
