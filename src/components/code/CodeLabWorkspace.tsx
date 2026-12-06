import { memo, type CSSProperties } from 'react';
import { BookOpen, Code2, Terminal } from 'lucide-react';
import { LessonPane } from '../LessonPane';
import { RustEditorPane } from '../RustEditorPane';
import { CoachOutputPane } from '../CoachOutputPane';
import { ProactiveSessionConductor } from '../guide/ProactiveSessionConductor';
import { useActiveGuideState } from '../../context/activeGuideSlice';
import {
  useEditorPaneState,
  useLessonPaneState,
  useShellState,
} from '../../context/WorkbenchContext';
import {
  DEFAULT_EDITOR_SPLIT_PCT,
  MAX_EDITOR_SPLIT_PCT,
  MIN_EDITOR_SPLIT_PCT,
} from '../../utils/workspaceLayout';

const ConnectedCodeLabConductor = memo(function ConnectedCodeLabConductor() {
  const { lesson, activeTaskId, completedTaskIds, staleTaskIds } = useLessonPaneState();
  const activeStep =
    (activeTaskId ? lesson.miniTasks.find((t) => t.id === activeTaskId) : null) ??
    lesson.miniTasks.find((t) => staleTaskIds.includes(t.id) || !completedTaskIds.includes(t.id)) ??
    lesson.miniTasks[0] ??
    null;
  return <ProactiveSessionConductor lesson={lesson} activeStep={activeStep} />;
});

const ConnectedRustEditorPane = memo(function ConnectedRustEditorPane() {
  const editor = useEditorPaneState();
  const { directive, leftPaneTab } = useActiveGuideState();
  const deemphasizeRunCta =
    leftPaneTab === 'plan' ||
    (directive.tone === 'welcome' && directive.primaryAction.kind !== 'run-code');
  return <RustEditorPane {...editor} deemphasizeRunCta={deemphasizeRunCta} />;
});

/**
 * Isolated Code-Lab workspace for Rust and IEEE 754 tracks.
 * Never mounts when the learner switches to a Math or Coming-Soon track.
 */
export const CodeLabWorkspace = memo(function CodeLabWorkspace() {
  const {
    isDesktop,
    mobilePane,
    setMobilePane,
    leftPanePct,
    setLeftPanePct,
    resetLeftPanePct,
    editorSplitPct,
    setEditorSplitPct,
    activeDragHandle,
    setActiveDragHandle,
    desktopGridLayout,
  } = useShellState();
  const { focalPane } = useActiveGuideState();

  const showLeft = isDesktop ? desktopGridLayout.showLeftPane : mobilePane === 'lesson';
  const showIde = isDesktop ? desktopGridLayout.showIdePane : mobilePane !== 'lesson';

  const mainGridStyle: CSSProperties | undefined = isDesktop
    ? ({
        gridTemplateColumns: desktopGridLayout.gridTemplateColumns,
        '--left-pane-w': `${desktopGridLayout.resolvedLeftPx}px`,
      } as CSSProperties)
    : undefined;

  return (
    <>
      <ConnectedCodeLabConductor />

      {/* Mobile / Narrow Pane Switcher (visible below md / 768px) */}
      <div
        role="tablist"
        aria-label="Workbench panes"
        className="md:hidden flex items-center bg-[#12151B] border-b border-white/[0.07] px-2 py-1.5 gap-1 shrink-0"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === 'lesson'}
          onClick={() => setMobilePane('lesson')}
          className={`flex-1 py-2 text-xs font-medium rounded-[4px] flex items-center justify-center gap-1.5 ${
            mobilePane === 'lesson' ? 'bg-[#262932] text-white' : 'text-[#9CA3AF]'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Guide &amp; Lesson</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === 'editor'}
          onClick={() => setMobilePane('editor')}
          className={`flex-1 py-2 text-xs font-medium rounded-[4px] flex items-center justify-center gap-1.5 ${
            mobilePane === 'editor' ? 'bg-[#262932] text-white' : 'text-[#9CA3AF]'
          }`}
        >
          <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Editor</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === 'output'}
          onClick={() => setMobilePane('output')}
          className={`flex-1 py-2 text-xs font-medium rounded-[4px] flex items-center justify-center gap-1.5 ${
            mobilePane === 'output' ? 'bg-[#262932] text-white' : 'text-[#9CA3AF]'
          }`}
        >
          <Terminal className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Output &amp; Coach</span>
        </button>
      </div>

      {/* Main 2-Column Guided IDE Workbench */}
      <main
        id="workbench-main-grid"
        style={mainGridStyle}
        className="flex-1 min-h-0 min-w-0 grid grid-cols-1 overflow-hidden"
      >
        {showLeft && (
          <div
            data-guide-target="lesson-pane"
            data-guide-focal={focalPane === 'lesson' ? 'true' : undefined}
            className="h-full min-h-0 min-w-0 overflow-hidden"
          >
            <LessonPane />
          </div>
        )}

        {desktopGridLayout.showLeftSplitter && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize lesson and editor panes (double-click to reset)"
            aria-valuenow={Math.round(leftPanePct)}
            aria-valuemin={24}
            aria-valuemax={72}
            tabIndex={0}
            title="Drag to resize · Double-click to reset"
            onPointerDown={() => setActiveDragHandle('left')}
            onDoubleClick={resetLeftPanePct}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') {
                e.preventDefault();
                setLeftPanePct((p) => p - 3);
              } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                setLeftPanePct((p) => p + 3);
              } else if (e.key === 'Home') {
                e.preventDefault();
                resetLeftPanePct();
              }
            }}
            className="group relative h-full w-1.5 cursor-col-resize bg-[#131518] flex items-center justify-center select-none focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
          >
            <span
              aria-hidden="true"
              className={`w-[1px] h-full transition-colors ${
                activeDragHandle === 'left'
                  ? 'bg-[#E05A2B]'
                  : 'bg-[#2A2D34] group-hover:bg-[#E05A2B]/80'
              }`}
            />
            <span
              aria-hidden="true"
              className={`absolute w-1 h-9 rounded-full transition-opacity ${
                activeDragHandle === 'left'
                  ? 'bg-[#E05A2B] opacity-100'
                  : 'bg-[#6E7685] opacity-0 group-hover:opacity-90'
              }`}
            />
          </div>
        )}

        {showIde && (
          <div
            id="right-ide-stack"
            style={{ '--editor-split-pct': `${editorSplitPct}%` } as CSSProperties}
            className="flex flex-col h-full min-h-0 min-w-0 overflow-hidden"
          >
            <div
              data-guide-target="editor-pane"
              data-guide-focal={focalPane === 'editor' ? 'true' : undefined}
              className={
                isDesktop
                  ? 'min-h-0 min-w-0 overflow-hidden'
                  : mobilePane === 'editor'
                    ? 'flex-1 min-h-0 min-w-0 overflow-hidden'
                    : 'hidden'
              }
              style={
                isDesktop
                  ? { flexBasis: 'var(--editor-split-pct, 55%)', flexGrow: 0, flexShrink: 0 }
                  : undefined
              }
            >
              <ConnectedRustEditorPane />
            </div>

            <div
              role="separator"
              aria-orientation="horizontal"
              aria-label="Resize editor and compiler output panes (double-click to reset)"
              aria-valuenow={Math.round(editorSplitPct)}
              aria-valuemin={MIN_EDITOR_SPLIT_PCT}
              aria-valuemax={MAX_EDITOR_SPLIT_PCT}
              tabIndex={0}
              title="Drag to resize · Double-click to reset"
              onPointerDown={() => setActiveDragHandle('editor')}
              onDoubleClick={() => setEditorSplitPct(DEFAULT_EDITOR_SPLIT_PCT)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  setEditorSplitPct((p) => Math.max(MIN_EDITOR_SPLIT_PCT, p - 4));
                } else if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  setEditorSplitPct((p) => Math.min(MAX_EDITOR_SPLIT_PCT, p + 4));
                } else if (e.key === 'Home') {
                  e.preventDefault();
                  setEditorSplitPct(DEFAULT_EDITOR_SPLIT_PCT);
                }
              }}
              className="group relative hidden md:flex h-1.5 shrink-0 cursor-row-resize bg-[#131518] items-center justify-center select-none focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
            >
              <span
                aria-hidden="true"
                className={`h-[1px] w-full transition-colors ${
                  activeDragHandle === 'editor'
                    ? 'bg-[#E05A2B]'
                    : 'bg-[#2A2D34] group-hover:bg-[#E05A2B]/80'
                }`}
              />
              <span
                aria-hidden="true"
                className={`absolute h-1 w-9 rounded-full transition-opacity ${
                  activeDragHandle === 'editor'
                    ? 'bg-[#E05A2B] opacity-100'
                    : 'bg-[#6E7685] opacity-0 group-hover:opacity-90'
                }`}
              />
            </div>

            <div
              data-guide-target="output-pane"
              data-guide-focal={focalPane === 'output' ? 'true' : undefined}
              className={
                isDesktop
                  ? 'flex-1 min-h-0 min-w-0 overflow-hidden'
                  : mobilePane === 'output'
                    ? 'flex-1 min-h-0 min-w-0 overflow-hidden'
                    : 'hidden'
              }
            >
              <CoachOutputPane />
            </div>
          </div>
        )}
      </main>
    </>
  );
});
