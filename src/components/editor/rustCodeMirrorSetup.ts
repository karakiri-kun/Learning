import {
  EditorState,
  RangeSetBuilder,
  StateEffect,
  StateField,
} from '@codemirror/state';
import {
  Decoration,
  EditorView,
  type DecorationSet,
} from '@codemirror/view';
import {
  HighlightStyle,
  syntaxTree,
} from '@codemirror/language';
import { type Diagnostic } from '@codemirror/lint';
import { tags } from '@lezer/highlight';
import { runRustPreFlightLint } from '../../utils/rustPreFlight';
import type { RustcDiagnostic } from '../../types/workbench';

export type PreFlightMode = 'none' | 'quick-fixes' | 'all';

export interface CursorInfo {
  line: number;
  col: number;
  totalLines: number;
}

// Custom state effect & field to apply full-row crimson highlights on real rustc error lines
export const setErrorLinesEffect = StateEffect.define<number[]>();

const errorLineDecoration = Decoration.line({ class: 'cm-rustc-error-line' });

export const errorLinesField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none;
  },
  update(decorations, tr) {
    let next = decorations.map(tr.changes);
    for (const effect of tr.effects) {
      if (effect.is(setErrorLinesEffect)) {
        const builder = new RangeSetBuilder<Decoration>();
        const uniqueSorted = [...new Set(effect.value)]
          .filter((ln) => ln >= 1 && ln <= tr.state.doc.lines)
          .sort((a, b) => a - b);
        for (const ln of uniqueSorted) {
          const lineObj = tr.state.doc.line(ln);
          builder.add(lineObj.from, lineObj.from, errorLineDecoration);
        }
        next = builder.finish();
      }
    }
    return next;
  },
  provide: (field) => EditorView.decorations.from(field),
});

// Dark Rust IDE Theme matching the workbench design system
export const rustWorkbenchTheme = EditorView.theme(
  {
    '&': {
      height: '100%',
      width: '100%',
      backgroundColor: '#131518',
      color: '#ECEEF2',
      fontSize: '13.5px',
      fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    },
    '&.cm-focused': {
      outline: 'none',
    },
    '.cm-scroller': {
      overflow: 'auto',
      lineHeight: '1.65',
      fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
      fontVariantLigatures: 'none',
    },
    '.cm-content': {
      padding: '14px 0',
      caretColor: '#F3F4F6',
    },
    '.cm-line': {
      padding: '0 16px',
    },
    '.cm-gutters': {
      backgroundColor: '#121417',
      color: '#8C95A8',
      borderRight: '1px solid #21242B',
      minWidth: '46px',
      userSelect: 'none',
    },
    '.cm-lineNumbers .cm-gutterElement': {
      padding: '0 12px 0 8px',
      fontVariantNumeric: 'tabular-nums',
      fontSize: '12.5px',
    },
    '.cm-activeLineGutter': {
      backgroundColor: 'rgba(255, 255, 255, 0.04)',
      color: '#ECEEF2',
      fontWeight: '500',
    },
    '.cm-activeLine': {
      backgroundColor: 'rgba(255, 255, 255, 0.035)',
    },
    '.cm-rustc-error-line': {
      backgroundColor: 'rgba(239, 68, 68, 0.11)',
      boxShadow: 'inset 2px 0 0 rgba(248, 113, 113, 0.85)',
    },
    '.cm-cursor, .cm-dropCursor': {
      borderLeftColor: '#F3F4F6',
      borderLeftWidth: '2px',
    },
    '.cm-selectionBackground, &.cm-focused .cm-selectionBackground, ::selection': {
      backgroundColor: 'color-mix(in srgb, var(--course-accent) 28%, transparent) !important',
    },
    '.cm-matchingBracket': {
      backgroundColor: 'rgba(125, 211, 252, 0.18)',
      outline: '1px solid rgba(125, 211, 252, 0.5)',
      borderRadius: '2px',
    },
    '.cm-diagnostic': {
      fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
      fontSize: '12px',
      lineHeight: '1.45',
      padding: '6px 10px',
    },
    '.cm-diagnostic-error': {
      borderLeft: '3px solid #F87171',
    },
    '.cm-diagnostic-warning': {
      borderLeft: '3px solid #FBBF24',
    },
    '.cm-diagnostic-info': {
      borderLeft: '3px solid #7DD3FC',
    },
    '.cm-diagnosticAction': {
      marginLeft: '8px',
      padding: '2px 8px',
      borderRadius: '4px',
      backgroundColor: 'var(--course-accent)',
      color: '#FFFFFF',
      fontSize: '11px',
      fontWeight: '600',
      cursor: 'pointer',
      border: 'none',
    },
    '.cm-diagnosticAction:hover': {
      filter: 'brightness(1.08)',
    },
    '.cm-tooltip': {
      backgroundColor: '#1B1E26',
      border: '1px solid #323746',
      borderRadius: '6px',
      color: '#ECEEF2',
      boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45)',
    },
    '.cm-lintRange-error': {
      backgroundImage: 'none',
      textDecoration: 'underline wavy #F87171',
      textUnderlineOffset: '3px',
    },
    '.cm-lintRange-warning': {
      backgroundImage: 'none',
      textDecoration: 'underline wavy #FBBF24',
      textUnderlineOffset: '3px',
    },
    '.cm-lintRange-info': {
      backgroundImage: 'none',
      textDecoration: 'underline dotted #7DD3FC',
      textUnderlineOffset: '3px',
    },
  },
  { dark: true }
);

export const rustHighlightStyle = HighlightStyle.define([
  { tag: [tags.comment, tags.lineComment, tags.blockComment], color: '#6B7280', fontStyle: 'italic' },
  { tag: [tags.string, tags.special(tags.string)], color: '#86EFAC' },
  { tag: tags.character, color: '#FDE047' },
  { tag: [tags.keyword, tags.controlKeyword, tags.definitionKeyword, tags.modifier], color: '#F48C64', fontWeight: '500' },
  { tag: [tags.typeName, tags.standard(tags.typeName)], color: '#7DD3FC' },
  { tag: tags.bool, color: '#C4B5FD' },
  { tag: [tags.number, tags.integer, tags.float], color: '#FBBF24' },
  { tag: [tags.macroName, tags.function(tags.variableName)], color: '#FDA4AF' },
  { tag: [tags.punctuation, tags.operator, tags.brace, tags.squareBracket, tags.paren], color: '#9CA3AF' },
  { tag: tags.variableName, color: '#ECEEF2' },
]);

export function mapRustcDiagnosticsToCM(
  doc: EditorState['doc'],
  diagnostics: RustcDiagnostic[],
  editedLines: ReadonlySet<number>,
  onAskCoach?: () => void
): Diagnostic[] {
  const result: Diagnostic[] = [];
  for (const diag of diagnostics) {
    if (diag.line === null || diag.line < 1 || diag.line > doc.lines) continue;
    if (editedLines.has(diag.line)) continue;
    const lineObj = doc.line(diag.line);
    const colStart = diag.column && diag.column >= 1 ? diag.column - 1 : 0;
    const from = Math.min(lineObj.to, lineObj.from + colStart);
    const colEnd =
      diag.endColumn && diag.endColumn > (diag.column ?? 1)
        ? diag.endColumn - 1
        : lineObj.length;
    let to = Math.min(lineObj.to, lineObj.from + colEnd);
    if (to <= from) {
      to = Math.min(lineObj.to, from + 1);
    }

    const prefix = diag.code ? `${diag.code}: ` : '';
    const detailSuffix = diag.detail && diag.detail !== diag.message ? ` — ${diag.detail}` : '';
    const isError = diag.severity === 'error';
    result.push({
      from,
      to,
      severity: isError ? 'error' : 'warning',
      source: 'rustc',
      message: `${prefix}${diag.message}${detailSuffix}${diag.help ? ` — help: ${diag.help}` : ''}`,
      ...(isError && onAskCoach
        ? {
            actions: [
              {
                name: 'Ask Coach',
                apply: () => {
                  onAskCoach();
                },
              },
            ],
          }
        : {}),
    });
  }
  return result;
}

export function buildCombinedDiagnostics(
  state: EditorState,
  rustcDiagnostics: RustcDiagnostic[],
  editedLines: ReadonlySet<number>,
  onAskCoach?: () => void,
  preFlightSuppression: PreFlightMode = 'none'
): { cmDiags: Diagnostic[]; errorLines: number[] } {
  const doc = state.doc;
  const activeRustc = rustcDiagnostics.filter(
    (d) => d.line === null || !editedLines.has(d.line)
  );
  const rustcDiags = mapRustcDiagnosticsToCM(doc, activeRustc, editedLines, onAskCoach);
  const rustcLines = new Set(
    activeRustc.filter((d) => d.line !== null).map((d) => d.line as number)
  );
  const errorLines = activeRustc
    .filter((d) => d.severity === 'error' && d.line !== null)
    .map((d) => d.line as number);

  // On bug-diagnosis exercises before the learner runs rustc, let rustc be the first teacher
  if (preFlightSuppression === 'all') {
    return {
      cmDiags: rustcDiags,
      errorLines,
    };
  }

  // Consult CodeMirror's live incremental Lezer Rust AST to verify comment/raw-string interiors
  const tree = syntaxTree(state);
  const isInsideCommentOrRawString = (pos: number): boolean => {
    let node = tree.resolveInner(pos, 1);
    while (node) {
      const name = node.name;
      if (
        name === 'LineComment' ||
        name === 'BlockComment' ||
        name === 'RawString'
      ) {
        return true;
      }
      if (!node.parent) break;
      node = node.parent;
    }
    return false;
  };

  const preFlight = runRustPreFlightLint(doc.toString());
  const preFlightDiags: Diagnostic[] = [];
  const allowQuickFixes = preFlightSuppression === 'none';

  for (const issue of preFlight) {
    // Don't clutter lines that already show a real, unedited rustc diagnostic
    if (rustcLines.has(issue.line)) continue;
    if (issue.line < 1 || issue.line > doc.lines) continue;
    const lineObj = doc.line(issue.line);
    const from = Math.min(lineObj.to, lineObj.from + Math.max(0, issue.column - 1));
    const to = Math.min(
      lineObj.to,
      Math.max(from + 1, lineObj.from + Math.max(0, issue.endColumn - 1))
    );
    // Double-check against Lezer AST so comments and raw strings never receive false pre-flight squiggles
    if (isInsideCommentOrRawString(from)) continue;
    const fix = allowQuickFixes ? issue.quickFix : undefined;
    preFlightDiags.push({
      from,
      to,
      severity: issue.severity,
      source: 'pre-flight',
      message: issue.message,
      ...(fix
        ? {
            actions: [
              {
                name: fix.label,
                apply: (view) => {
                  if (fix.line < 1 || fix.line > view.state.doc.lines) return;
                  const targetLine = view.state.doc.line(fix.line);
                  const patchFrom = Math.min(
                    targetLine.to,
                    targetLine.from + Math.max(0, fix.fromCol - 1)
                  );
                  const patchTo = Math.min(
                    targetLine.to,
                    Math.max(patchFrom, targetLine.from + Math.max(0, fix.toCol - 1))
                  );
                  view.dispatch({
                    changes: { from: patchFrom, to: patchTo, insert: fix.insert },
                  });
                  view.focus();
                },
              },
            ],
          }
        : {}),
    });
  }

  return {
    cmDiags: [...rustcDiags, ...preFlightDiags],
    errorLines,
  };
}
