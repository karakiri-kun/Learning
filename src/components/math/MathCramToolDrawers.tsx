import { lazy, memo, Suspense, useEffect } from 'react';
import { Calculator, MessageSquare, X } from 'lucide-react';
import type { MathCourseId } from '../../data/courses/mathCourses';
import type { MathCourseSpec } from '../../types/course';
import {
  CourseGuideInlineChat,
  type CourseGuideQuickPrompt,
} from '../guide/CourseGuideInlineChat';

const LazyMathScratchEngine = lazy(() =>
  import('./scratch/MathScratchEngine').then((mod) => ({ default: mod.MathScratchEngine }))
);

export type CramToolDrawer = 'none' | 'calculator' | 'guide';

interface MathCramToolDrawersProps {
  courseId: MathCourseId;
  courseSpec: MathCourseSpec;
  activeModuleId?: string;
  activeItemId?: string;
  activeDrawer: CramToolDrawer;
  noHintsMode?: boolean;
  aiCoachEnabled?: boolean;
  isFocusSession?: boolean;
  contextStatusText?: string;
  onChangeDrawer: (drawer: CramToolDrawer) => void;
  onUseScratchpadResult: (text: string) => void;
  courseContextPrefix: string;
  quickPrompts: readonly CourseGuideQuickPrompt[];
  chatPlaceholder: string;
  guidePrefillRequest?: { text: string; seq: number; autoSend?: boolean } | null;
}

export const MathCramToolDrawers = memo(function MathCramToolDrawers({
  courseId,
  courseSpec,
  activeItemId,
  activeDrawer,
  noHintsMode = false,
  aiCoachEnabled = true,
  isFocusSession = false,
  contextStatusText,
  onChangeDrawer,
  onUseScratchpadResult,
  courseContextPrefix,
  quickPrompts,
  chatPlaceholder,
  guidePrefillRequest = null,
}: MathCramToolDrawersProps) {
  useEffect(() => {
    if (
      (noHintsMode && activeDrawer === 'guide') ||
      (!aiCoachEnabled && activeDrawer === 'guide')
    ) {
      onChangeDrawer('none');
    }
  }, [activeDrawer, aiCoachEnabled, noHintsMode, onChangeDrawer]);
  useEffect(() => {
    if (activeDrawer === 'none') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onChangeDrawer('none');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeDrawer, onChangeDrawer]);

  const toggle = (target: Exclude<CramToolDrawer, 'none'>) =>
    onChangeDrawer(activeDrawer === target ? 'none' : target);

  return (
    <>
      {/* Persistent Math Scratch Engine: Right-Side Docked Split on Desktop, Bottom Sheet on Mobile */}
      {activeDrawer === 'calculator' && (
        <div
          data-testid="cram-drawer-calculator"
          className="h-[320px] max-h-[48vh] border-t border-[var(--border-strong)] bg-[var(--surface-panel)] shrink-0 overflow-hidden lg:absolute lg:top-0 lg:right-0 lg:bottom-10 lg:w-[420px] lg:h-auto lg:max-h-none lg:border-t-0 lg:border-l lg:z-30 lg:shadow-2xl"
        >
          <Suspense
            fallback={
              <div className="h-full flex items-center justify-center text-xs text-[var(--text-muted)]">
                Loading Scratch Engine…
              </div>
            }
          >
            <LazyMathScratchEngine
              courseId={courseId}
              activeItemId={activeItemId}
              noHintsMode={noHintsMode}
              onCollapse={() => onChangeDrawer('none')}
              onUseResult={onUseScratchpadResult}
            />
          </Suspense>
        </div>
      )}

      {/* Docked Workbench Status & Tool Strip */}
      <div
        data-testid="cram-focus-utility-bar"
        className="h-11 px-4 sm:px-6 border-t border-[var(--border-subtle)] bg-[var(--surface-panel)]/85 flex items-center justify-between gap-3 shrink-0"
      >
        <div className="hidden sm:flex items-center gap-2 text-[11px] font-mono text-[var(--text-muted)] min-w-0 truncate">
          <span className="truncate">
            {noHintsMode
              ? 'No-Hints Exam · Scratchpad only'
              : isFocusSession
                ? contextStatusText || 'Focus Session Tools'
                : contextStatusText || 'Study Tools'}
          </span>
        </div>
        <div className="flex items-center gap-1.5 ml-auto">
          <button
            type="button"
            data-testid="cram-tool-calculator-btn"
            aria-pressed={activeDrawer === 'calculator'}
            onClick={() => toggle('calculator')}
            className={`h-7 px-2.5 rounded-md border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
              activeDrawer === 'calculator'
                ? 'bg-white/[0.12] border-[var(--border-strong)] text-white'
                : 'border-[var(--border-subtle)] bg-[var(--surface-canvas)]/55 text-[var(--text-secondary)] hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <Calculator className="w-3.5 h-3.5" style={{ color: 'var(--course-accent)' }} aria-hidden="true" />
            <span>Scratchpad</span>
          </button>
          {!noHintsMode && aiCoachEnabled && (
            <button
              type="button"
              data-testid="cram-tool-guide-btn"
              aria-pressed={activeDrawer === 'guide'}
              onClick={() => toggle('guide')}
              className={`h-7 px-2.5 rounded-md border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                activeDrawer === 'guide'
                  ? 'bg-white/[0.12] border-[var(--border-strong)] text-white'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-canvas)]/55 text-[var(--text-secondary)] hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" style={{ color: 'var(--course-accent)' }} aria-hidden="true" />
              <span>AI Guide</span>
            </button>
          )}
        </div>
      </div>

      {/* Slide-Over Drawer for AI Guide */}
      {!noHintsMode && activeDrawer === 'guide' && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-black/50 backdrop-blur-[1px]"
          onClick={() => onChangeDrawer('none')}
        >
          <aside
            role="dialog"
            aria-label="AI Guide"
            data-testid="cram-drawer-guide"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg h-full bg-[var(--surface-panel)] border-l border-[var(--border-strong)] shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="h-12 px-5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                <MessageSquare className="w-4 h-4" style={{ color: 'var(--course-accent)' }} aria-hidden="true" />
                <span>AI Guide</span>
              </div>
              <button
                type="button"
                onClick={() => onChangeDrawer('none')}
                aria-label="Close drawer"
                className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-white hover:bg-white/[0.07] transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-6">
              <CourseGuideInlineChat
                courseTitle={courseSpec.title}
                courseContextPrefix={courseContextPrefix}
                quickPrompts={quickPrompts}
                placeholder={chatPlaceholder}
                prefillRequest={guidePrefillRequest}
                onClose={() => onChangeDrawer('none')}
              />
            </div>
          </aside>
        </div>
      )}
    </>
  );
});
