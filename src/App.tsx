import { lazy, memo, Suspense, useCallback } from 'react';
import { BookOpen, Code2, Terminal } from 'lucide-react';
import { TopBar } from './components/TopBar';
import { LessonPane } from './components/LessonPane';
import { RustEditorPane } from './components/RustEditorPane';
import { CoachOutputPane } from './components/CoachOutputPane';
import { MasteryMentorDrawer } from './components/MasteryMentorDrawer';
import {
  WorkbenchProvider,
  useEditorPaneState,
  useRulesModalState,
  useShellState,
} from './context/WorkbenchContext';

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

function WorkbenchShell() {
  const {
    totalLessons,
    completedLessonsCount,
    isMentorOpen,
    isDesktop,
    mobilePane,
    setMobilePane,
    editorSplitPct,
    setEditorSplitPct,
    isDraggingSplit,
    setIsDraggingSplit,
    handleToggleMentor,
    handleOpenRulesModal,
  } = useShellState();

  const handlePrefetchRulesModal = useCallback(() => {
    void loadCurriculumRulesModal();
  }, []);

  return (
    <div className="fixed inset-0 flex flex-col overflow-hidden bg-[#111214] text-[#ECEEF2]">
      <TopBar
        totalLessons={totalLessons}
        completedCount={completedLessonsCount}
        isMentorOpen={isMentorOpen}
        onToggleMentor={handleToggleMentor}
        onOpenRulesModal={handleOpenRulesModal}
        onPrefetchRulesModal={handlePrefetchRulesModal}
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

      {/* Main IDE Workbench: 2-column default, 3-column docked when AI Mentor is open on lg+ */}
      <main
        className={`flex-1 min-h-0 min-w-0 grid grid-cols-1 overflow-hidden ${
          isMentorOpen
            ? 'md:grid-cols-[minmax(320px,38%)_minmax(0,1fr)] lg:grid-cols-[minmax(320px,30%)_minmax(0,1fr)_minmax(340px,380px)]'
            : 'md:grid-cols-[minmax(320px,38%)_minmax(0,1fr)] xl:grid-cols-[minmax(380px,34%)_minmax(0,1fr)]'
        }`}
      >
        {/* Left Pane: Guided Lesson, Courses, Mastery & Quirks */}
        <div
          className={`${
            isDesktop || mobilePane === 'lesson' ? 'block' : 'hidden'
          } h-full min-h-0 min-w-0 overflow-hidden`}
        >
          <LessonPane />
        </div>

        {/* Right Workspace Stack: Single RustEditorPane (Top) + Single CoachOutputPane (Bottom) */}
        <div
          id="right-ide-stack"
          style={{ '--editor-split-pct': `${editorSplitPct}%` } as React.CSSProperties}
          className={`${
            isDesktop || mobilePane !== 'lesson' ? 'flex' : 'hidden'
          } flex-col h-full min-h-0 min-w-0 overflow-hidden`}
        >
          <div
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
            aria-label="Resize editor and compiler output panes"
            tabIndex={0}
            onPointerDown={() => setIsDraggingSplit(true)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowUp') {
                e.preventDefault();
                setEditorSplitPct((p) => Math.max(28, p - 4));
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setEditorSplitPct((p) => Math.min(76, p + 4));
              }
            }}
            className={`hidden md:block h-1.5 shrink-0 cursor-row-resize border-y border-[#2A2D34] transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
              isDraggingSplit ? 'bg-[#E05A2B]/40' : 'bg-[#15171B] hover:bg-[#2A2E38]'
            }`}
          />

          <div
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

        <MasteryMentorDrawer />
      </main>

      <ConnectedRulesModal />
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
