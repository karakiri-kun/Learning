import { memo, useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { BookOpen, ChevronDown, ChevronUp, Code2, Terminal } from 'lucide-react';
import { LessonPane } from '../LessonPane';
import { RustEditorPane } from '../RustEditorPane';
import { CoachOutputPane } from '../CoachOutputPane';
import { PaneErrorBoundary } from '../PaneErrorBoundary';
import { ProactiveSessionConductor } from '../guide/ProactiveSessionConductor';
import { useActiveGuideState, useGuideFocalPane } from '../../context/activeGuideSlice';
import {
  useCoachOutputState,
  useEditorPaneState,
  useLessonPaneState,
  useShellState,
} from '../../context/WorkbenchContext';
import {
  DEFAULT_EDITOR_SPLIT_PCT,
  MAX_EDITOR_SPLIT_PCT,
  MIN_EDITOR_SPLIT_PCT,
} from '../../utils/workspaceLayout';
import {
  MobileWorkspaceTablist,
  type MobileWorkspaceTabItem,
} from '../navigation/MobileWorkspaceTablist';
import { TopicModeHeader } from '../navigation/TopicModeHeader';
import {
  buildTopicMemoryKey,
  isTopicLessonUpdated,
  loadTopicSessionMemory,
  markTopicLessonSeenRevision,
  resolveDefaultTopicEntryMode,
  saveTopicSessionMemory,
  type ActiveTopicMode,
} from '../../utils/topicFocusMode';
import { COURSE_RELEASE_MANIFEST } from '../../utils/governance/releaseManifest';
import {
  clearLastActiveSession,
  saveLastActiveSession,
} from '../../utils/sessionContinuity';
import { buildWorkbenchUrl } from '../../utils/urlRouter';

const MOBILE_CODE_TABS: readonly MobileWorkspaceTabItem<'lesson' | 'editor' | 'output'>[] = [
  { id: 'lesson', label: 'Guide & Lesson', Icon: BookOpen },
  { id: 'editor', label: 'Editor', Icon: Code2 },
  { id: 'output', label: 'Output & Coach', Icon: Terminal },
];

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
  const { taskVerification } = useCoachOutputState();
  const { directive, leftPaneTab } = useActiveGuideState();
  const deemphasizeRunCta =
    leftPaneTab === 'plan' ||
    taskVerification?.status === 'pass' ||
    (directive.tone === 'welcome' && directive.primaryAction.kind !== 'run-code');
  return <RustEditorPane {...editor} deemphasizeRunCta={deemphasizeRunCta} />;
});

interface CodeLabWorkspaceProps {
  onBackToLessons?: () => void;
  initialTopicMode?: ActiveTopicMode;
}

/**
 * Isolated Code-Lab workspace for Rust and IEEE 754 tracks.
 * Never mounts when the learner switches to a Math or Coming-Soon track.
 */
export const CodeLabWorkspace = memo(function CodeLabWorkspace({
  onBackToLessons,
  initialTopicMode,
}: CodeLabWorkspaceProps = {}) {
  const { lesson, completedTaskIds, activeTaskId, paneTab, onPaneTabChange } = useLessonPaneState();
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
  const focalPane = useGuideFocalPane();
  const { runSeq, isRunningRust } = useCoachOutputState();
  const [isOutputCollapsed, setIsOutputCollapsed] = useState(false);

  const completedInLesson = lesson.miniTasks.filter((t) =>
    completedTaskIds.includes(t.id)
  ).length;
  const topicKey = buildTopicMemoryKey('rust', lesson.id);
  const leftPaneTab = paneTab === 'plan' ? 'lesson' : paneTab;

  const [topicMemory, setTopicMemory] = useState(() => loadTopicSessionMemory());
  const [topicMode, setTopicMode] = useState<ActiveTopicMode>(
    () =>
      initialTopicMode ??
      resolveDefaultTopicEntryMode({
        topicKey,
        completedCount: completedInLesson,
        memory: topicMemory,
      })
  );
  const rustContentRevision = COURSE_RELEASE_MANIFEST.rust.contentRevision;
  const [returnToProblemLabel, setReturnToProblemLabel] = useState<string | null>(null);

  const prevLessonIdRef = useRef(lesson.id);
  const prevActiveTaskIdRef = useRef(activeTaskId);
  const prevLeftPaneTabRef = useRef(leftPaneTab);

  useEffect(() => {
    if (prevLessonIdRef.current !== lesson.id) {
      prevLessonIdRef.current = lesson.id;
      prevActiveTaskIdRef.current = activeTaskId;
      prevLeftPaneTabRef.current = leftPaneTab;
      setReturnToProblemLabel(null);
      setTopicMode(
        leftPaneTab === 'lesson'
          ? initialTopicMode === 'lesson'
            ? 'lesson'
            : resolveDefaultTopicEntryMode({
                topicKey,
                completedCount: completedInLesson,
                memory: topicMemory,
              })
          : 'problem'
      );
      return;
    }

    if (prevLeftPaneTabRef.current !== leftPaneTab) {
      prevLeftPaneTabRef.current = leftPaneTab;
      if (leftPaneTab !== 'lesson') {
        setTopicMode('problem');
      }
    }

    if (prevActiveTaskIdRef.current !== activeTaskId) {
      prevActiveTaskIdRef.current = activeTaskId;
      if (activeTaskId !== null && leftPaneTab === 'lesson' && topicMode === 'lesson') {
        setTopicMode('problem');
      }
    }
  }, [activeTaskId, completedInLesson, initialTopicMode, leftPaneTab, lesson.id, topicKey, topicMemory, topicMode]);

  useEffect(() => {
    if (runSeq > 0 || isRunningRust) {
      setIsOutputCollapsed(false);
    }
  }, [isRunningRust, runSeq]);

  const effectiveTopicMode: ActiveTopicMode = leftPaneTab === 'lesson' ? topicMode : 'problem';
  const isRustLessonOnly = effectiveTopicMode === 'lesson';
  const lessonUpdated = isTopicLessonUpdated({
    topicKey,
    completedCount: completedInLesson,
    currentRevision: rustContentRevision,
    memory: topicMemory,
  });

  const handleLessonMounted = useCallback(() => {
    setTopicMemory((prev) => {
      const next = markTopicLessonSeenRevision(prev, topicKey, rustContentRevision);
      if (next !== prev) saveTopicSessionMemory(next);
      return next;
    });
  }, [rustContentRevision, topicKey]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const url = buildWorkbenchUrl({
      courseId: 'rust',
      lessonId: lesson.id,
      tab: leftPaneTab,
    });
    saveLastActiveSession({
      url,
      courseId: 'rust',
      label: `Rust Topic ${lesson.id} · ${effectiveTopicMode === 'lesson' ? 'Lesson' : 'Practice'}`,
    });
  }, [effectiveTopicMode, leftPaneTab, lesson.id]);

  const handleBackToLessons = useCallback(() => {
    clearLastActiveSession();
    onBackToLessons?.();
  }, [onBackToLessons]);

  const handleSelectMode = useCallback(
    (nextMode: ActiveTopicMode) => {
      if (nextMode === 'problem') {
        const nextMemory = markTopicLessonSeenRevision(topicMemory, topicKey, rustContentRevision);
        if (nextMemory !== topicMemory) {
          setTopicMemory(nextMemory);
          saveTopicSessionMemory(nextMemory);
        }
        setReturnToProblemLabel(null);
        setTopicMode('problem');
        return;
      }

      if (effectiveTopicMode === 'problem') {
        const activeStepIdx = activeTaskId
          ? lesson.miniTasks.findIndex((t) => t.id === activeTaskId)
          : -1;
        setReturnToProblemLabel(activeStepIdx >= 0 ? `Step ${activeStepIdx + 1}` : 'Practice');
      }
      if (leftPaneTab !== 'lesson') {
        onPaneTabChange('lesson');
      }
      setTopicMode('lesson');
    },
    [
      activeTaskId,
      effectiveTopicMode,
      leftPaneTab,
      lesson.miniTasks,
      onPaneTabChange,
      rustContentRevision,
      topicKey,
      topicMemory,
    ]
  );

  const showLeft = isRustLessonOnly
    ? true
    : isDesktop
      ? desktopGridLayout.showLeftPane
      : mobilePane === 'lesson';
  const mountIde =
    isRustLessonOnly || (isDesktop ? desktopGridLayout.showIdePane : mobilePane !== 'lesson');

  const mainGridStyle: CSSProperties | undefined = isDesktop
    ? isRustLessonOnly
      ? ({ gridTemplateColumns: 'minmax(0, 1fr)' } as CSSProperties)
      : ({
          gridTemplateColumns: desktopGridLayout.gridTemplateColumns,
          '--left-pane-w': `${desktopGridLayout.resolvedLeftPx}px`,
        } as CSSProperties)
    : undefined;

  return (
    <>
      <TopicModeHeader
        mode={effectiveTopicMode}
        onSelectMode={handleSelectMode}
        backLabel="Topics"
        backTestId="rust-back-to-lessons-btn"
        onBack={handleBackToLessons}
        topicLabel={`Topic ${lesson.id}`}
        itemSubtitle={lesson.shortLabel}
        practiceProgressLabel={`${completedInLesson}/${lesson.miniTasks.length}`}
        lessonUpdated={lessonUpdated}
        returnToProblemLabel={returnToProblemLabel}
        onReturnToProblem={() => handleSelectMode('problem')}
      />

      {!isRustLessonOnly && <ConnectedCodeLabConductor />}

      {!isRustLessonOnly && (
        <MobileWorkspaceTablist
          ariaLabel="Workbench panes"
          tabs={MOBILE_CODE_TABS}
          activeTab={mobilePane}
          onSelectTab={setMobilePane}
        />
      )}

      {/* Main 2-Column Guided IDE Workbench */}
      <main
        id="workbench-main-grid"
        data-ui-tier="3"
        style={mainGridStyle}
        className="flex-1 min-h-0 min-w-0 grid grid-cols-1 overflow-hidden"
      >
        {showLeft && (
          <div
            data-guide-target="lesson-pane"
            data-guide-focal={!isRustLessonOnly && focalPane === 'lesson' ? 'true' : undefined}
            className="h-full min-h-0 min-w-0 overflow-hidden"
          >
            <PaneErrorBoundary paneName="Lesson Guide">
              <LessonPane
                topicMode={effectiveTopicMode}
                onLessonMounted={handleLessonMounted}
                onStartPractice={() => handleSelectMode('problem')}
              />
            </PaneErrorBoundary>
          </div>
        )}

        {!isRustLessonOnly && desktopGridLayout.showLeftSplitter && (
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
            className="group relative h-full w-1.5 cursor-col-resize bg-[var(--surface-editor)] flex items-center justify-center select-none focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
          >
            <span
              aria-hidden="true"
              style={
                activeDragHandle === 'left'
                  ? { backgroundColor: 'var(--course-accent)' }
                  : undefined
              }
              className="w-[1px] h-full transition-colors bg-strong group-hover:bg-[var(--course-accent)]"
            />
            <span
              aria-hidden="true"
              style={
                activeDragHandle === 'left'
                  ? { backgroundColor: 'var(--course-accent)' }
                  : undefined
              }
              className={`absolute w-1 h-9 rounded-full transition-opacity ${
                activeDragHandle === 'left'
                  ? 'opacity-100'
                  : 'bg-ink-muted opacity-0 group-hover:opacity-90'
              }`}
            />
          </div>
        )}

        {mountIde && (
          <div
            id="right-ide-stack"
            aria-hidden={isRustLessonOnly || undefined}
            style={{ '--editor-split-pct': `${editorSplitPct}%` } as CSSProperties}
            className={
              isRustLessonOnly
                ? 'hidden'
                : 'flex flex-col h-full min-h-0 min-w-0 overflow-hidden'
            }
          >
            <div
              data-guide-target="editor-pane"
              data-guide-focal={focalPane === 'editor' ? 'true' : undefined}
              data-primary-instrument="true"
              className={
                isDesktop
                  ? 'min-h-0 min-w-0 overflow-hidden'
                  : mobilePane === 'editor'
                    ? 'flex-1 min-h-0 min-w-0 overflow-hidden'
                    : 'hidden'
              }
              style={
                isDesktop
                  ? isOutputCollapsed
                    ? { flex: '1 1 0%' }
                    : { flexBasis: 'var(--editor-split-pct, 55%)', flexGrow: 0, flexShrink: 0 }
                  : undefined
              }
            >
              <PaneErrorBoundary paneName="Code Editor">
                <ConnectedRustEditorPane />
              </PaneErrorBoundary>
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
              className="group relative hidden md:flex h-1.5 shrink-0 cursor-row-resize bg-[var(--surface-editor)] items-center justify-center select-none focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
            >
              <span
                aria-hidden="true"
                style={
                  activeDragHandle === 'editor'
                    ? { backgroundColor: 'var(--course-accent)' }
                    : undefined
                }
                className="h-[1px] w-full transition-colors bg-strong group-hover:bg-[var(--course-accent)]"
              />
              <span
                aria-hidden="true"
                style={
                  activeDragHandle === 'editor'
                    ? { backgroundColor: 'var(--course-accent)' }
                    : undefined
                }
                className={`absolute h-1 w-9 rounded-full transition-opacity ${
                  activeDragHandle === 'editor'
                    ? 'opacity-100'
                    : 'bg-ink-muted opacity-0 group-hover:opacity-90'
                }`}
              />
            </div>

            {isDesktop && isOutputCollapsed ? (
              <button
                type="button"
                data-testid="expand-compiler-output-btn"
                onClick={() => setIsOutputCollapsed(false)}
                className="h-9 px-4 border-t border-subtle bg-surface-panel hover:bg-surface-elevated flex items-center justify-between gap-2 text-xs text-ink-secondary hover:text-ink-primary shrink-0 transition-colors"
              >
                <span className="inline-flex items-center gap-2 font-medium">
                  <Terminal className="w-3.5 h-3.5" style={{ color: 'var(--course-accent)' }} aria-hidden="true" />
                  <span>Compiler Output &amp; AI Guide</span>
                </span>
                <ChevronUp className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
              </button>
            ) : (
              <div
                data-guide-target="output-pane"
                data-guide-focal={focalPane === 'output' ? 'true' : undefined}
                className={
                  isDesktop
                    ? 'flex-1 min-h-0 min-w-0 overflow-hidden relative'
                    : mobilePane === 'output'
                      ? 'flex-1 min-h-0 min-w-0 overflow-hidden'
                      : 'hidden'
                }
              >
                {isDesktop && (
                  <button
                    type="button"
                    data-testid="collapse-compiler-output-btn"
                    onClick={() => setIsOutputCollapsed(true)}
                    title="Collapse compiler output"
                    aria-label="Collapse compiler output"
                    className="absolute right-2 top-1.5 z-10 p-1 rounded text-ink-muted hover:text-ink-primary hover:bg-surface-interactive transition-colors"
                  >
                    <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
                <PaneErrorBoundary paneName="Compiler Output">
                  <CoachOutputPane />
                </PaneErrorBoundary>
              </div>
            )}
          </div>
        )}
      </main>
    </>
  );
});
