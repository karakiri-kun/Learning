import { memo, useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  AlignLeft,
  Check,
  Columns2,
  Loader2,
  Maximize2,
  Play,
  RotateCcw,
} from 'lucide-react';
import {
  EditorState,
  RangeSetBuilder,
  StateEffect,
  StateField,
  type Extension,
} from '@codemirror/state';
import {
  Decoration,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
  type DecorationSet,
} from '@codemirror/view';
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
  toggleComment,
} from '@codemirror/commands';
import {
  bracketMatching,
  HighlightStyle,
  indentOnInput,
  indentUnit,
  syntaxHighlighting,
  syntaxTree,
} from '@codemirror/language';
import { rust } from '@codemirror/lang-rust';
import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { linter, setDiagnostics, type Diagnostic } from '@codemirror/lint';
import { tags } from '@lezer/highlight';
import { runRustPreFlightLint } from '../utils/rustPreFlight';
import type { ForbiddenMatch } from '../utils/specGuard';
import type { RustcDiagnostic, RustRuntimeInfo } from '../types/workbench';

type PreFlightMode = 'none' | 'quick-fixes' | 'all';

interface CursorInfo {
  line: number;
  col: number;
  totalLines: number;
}

const EditorStatusBar = memo(function EditorStatusBar({
  subscribeCursor,
  initialTotalLines,
  rustRuntime,
}: {
  subscribeCursor: (listener: (info: CursorInfo) => void) => () => void;
  initialTotalLines: number;
  rustRuntime: RustRuntimeInfo;
}) {
  const [cursorInfo, setCursorInfo] = useState<CursorInfo>({
    line: 1,
    col: 1,
    totalLines: initialTotalLines,
  });

  useEffect(() => subscribeCursor(setCursorInfo), [subscribeCursor]);

  const backendLabel =
    rustRuntime.executionBackend === 'local-rustc' ? 'local rustc' : 'Playground';

  return (
    <div className="h-7 px-4 border-t border-[#21242B] bg-[#15171B] flex items-center justify-between gap-4 text-[11px] text-[#7D8594] shrink-0 overflow-hidden">
      <span className="truncate whitespace-nowrap">
        Rust {rustRuntime.rustEdition} ({backendLabel}) · Shift+Alt+F format · Ctrl+/ comment · Ctrl+Shift+M mentor
      </span>
      <span className="font-mono tabular-nums whitespace-nowrap shrink-0">
        Ln {cursorInfo.line}, Col {cursorInfo.col} · {cursorInfo.totalLines}{' '}
        {cursorInfo.totalLines === 1 ? 'line' : 'lines'} · Ctrl+Enter
      </span>
    </div>
  );
});

interface RustEditorPaneProps {
  sessionKey: string;
  code: string;
  activeContextLabel: string;
  isRunning: boolean;
  diagnostics: RustcDiagnostic[];
  specWarnings: ForbiddenMatch[];
  jumpRequest: { line: number; seq: number } | null;
  resetEpoch?: number;
  rustRuntime?: RustRuntimeInfo;
  /** Controls pre-flight hint suppression during Fix-the-Error / fix-bug exercises so rustc is the first teacher. */
  preFlightSuppression?: PreFlightMode;
  canRestoreLastPass?: boolean;
  onChange: (value: string) => void;
  onRun: () => void;
  onFormat: () => void;
  onReset: () => void;
  onRestoreLastPass?: () => void;
  onAskCoach?: () => void;
  isEditorExpanded?: boolean;
  onToggleExpandEditor?: () => void;
}

const MAX_EDITOR_STATES = 20;

// Custom state effect & field to apply full-row crimson highlights on real rustc error lines
const setErrorLinesEffect = StateEffect.define<number[]>();

const errorLineDecoration = Decoration.line({ class: 'cm-rustc-error-line' });

const errorLinesField = StateField.define<DecorationSet>({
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
const rustWorkbenchTheme = EditorView.theme(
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
      color: '#555C6B',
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
      backgroundColor: 'rgba(224, 90, 43, 0.28) !important',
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
      backgroundColor: '#E05A2B',
      color: '#FFFFFF',
      fontSize: '11px',
      fontWeight: '600',
      cursor: 'pointer',
      border: 'none',
    },
    '.cm-diagnosticAction:hover': {
      backgroundColor: '#EB6A3D',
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

const rustHighlightStyle = HighlightStyle.define([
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

function mapRustcDiagnosticsToCM(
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

function buildCombinedDiagnostics(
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

export const RustEditorPane = memo(function RustEditorPane({
  sessionKey,
  code,
  activeContextLabel,
  isRunning,
  diagnostics = [],
  specWarnings,
  jumpRequest,
  resetEpoch = 0,
  rustRuntime = { rustEdition: '2021', executionBackend: 'rust-playground' },
  preFlightSuppression = 'none',
  canRestoreLastPass = false,
  onChange,
  onRun,
  onFormat,
  onReset,
  onRestoreLastPass,
  onAskCoach,
  isEditorExpanded = false,
  onToggleExpandEditor,
}: RustEditorPaneProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const extensionsRef = useRef<Extension[] | null>(null);
  const stateCacheRef = useRef<Map<string, EditorState>>(new Map());
  const activeKeyRef = useRef<string>(sessionKey);
  const prevResetEpochRef = useRef<number>(resetEpoch);
  const editedLinesRef = useRef<Set<number>>(new Set());

  const onChangeRef = useRef(onChange);
  const onRunRef = useRef(onRun);
  const onAskCoachRef = useRef(onAskCoach);
  const isRunningRef = useRef(isRunning);
  const diagnosticsRef = useRef(diagnostics);
  const preFlightSuppressionRef = useRef<PreFlightMode>(preFlightSuppression);

  const latestCursorRef = useRef<CursorInfo>({
    line: 1,
    col: 1,
    totalLines: code.split('\n').length,
  });
  const cursorListenerRef = useRef<((info: CursorInfo) => void) | null>(null);

  const emitCursorInfo = useCallback((info: CursorInfo) => {
    const prev = latestCursorRef.current;
    if (
      prev.line === info.line &&
      prev.col === info.col &&
      prev.totalLines === info.totalLines
    ) {
      return;
    }
    latestCursorRef.current = info;
    cursorListenerRef.current?.(info);
  }, []);

  const subscribeCursor = useCallback((listener: (info: CursorInfo) => void) => {
    cursorListenerRef.current = listener;
    listener(latestCursorRef.current);
    return () => {
      if (cursorListenerRef.current === listener) {
        cursorListenerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    onRunRef.current = onRun;
  }, [onRun]);

  useEffect(() => {
    onAskCoachRef.current = onAskCoach;
  }, [onAskCoach]);

  useEffect(() => {
    isRunningRef.current = isRunning;
  }, [isRunning]);

  useEffect(() => {
    diagnosticsRef.current = diagnostics;
  }, [diagnostics]);

  useEffect(() => {
    preFlightSuppressionRef.current = preFlightSuppression;
    const view = viewRef.current;
    if (view) {
      applyDiagnosticsToView(view);
    }
  }, [preFlightSuppression]);

  const [justFormatted, setJustFormatted] = useState<boolean>(false);
  const [justReset, setJustReset] = useState<boolean>(false);
  const [justRestoredPass, setJustRestoredPass] = useState<boolean>(false);
  const formatTimerRef = useRef<number | null>(null);
  const resetTimerRef = useRef<number | null>(null);
  const restorePassTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (formatTimerRef.current) window.clearTimeout(formatTimerRef.current);
      if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
      if (restorePassTimerRef.current) window.clearTimeout(restorePassTimerRef.current);
    };
  }, []);

  const handleFormatClick = () => {
    onFormat();
    setJustFormatted(true);
    if (formatTimerRef.current) window.clearTimeout(formatTimerRef.current);
    formatTimerRef.current = window.setTimeout(() => setJustFormatted(false), 1100);
  };

  const handleFormatRef = useRef(handleFormatClick);
  useEffect(() => {
    handleFormatRef.current = handleFormatClick;
  });

  const handleResetClick = () => {
    onReset();
    setJustReset(true);
    if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
    resetTimerRef.current = window.setTimeout(() => setJustReset(false), 1100);
  };

  const handleRestorePassClick = () => {
    if (!onRestoreLastPass) return;
    onRestoreLastPass();
    setJustRestoredPass(true);
    if (restorePassTimerRef.current) window.clearTimeout(restorePassTimerRef.current);
    restorePassTimerRef.current = window.setTimeout(() => setJustRestoredPass(false), 1100);
  };

  const applyDiagnosticsToView = (view: EditorView) => {
    const { cmDiags, errorLines } = buildCombinedDiagnostics(
      view.state,
      diagnosticsRef.current,
      editedLinesRef.current,
      onAskCoachRef.current ? () => onAskCoachRef.current?.() : undefined,
      preFlightSuppressionRef.current
    );
    const diagTx = setDiagnostics(view.state, cmDiags);
    view.dispatch({
      effects: [
        ...(Array.isArray(diagTx.effects)
          ? diagTx.effects
          : diagTx.effects
            ? [diagTx.effects]
            : []),
        setErrorLinesEffect.of(errorLines),
      ],
    });
  };

  // Mount CodeMirror 6 once
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const preFlightExtension = linter(
      (view) =>
        buildCombinedDiagnostics(
          view.state,
          diagnosticsRef.current,
          editedLinesRef.current,
          onAskCoachRef.current ? () => onAskCoachRef.current?.() : undefined,
          preFlightSuppressionRef.current
        ).cmDiags,
      { delay: 220 }
    );

    const runShortcutKeymap = keymap.of([
      {
        key: 'Mod-Enter',
        run: () => {
          if (!isRunningRef.current) {
            onRunRef.current();
          }
          return true;
        },
      },
      {
        key: 'Mod-/',
        run: toggleComment,
      },
      {
        key: 'Alt-Shift-f',
        run: () => {
          handleFormatRef.current();
          return true;
        },
      },
      {
        key: 'Mod-Shift-f',
        run: () => {
          handleFormatRef.current();
          return true;
        },
      },
    ]);

    const extensions: Extension[] = [
      lineNumbers(),
      EditorView.lineWrapping,
      highlightActiveLineGutter(),
      highlightActiveLine(),
      history(),
      indentUnit.of('    '),
      indentOnInput(),
      bracketMatching(),
      closeBrackets(),
      rust(),
      syntaxHighlighting(rustHighlightStyle),
      rustWorkbenchTheme,
      errorLinesField,
      preFlightExtension,
      EditorView.contentAttributes.of({
        'aria-label': 'Rust code editor',
        spellcheck: 'false',
        autocorrect: 'off',
        autocapitalize: 'off',
      }),
      runShortcutKeymap,
      keymap.of([
        ...closeBracketsKeymap,
        ...historyKeymap,
        indentWithTab,
        ...defaultKeymap,
      ]),
      EditorView.updateListener.of((update) => {
        if (update.docChanged) {
          const nextDoc = update.state.doc.toString();
          onChangeRef.current(nextDoc);

          // Immediately clear stale rustc diagnostics & crimson highlights on lines being edited
          if (diagnosticsRef.current.length > 0) {
            let clearedAny = false;
            update.changes.iterChangedRanges((_fromA, _toA, fromB, toB) => {
              const startLine = update.state.doc.lineAt(fromB).number;
              const endLine = update.state.doc.lineAt(toB).number;
              for (let ln = startLine; ln <= endLine; ln++) {
                if (!editedLinesRef.current.has(ln)) {
                  editedLinesRef.current.add(ln);
                  if (diagnosticsRef.current.some((d) => d.line === ln)) {
                    clearedAny = true;
                  }
                }
              }
            });

            if (clearedAny) {
              queueMicrotask(() => {
                if (viewRef.current === update.view) {
                  applyDiagnosticsToView(update.view);
                }
              });
            }
          }
        }
        if (update.docChanged || update.selectionSet) {
          const head = update.state.selection.main.head;
          const lineObj = update.state.doc.lineAt(head);
          emitCursorInfo({
            line: lineObj.number,
            col: head - lineObj.from + 1,
            totalLines: update.state.doc.lines,
          });
        }
      }),
    ];

    extensionsRef.current = extensions;

    const initialState = EditorState.create({
      doc: code,
      extensions,
    });
    activeKeyRef.current = sessionKey;

    const view = new EditorView({ state: initialState, parent: host });
    viewRef.current = view;

    return () => {
      stateCacheRef.current.clear();
      view.destroy();
      viewRef.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Swap isolated per-session EditorState on lesson/task switch, resetEpoch, or apply external code updates (Reset/Format)
  useEffect(() => {
    const view = viewRef.current;
    const extensions = extensionsRef.current;
    if (!view || !extensions) return;

    if (prevResetEpochRef.current !== resetEpoch) {
      prevResetEpochRef.current = resetEpoch;
      stateCacheRef.current.clear();
      editedLinesRef.current.clear();
      activeKeyRef.current = sessionKey;
      const freshState = EditorState.create({
        doc: code,
        extensions,
      });
      view.setState(freshState);
      emitCursorInfo({
        line: 1,
        col: 1,
        totalLines: view.state.doc.lines,
      });
      applyDiagnosticsToView(view);
      return;
    }

    if (activeKeyRef.current !== sessionKey) {
      // Save outgoing session state with LRU cap so undo trees never leak browser RAM
      const cache = stateCacheRef.current;
      if (cache.has(activeKeyRef.current)) {
        cache.delete(activeKeyRef.current);
      }
      cache.set(activeKeyRef.current, view.state);
      while (cache.size > MAX_EDITOR_STATES) {
        const oldestKey = cache.keys().next().value;
        if (oldestKey === undefined) break;
        cache.delete(oldestKey);
      }
      activeKeyRef.current = sessionKey;
      editedLinesRef.current.clear();

      const cachedState = cache.get(sessionKey);
      if (cachedState) {
        cache.delete(sessionKey);
        cache.set(sessionKey, cachedState);
        view.setState(cachedState);
        if (cachedState.doc.toString() !== code) {
          view.dispatch({
            changes: { from: 0, to: cachedState.doc.length, insert: code },
          });
        }
      } else {
        const freshState = EditorState.create({
          doc: code,
          extensions,
        });
        view.setState(freshState);
      }

      const head = view.state.selection.main.head;
      const lineObj = view.state.doc.lineAt(head);
      emitCursorInfo({
        line: lineObj.number,
        col: head - lineObj.from + 1,
        totalLines: view.state.doc.lines,
      });
      applyDiagnosticsToView(view);
      return;
    }

    const currentDoc = view.state.doc.toString();
    if (code === currentDoc) return;

    // Same session external update (e.g. Format or Reset): dispatch change so Ctrl+Z can still undo it
    view.dispatch({
      changes: { from: 0, to: currentDoc.length, insert: code },
    });
  }, [sessionKey, code, resetEpoch, emitCursorInfo]);

  // Push fresh rustc diagnostics & crimson error row highlights immediately when compilation returns
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;

    editedLinesRef.current.clear();
    applyDiagnosticsToView(view);
  }, [diagnostics]);

  // Handle clickable Jump-to-Line from Compiler Output
  useEffect(() => {
    if (!jumpRequest) return;
    const view = viewRef.current;
    if (!view) return;

    const targetLine = Math.max(1, Math.min(jumpRequest.line, view.state.doc.lines));
    const lineObj = view.state.doc.line(targetLine);
    const leadingWs = lineObj.text.match(/^[ \t]*/)?.[0].length ?? 0;
    const targetPos = lineObj.from + leadingWs;

    view.focus();
    view.dispatch({
      selection: { anchor: targetPos, head: targetPos },
      effects: EditorView.scrollIntoView(targetPos, { y: 'center' }),
    });
  }, [jumpRequest]);

  return (
    <section
      aria-label="Rust Code Editor"
      className="@container h-full w-full flex flex-col bg-[#131518] min-w-0 min-h-0 overflow-hidden"
    >
      {/* Editor Toolbar */}
      <div className="h-11 px-3 @[520px]:px-4 border-b border-[#24272E] bg-[#16181D] flex items-center justify-between gap-2 @[520px]:gap-3 shrink-0 overflow-hidden">
        <div className="flex items-center gap-2 min-w-0 overflow-hidden">
          {onToggleExpandEditor && (
            <button
              type="button"
              onClick={onToggleExpandEditor}
              aria-pressed={isEditorExpanded}
              aria-label={isEditorExpanded ? 'Show lesson pane' : 'Expand code editor'}
              title={isEditorExpanded ? 'Restore split view' : 'Expand code editor'}
              className={`hidden md:inline-flex items-center gap-1.5 h-7 px-2 text-xs font-medium rounded-[4px] border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                isEditorExpanded
                  ? 'bg-[#282221] text-white border-[#E05A2B]/65 hover:bg-[#322826]'
                  : 'bg-[#111214] text-[#9CA3AF] border-[#262B35] hover:text-white hover:border-[#3A404F]'
              }`}
            >
              {isEditorExpanded ? (
                <>
                  <Columns2 className="w-3.5 h-3.5 text-[#E05A2B] shrink-0" aria-hidden="true" />
                  <span>Show Lesson</span>
                </>
              ) : (
                <Maximize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
            </button>
          )}
          <div
            key={sessionKey}
            className="flex items-center gap-2 min-w-0 text-xs overflow-hidden px-1.5 py-0.5 rounded-[4px] border border-transparent animate-flash"
          >
            <span className="font-mono font-medium text-[#ECEEF2] whitespace-nowrap shrink-0">
              src/main.rs
            </span>
            <span aria-hidden="true" className="hidden @[470px]:inline text-[#525866] shrink-0">·</span>
            <span className="hidden @[470px]:inline text-[#9CA3AF] truncate">{activeContextLabel}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleFormatClick}
            title="Format Rust code (Shift+Alt+F)"
            aria-label="Format Rust code"
            className={`tactile-surface px-2.5 py-1.5 text-xs font-medium rounded-[4px] border flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
              justFormatted
                ? 'text-emerald-300 bg-emerald-500/15 border-emerald-500/45'
                : 'text-[#C4C9D4] hover:text-white bg-[#1E2128] hover:bg-[#272B34] border-[#2E333E]'
            }`}
          >
            {justFormatted ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
            ) : (
              <AlignLeft className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span className="hidden @[560px]:inline">{justFormatted ? 'Formatted' : 'Format'}</span>
          </button>

          {(canRestoreLastPass || justRestoredPass) && onRestoreLastPass && (
            <button
              type="button"
              onClick={handleRestorePassClick}
              title="Restore your last verified passing code for this step"
              aria-label="Restore last passing code"
              className={`tactile-surface px-2.5 py-1.5 text-xs font-medium rounded-[4px] border flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                justRestoredPass
                  ? 'text-emerald-300 bg-emerald-500/15 border-emerald-500/45'
                  : 'text-emerald-300/90 hover:text-emerald-200 bg-emerald-500/10 hover:bg-emerald-500/15 border-emerald-500/35'
              }`}
            >
              <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              <span className="hidden @[580px]:inline">
                {justRestoredPass ? 'Pass Restored' : 'Restore Pass'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={handleResetClick}
            aria-label="Reset editor code"
            title="Reset editor back to original starter template"
            className={`tactile-surface px-2.5 @[520px]:px-3 py-1.5 text-xs font-medium rounded-[4px] border flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
              justReset
                ? 'text-emerald-300 bg-emerald-500/15 border-emerald-500/45'
                : 'text-[#C4C9D4] hover:text-white bg-[#1E2128] hover:bg-[#272B34] border-[#2E333E]'
            }`}
          >
            {justReset ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
            ) : (
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span className="hidden @[520px]:inline">{justReset ? 'Restored' : 'Reset'}</span>
          </button>

          <button
            type="button"
            onClick={onRun}
            disabled={isRunning}
            className="tactile-primary px-3 @[460px]:px-4 py-1.5 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] active:bg-[#D14F22] disabled:opacity-60 disabled:cursor-not-allowed rounded-[4px] flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F38C63]"
          >
            {isRunning ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
            )}
            <span>
              {isRunning ? (
                'Compiling...'
              ) : (
                <>
                  Run<span className="hidden @[440px]:inline"> with rustc</span>
                </>
              )}
            </span>
          </button>
        </div>
      </div>

      {/* Live Spec Guard Notice (only appears if user uses a forbidden concept) */}
      {specWarnings.length > 0 && (
        <div
          role="status"
          className="px-4 py-2 bg-amber-500/10 border-b border-amber-500/30 text-xs text-amber-200 flex items-start gap-2 shrink-0"
        >
          <AlertTriangle
            className="w-4 h-4 text-amber-400 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div>
            <span className="font-semibold text-amber-300">Outside current spec scope: </span>
            <span>
              {specWarnings.map((w) => w.concept).join(', ')}. Stick to primitive types, tuples,
              arrays, and{' '}
              <code className="font-mono text-amber-100">fn main()</code> for these lessons.
            </span>
          </div>
        </div>
      )}

      {/* CodeMirror 6 Editor Host */}
      <div
        ref={hostRef}
        className="flex-1 min-h-0 min-w-0 overflow-hidden bg-[#131518]"
      />

      {/* Subtle IDE Status & Shortcut Bar (isolated memo child so cursor moves never re-render editor chrome) */}
      <EditorStatusBar
        subscribeCursor={subscribeCursor}
        initialTotalLines={code.split('\n').length}
        rustRuntime={rustRuntime}
      />
    </section>
  );
});
