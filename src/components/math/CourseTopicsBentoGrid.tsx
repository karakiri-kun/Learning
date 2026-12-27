import { memo, useEffect, useRef, useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, ChevronDown, Compass, Database, FileText, Flame, Lock, Timer } from 'lucide-react';
import type { MathModuleSpec } from '../../types/course';
import { TopicSpecimenArt } from './TopicSpecimenArt';
import {
  resolveSymmetricalColumns,
  SymmetricalCardGrid,
  SymmetricalCardGridItem,
} from '../ui/SymmetricalCardGrid';

interface CourseToolAction {
  id: string;
  label: string;
  testId: string;
  icon: typeof Timer;
  iconClassName?: string;
  useCourseAccent?: boolean;
  onClick: () => void;
}

export interface CourseTopicCardData {
  module: MathModuleSpec;
  done: number;
  total: number;
  pct: number;
  isComplete: boolean;
  isUnlocked: boolean;
  unlockAfterNumber: number | null;
  lessonVisited?: boolean;
  lessonUpdated?: boolean;
}

interface CourseTopicsBentoGridProps {
  mode: 'onboarding' | 'returning' | 'completed';
  heading: string;
  topics: CourseTopicCardData[];
  showCramLink: boolean;
  showBankLink: boolean;
  primaryContinueModuleId: string | null;
  onLaunchTopic: (module: MathModuleSpec) => void;
  onOpenLesson?: (module: MathModuleSpec, options?: { restartFromStart?: boolean }) => void;
  onOpenCram: () => void;
  onOpenBank: () => void;
  onOpenCustomGermanReader?: () => void;
  onOpenPlacementDiagnostic?: () => void;
  onOpenFormulaSheet?: () => void;
  onOpenTimedExam?: () => void;
}

export const CourseTopicsBentoGrid = memo(function CourseTopicsBentoGrid({
  mode,
  heading,
  topics,
  showCramLink,
  showBankLink,
  primaryContinueModuleId,
  onLaunchTopic,
  onOpenLesson,
  onOpenCram,
  onOpenBank,
  onOpenCustomGermanReader,
  onOpenPlacementDiagnostic,
  onOpenFormulaSheet,
  onOpenTimedExam,
}: CourseTopicsBentoGridProps) {
  const topicGridCols = resolveSymmetricalColumns(topics.length);
  const [toolsMenuOpen, setToolsMenuOpen] = useState(false);
  const toolsMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!toolsMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setToolsMenuOpen(false);
    };
    const handlePointerDown = (event: MouseEvent) => {
      if (toolsMenuRef.current && !toolsMenuRef.current.contains(event.target as Node)) {
        setToolsMenuOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [toolsMenuOpen]);

  const placementTool: CourseToolAction | null = onOpenPlacementDiagnostic
    ? {
        id: 'placement',
        label: '5-Min Placement',
        testId: 'adaptive-placement-btn',
        icon: Compass,
        useCourseAccent: true,
        onClick: onOpenPlacementDiagnostic,
      }
    : null;

  const timedExamTool: CourseToolAction | null = onOpenTimedExam
    ? {
        id: 'timed-exam',
        label: 'Timed Exam',
        testId: 'timed-exam-btn',
        icon: Timer,
        useCourseAccent: true,
        onClick: onOpenTimedExam,
      }
    : null;

  const primaryTool: CourseToolAction | null =
    mode === 'onboarding' ? placementTool : timedExamTool ?? placementTool;

  const secondaryTools: CourseToolAction[] = [];
  if (onOpenFormulaSheet) {
    secondaryTools.push({
      id: 'formula-sheet',
      label: 'Formula Sheet',
      testId: 'formula-sheet-btn',
      icon: FileText,
      useCourseAccent: true,
      onClick: onOpenFormulaSheet,
    });
  }
  if (showBankLink) {
    secondaryTools.push({
      id: 'practice-bank',
      label: 'Practice Bank',
      testId: 'math-tab-bank',
      icon: Database,
      onClick: onOpenBank,
    });
  }
  if (showCramLink) {
    secondaryTools.push({
      id: 'cram',
      label: '1-Day Cram',
      testId: 'math-tab-cram',
      icon: Flame,
      iconClassName: 'text-tone-ok',
      onClick: onOpenCram,
    });
  }
  if (onOpenCustomGermanReader) {
    secondaryTools.push({
      id: 'custom-german-reader',
      label: 'Custom Reader & Shadowing',
      testId: 'german-custom-reader-btn',
      icon: BookOpen,
      useCourseAccent: true,
      onClick: onOpenCustomGermanReader,
    });
  }
  if (timedExamTool && primaryTool?.id !== timedExamTool.id) {
    secondaryTools.push(timedExamTool);
  }
  if (placementTool && primaryTool?.id !== placementTool.id) {
    secondaryTools.push(placementTool);
  }

  const PrimaryToolIcon = primaryTool?.icon;

  return (
    <section aria-label="Course topics" className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-ink-primary">
          {heading}
        </h1>

        {(primaryTool || secondaryTools.length > 0) && (
          <div className="flex items-center gap-2.5 flex-wrap">
            {primaryTool && PrimaryToolIcon && (
              <button
                type="button"
                data-testid={primaryTool.testId}
                onClick={primaryTool.onClick}
                className="text-xs font-medium text-ink-secondary hover:text-ink-primary inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-subtle bg-surface-elevated hover:border-strong transition-colors whitespace-nowrap cursor-pointer"
              >
                <PrimaryToolIcon
                  className={`w-3.5 h-3.5 ${primaryTool.iconClassName ?? ''}`}
                  style={primaryTool.useCourseAccent ? { color: 'var(--course-accent)' } : undefined}
                  aria-hidden="true"
                />
                <span>{primaryTool.label}</span>
              </button>
            )}

            {secondaryTools.length > 0 && (
              <div ref={toolsMenuRef} className="relative">
                <button
                  type="button"
                  data-testid="course-tools-menu-btn"
                  aria-haspopup="menu"
                  aria-expanded={toolsMenuOpen}
                  onClick={() => setToolsMenuOpen((prev) => !prev)}
                  className="text-xs font-medium text-ink-secondary hover:text-ink-primary inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-subtle bg-surface-elevated hover:border-strong transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>Course Tools</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform ${toolsMenuOpen ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>

                {toolsMenuOpen && (
                  <div
                    role="menu"
                    aria-label="Course tools"
                    className="absolute right-0 mt-1.5 z-30 min-w-52 rounded-xl border border-subtle bg-surface-overlay shadow-xl py-1.5 backdrop-blur-md"
                  >
                    {secondaryTools.map((tool) => {
                      const ToolIcon = tool.icon;
                      return (
                        <button
                          key={tool.id}
                          type="button"
                          role="menuitem"
                          data-testid={tool.testId}
                          onClick={() => {
                            setToolsMenuOpen(false);
                            tool.onClick();
                          }}
                          className="w-full px-3 py-2 text-left text-xs font-medium text-ink-secondary hover:text-ink-primary hover:bg-surface-elevated inline-flex items-center gap-2 transition-colors cursor-pointer"
                        >
                          <ToolIcon
                            className={`w-3.5 h-3.5 shrink-0 ${tool.iconClassName ?? ''}`}
                            style={tool.useCourseAccent ? { color: 'var(--course-accent)' } : undefined}
                            aria-hidden="true"
                          />
                          <span>{tool.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <SymmetricalCardGrid
        itemCount={topics.length}
        testId="course-topics-bento-grid"
      >
        {topics.map(({ module: mod, done, total, pct, isComplete, isUnlocked, unlockAfterNumber, lessonVisited, lessonUpdated }) => {
          const isActiveTopic = isUnlocked && mod.id === primaryContinueModuleId;
          const showLessonShortcut = Boolean(isUnlocked && (done > 0 || lessonVisited) && onOpenLesson);

          return (
            <SymmetricalCardGridItem key={mod.id} cols={topicGridCols}>
              <div
                style={
                  isActiveTopic
                    ? { borderColor: 'color-mix(in srgb, var(--course-accent) 45%, transparent)' }
                    : undefined
                }
                className={`w-full h-full group rounded-2xl border p-3.5 sm:p-4 flex flex-col justify-between gap-3.5 transition-colors ${
                  isUnlocked
                    ? 'bg-surface-panel hover:bg-surface-elevated border-subtle hover:border-strong'
                    : 'bg-surface-canvas/70 border-subtle'
                }`}
              >
                <button
                  type="button"
                  disabled={!isUnlocked}
                  data-testid={
                    isActiveTopic
                      ? 'math-module-continue-btn'
                      : `course-topic-card-${mod.id}`
                  }
                  onClick={() => {
                    if (isUnlocked) onLaunchTopic(mod);
                  }}
                  className={`w-full text-left flex flex-col gap-3.5 flex-1 ${
                    isUnlocked ? 'cursor-pointer' : 'cursor-not-allowed'
                  }`}
                >
                  <div data-testid={`course-topic-specimen-${mod.id}`}>
                    <TopicSpecimenArt
                      kind={mod.visualizerKind}
                      moduleId={mod.id}
                      variant="card"
                      locked={!isUnlocked}
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-baseline gap-2 min-w-0">
                        <span
                          className="text-xs font-mono font-semibold tabular-nums shrink-0"
                          style={{
                            color: isComplete
                              ? 'var(--tone-ok)'
                              : isUnlocked
                                ? 'var(--course-accent)'
                                : 'var(--text-muted)',
                          }}
                        >
                          {String(mod.number).padStart(2, '0')}
                        </span>
                        <span
                          className={`text-sm font-semibold truncate ${
                            isUnlocked
                              ? 'text-ink-primary'
                              : 'text-ink-secondary'
                          }`}
                        >
                          {mod.shortTitle}
                        </span>
                      </div>

                      {isComplete ? (
                        <CheckCircle2
                          className="w-4 h-4 text-tone-ok shrink-0"
                          aria-hidden="true"
                        />
                      ) : isUnlocked ? (
                        <ArrowRight
                          className="w-3.5 h-3.5 text-ink-muted group-hover:text-ink-primary group-hover:translate-x-0.5 shrink-0 transition-all"
                          aria-hidden="true"
                        />
                      ) : (
                        <Lock
                          className="w-3.5 h-3.5 text-ink-muted shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </div>

                    <p
                      className={`text-xs truncate tabular-nums ${
                        isUnlocked
                          ? 'text-ink-secondary'
                          : 'text-ink-muted'
                      }`}
                    >
                      {isComplete
                        ? 'Completed · Ready to review'
                        : isUnlocked
                          ? done === 0
                            ? mod.number === 1
                              ? `Starts from the basics · Lesson + ${total} steps`
                              : `${mod.weekLabel ? `${mod.weekLabel} · ` : ''}Lesson + ${total} steps`
                            : `${mod.weekLabel ? `${mod.weekLabel} · ` : ''}${total} steps`
                          : `Unlock after Topic ${unlockAfterNumber ?? Math.max(1, mod.number - 1)}`}
                    </p>
                  </div>
                </button>

                <div
                  data-testid={`course-topic-footer-${mod.id}`}
                  className="space-y-1.5 pt-1"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-ink-muted tabular-nums">
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <span>
                        {done}/{total}
                      </span>
                      {isActiveTopic && done > 0 && (
                        <span
                          data-testid={`course-topic-active-indicator-${mod.id}`}
                          className="inline-flex items-center gap-1 text-ink-secondary"
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: 'var(--course-accent)' }}
                            aria-hidden="true"
                          />
                          <span>Active</span>
                        </span>
                      )}
                    </span>
                    <span className="inline-flex items-center gap-2 shrink-0">
                      {showLessonShortcut && (
                        <button
                          type="button"
                          data-testid={`topic-open-lesson-${mod.id}`}
                          onClick={() =>
                            onOpenLesson?.(mod, { restartFromStart: Boolean(lessonUpdated) })
                          }
                          className={`inline-flex items-center gap-1 font-sans font-medium transition-colors cursor-pointer ${
                            lessonUpdated
                              ? 'text-tone-info hover:underline'
                              : 'text-ink-secondary hover:text-ink-primary'
                          }`}
                        >
                          <BookOpen className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>{lessonUpdated ? 'Updated Lesson' : 'Lesson'}</span>
                        </button>
                      )}
                      {!isUnlocked ? (
                        <span>Locked</span>
                      ) : done > 0 ? (
                        <span>{pct}%</span>
                      ) : isActiveTopic ? (
                        <span
                          data-testid={`course-topic-active-indicator-${mod.id}`}
                          className="inline-flex items-center gap-1 text-ink-secondary"
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: 'var(--course-accent)' }}
                            aria-hidden="true"
                          />
                          <span>Active</span>
                        </span>
                      ) : (
                        <span>Not started</span>
                      )}
                    </span>
                  </div>
                  <div className="h-1 rounded-full bg-white/[0.06] overflow-hidden">
                    {done > 0 && (
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: isComplete ? 'var(--tone-ok)' : 'var(--course-accent)',
                        }}
                      />
                    )}
                  </div>
                </div>
              </div>
            </SymmetricalCardGridItem>
          );
        })}
      </SymmetricalCardGrid>
    </section>
  );
});
