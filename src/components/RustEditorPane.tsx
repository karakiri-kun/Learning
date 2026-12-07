import { memo, useCallback, useEffect, useRef, useState } from 'react';
import {
  EditorState,
  type Extension,
} from '@codemirror/state';
import {
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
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
  indentOnInput,
  indentUnit,
  syntaxHighlighting,
} from '@codemirror/language';
import { rust } from '@codemirror/lang-rust';
import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { linter, setDiagnostics } from '@codemirror/lint';
import type { ForbiddenMatch } from '../utils/specGuard';
import type { RustcDiagnostic, RustRuntimeInfo } from '../types/workbench';
import {
  buildCombinedDiagnostics,
  errorLinesField,
  rustHighlightStyle,
  rustWorkbenchTheme,
  setErrorLinesEffect,
  type CursorInfo,
  type PreFlightMode,
} from './editor/rustCodeMirrorSetup';
import {
  EditorStatusBar,
  EditorToolbar,
  SpecGuardWarningBanner,
} from './editor/RustEditorChrome';
import { InlineGuideCue } from './guide/InlineGuideCue';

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
  deemphasizeRunCta?: boolean;
}

const MAX_EDITOR_STATES = 20;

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
  deemphasizeRunCta = false,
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

  onChangeRef.current = onChange;
  onRunRef.current = onRun;
  onAskCoachRef.current = onAskCoach;
  isRunningRef.current = isRunning;
  diagnosticsRef.current = diagnostics;

  useEffect(() => {
    preFlightSuppressionRef.current = preFlightSuppression;
    const view = viewRef.current;
    if (view) applyDiagnosticsToView(view);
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

    view.dispatch({
      changes: { from: 0, to: currentDoc.length, insert: code },
    });
  }, [sessionKey, code, resetEpoch, emitCursorInfo]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;

    editedLinesRef.current.clear();
    applyDiagnosticsToView(view);
  }, [diagnostics]);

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
      className="@container h-full w-full flex flex-col bg-[var(--surface-editor)] min-w-0 min-h-0 overflow-hidden"
    >
      <EditorToolbar
        sessionKey={sessionKey}
        activeContextLabel={activeContextLabel}
        isRunning={isRunning}
        isEditorExpanded={isEditorExpanded}
        onToggleExpandEditor={onToggleExpandEditor}
        justFormatted={justFormatted}
        onFormatClick={handleFormatClick}
        canRestoreLastPass={canRestoreLastPass}
        justRestoredPass={justRestoredPass}
        onRestorePassClick={onRestoreLastPass ? handleRestorePassClick : undefined}
        justReset={justReset}
        onResetClick={handleResetClick}
        onRun={onRun}
        deemphasizeRunCta={deemphasizeRunCta}
      />

      <InlineGuideCue surface="editor" />

      <SpecGuardWarningBanner specWarnings={specWarnings} />

      <div
        ref={hostRef}
        className="flex-1 min-h-0 min-w-0 overflow-hidden bg-[var(--surface-editor)]"
      />

      <EditorStatusBar
        subscribeCursor={subscribeCursor}
        initialTotalLines={code.split('\n').length}
        rustRuntime={rustRuntime}
      />
    </section>
  );
});
