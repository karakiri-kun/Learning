import { lazy, memo, Suspense, useCallback, useState, type CSSProperties } from 'react';
import { BookOpen, Code2, Terminal } from 'lucide-react';
import { TopBar } from './components/TopBar';
import { LessonPane } from './components/LessonPane';
import { RustEditorPane } from './components/RustEditorPane';
import { CoachOutputPane } from './components/CoachOutputPane';
import { MasteryMentorDrawer } from './components/MasteryMentorDrawer';
import { ActiveGuideBar } from './components/guide/ActiveGuideBar';
import { WorkbenchWalkthroughModal } from './components/guide/WorkbenchWalkthroughModal';
import { NotificationToastStack } from './components/planner/NotificationToastStack';
import { StrictLockInModal } from './components/planner/StrictLockInModal';
import { useActiveGuideState } from './context/activeGuideSlice';
import {
  WorkbenchProvider,
  useEditorPaneState,
  usePlannerOverlayState,
  useRulesModalState,
  useShellState,
} from './context/WorkbenchContext';
import {
  DEFAULT_EDITOR_SPLIT_PCT,
  MAX_EDITOR_SPLIT_PCT,
  MAX_MENTOR_WIDTH_PX,
  MIN_EDITOR_SPLIT_PCT,
  MIN_MENTOR_WIDTH_PX,
} from './utils/workspaceLayout';

const loadCurriculumRulesModal = () =>
  import('./components/CurriculumRulesModal').then((m) => ({
    default: m.CurriculumRulesModal,
  }));

const CurriculumRulesModal = lazy(loadCurriculumRulesModal);

const ConnectedRustEditorPane = memo(function ConnectedRustEditorPane() {
  const editor = useEditorPaneState();
  return <RustEditorPane {...editor} />;
});

const ConnectedRulesModal = memo(function ConnectedRulesModal() {
  const modal = useRulesModalState();
  if (!modal.isOpen) return null;
  return (
    <Suspense fallback={null}>
      <CurriculumRulesModal {...modal} />
    </Suspense>
  );
});

const ConnectedPlannerOverlays = memo(function ConnectedPlannerOverlays() {
  const {
    toasts,
    onDismissToast,
    onTriggerNotificationAction,
    lockInModalMode,
    lockInViolation,
    activeBlockTitle,
    onStayFocused,
    onConfirmBreakLockIn,
  } = usePlannerOverlayState();

  return (
    <>
      <NotificationToastStack
        toasts={toasts}
        onDismiss={onDismissToast}
        onTriggerAction={onTriggerNotificationAction}
      />
      <StrictLockInModal
        mode={lockInModalMode}
        violation={lockInViolation}
        activeBlockTitle={activeBlockTitle}
        onStayFocused={onStayFocused}
        onConfirmBreakLockIn={onConfirmBreakLockIn}
      />
    </>
  );
});

function WorkbenchShell() {
  const {
    totalLessons,
    completedLessonsCount,
    pendingUpgradeCount,
    onOpenUpgradeChecklist,
    isMentorOpen,
    isDesktop,
    mobilePane,
    setMobilePane,
    leftPanePct,
    setLeftPanePct,
    resetLeftPanePct,
    mentorWidthPx,
    setMentorWidthPx,
    resetMentorWidthPx,
    editorSplitPct,
    setEditorSplitPct,
    activeDragHandle,
    setActiveDragHandle,
    desktopGridLayout,
    handleToggleMentor,
    handleOpenRulesModal,
  } = useShellState();
  const { focalPane, leftPaneTab } = useActiveGuideState();

  const [isGuideVisible, setIsGuideVisible] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('rbw.activeGuideVisible.v1');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [isWalkthroughOpen, setIsWalkthroughOpen] = useState(false);

  const handleSetGuideVisible = useCallback((next: boolean) => {
    setIsGuideVisible(next);
    try {
      localStorage.setItem('rbw.activeGuideVisible.v1', String(next));
      window.dispatchEvent(new Event('rbw:guide-visibility'));
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleToggleGuide = useCallback(() => {
    setIsGuideVisible((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('rbw.activeGuideVisible.v1', String(next));
        window.dispatchEvent(new Event('rbw:guide-visibility'));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const handleOpenWalkthrough = useCallback(() => setIsWalkthroughOpen(true), []);
  const handleCloseWalkthrough = useCallback(() => setIsWalkthroughOpen(false), []);
  const handleEnsureGuideVisible = useCallback(
    () => handleSetGuideVisible(true),
    [handleSetGuideVisible]
  );

  const handlePrefetchRulesModal = useCallback(() => {
    void loadCurriculumRulesModal();
  }, []);

  const showLeft = isDesktop ? desktopGridLayout.showLeftPane : mobilePane === 'lesson';
  const showIde = isDesktop ? desktopGridLayout.showIdePane : mobilePane !== 'lesson';

  const mainGridStyle: CSSProperties | undefined = isDesktop
    ? ({
        gridTemplateColumns: desktopGridLayout.gridTemplateColumns,
        '--left-pane-w': `${desktopGridLayout.resolvedLeftPx}px`,
        '--mentor-pane-w': `${desktopGridLayout.resolvedMentorPx}px`,
      } as CSSProperties)
    : undefined;

  return (
    <div className="fixed inset-0 flex flex-col overflow-hidden bg-[#111214] text-[#ECEEF2]">
      <TopBar
        totalLessons={totalLessons}
        completedCount={completedLessonsCount}
        pendingUpgradeCount={pendingUpgradeCount}
        onOpenUpgradeChecklist={onOpenUpgradeChecklist}
        isMentorOpen={isMentorOpen}
        onToggleMentor={handleToggleMentor}
        onOpenRulesModal={handleOpenRulesModal}
        onPrefetchRulesModal={handlePrefetchRulesModal}
      />

      <ActiveGuideBar
        isVisible={
          isGuideVisible &&
          !(isMentorOpen && isDesktop) &&
          !(isDesktop && leftPaneTab === 'lesson' && desktopGridLayout.showLeftPane)
        }
        isMentorOpen={isMentorOpen}
        onToggleMentor={handleToggleMentor}
        onHide={() => handleSetGuideVisible(false)}
        onOpenWalkthrough={handleOpenWalkthrough}
      />

      <WorkbenchWalkthroughModal
        isOpen={isWalkthroughOpen}
        onClose={handleCloseWalkthrough}
        onEnsureGuideBarVisible={handleEnsureGuideVisible}
      />

      {/* Mobile / Narrow Pane Switcher (visible below md / 768px) */}
      <div
        role="tablist"
        aria-label="Workbench panes"
        className="md:hidden flex items-center bg-[#15171B] border-b border-[#2A2D34] px-2 py-1.5 gap-1 shrink-0"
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
          <span>Lesson</span>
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

      {/* Main Adjustable IDE Workbench */}
      <main
        id="workbench-main-grid"
        style={mainGridStyle}
        className="flex-1 min-h-0 min-w-0 grid grid-cols-1 overflow-hidden"
      >
        {/* Left Pane: Guided Lesson, Courses, Mastery & Quirks */}
        {showLeft && (
          <div
            data-guide-target="lesson-pane"
            data-guide-focal={focalPane === 'lesson' ? 'true' : undefined}
            className="h-full min-h-0 min-w-0 overflow-hidden"
          >
            <LessonPane />
          </div>
        )}

        {/* Vertical Resizer: Left Pane ↔ IDE Workspace */}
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

        {/* Right Workspace Stack: RustEditorPane (Top) + CoachOutputPane (Bottom) */}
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

        {/* Vertical Resizer: Workspace ↔ Docked AI Mentor Drawer (lg+) */}
        {desktopGridLayout.showMentorSplitter && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize AI Mentor drawer (double-click to reset)"
            aria-valuenow={Math.round(mentorWidthPx)}
            aria-valuemin={MIN_MENTOR_WIDTH_PX}
            aria-valuemax={MAX_MENTOR_WIDTH_PX}
            tabIndex={0}
            title="Drag to resize · Double-click to reset"
            onPointerDown={() => setActiveDragHandle('mentor')}
            onDoubleClick={resetMentorWidthPx}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') {
                e.preventDefault();
                setMentorWidthPx((w) => w + 20);
              } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                setMentorWidthPx((w) => w - 20);
              } else if (e.key === 'Home') {
                e.preventDefault();
                resetMentorWidthPx();
              }
            }}
            className="group relative h-full w-1.5 cursor-col-resize bg-[#131518] flex items-center justify-center select-none focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
          >
            <span
              aria-hidden="true"
              className={`w-[1px] h-full transition-colors ${
                activeDragHandle === 'mentor'
                  ? 'bg-[#E05A2B]'
                  : 'bg-[#2A2D34] group-hover:bg-[#E05A2B]/80'
              }`}
            />
            <span
              aria-hidden="true"
              className={`absolute w-1 h-9 rounded-full transition-opacity ${
                activeDragHandle === 'mentor'
                  ? 'bg-[#E05A2B] opacity-100'
                  : 'bg-[#6E7685] opacity-0 group-hover:opacity-90'
              }`}
            />
          </div>
        )}

        <MasteryMentorDrawer
          isGuideStripVisible={isGuideVisible}
          onToggleGuideStrip={handleToggleGuide}
          onOpenWalkthrough={handleOpenWalkthrough}
        />
      </main>

      <ConnectedRulesModal />
      <ConnectedPlannerOverlays />
    </div>
  );
}

export function App() {
  return (
    <WorkbenchProvider>
      <WorkbenchShell />
    </WorkbenchProvider>
  );
}

export default App;
