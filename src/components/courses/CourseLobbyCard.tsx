import { memo, useMemo } from 'react';
import { ArrowRight, CheckCircle2, Code2 } from 'lucide-react';
import { getLessonTrack, getTrackBadgeLabel } from '../../data/lessonRegistry';
import { DEFAULT_LESSONS } from '../../data/curriculum';
import { useHasWorkbenchStore } from '../../context/activeGuideSlice';
import { useLessonPaneState } from '../../context/WorkbenchContext';
import type { CourseCatalogEntry } from '../../types/course';

interface CourseLobbyCardProps {
  course: CourseCatalogEntry;
  completedLessonsCount: number;
  totalLessonsCount: number;
  activeLessonNumber: number;
  activeLessonTitle: string;
  activeLessonSummary: string;
  onEnterCodeLab: () => void;
  onBrowseRoadmap: () => void;
  onOpenMastery?: () => void;
  onOpenReference?: () => void;
  onOpenPlanner?: () => void;
}

const StoreBackedLobbyShell = memo(function StoreBackedLobbyShell(props: CourseLobbyCardProps) {
  const pane = useLessonPaneState();
  return <CourseHomeLayout {...props} livePane={pane} />;
});

/**
 * Clean Course Home Shell for Rust, aligned with MathCourseHomeView.
 */
export const CourseLobbyCard = memo(function CourseLobbyCard(props: CourseLobbyCardProps) {
  const hasStore = useHasWorkbenchStore();
  if (hasStore) {
    return <StoreBackedLobbyShell {...props} />;
  }
  return <CourseHomeLayout {...props} livePane={null} />;
});

const CourseHomeLayout = memo(function CourseHomeLayout({
  course,
  completedLessonsCount,
  totalLessonsCount,
  activeLessonNumber,
  activeLessonTitle,
  activeLessonSummary,
  onEnterCodeLab,
  livePane,
}: CourseLobbyCardProps & {
  livePane: ReturnType<typeof useLessonPaneState> | null;
}) {
  const pct =
    totalLessonsCount > 0 ? Math.round((completedLessonsCount / totalLessonsCount) * 100) : 0;

  const lessons = livePane?.lessons ?? DEFAULT_LESSONS;
  const activeLesson = livePane?.lesson ?? lessons[0];
  const completedTaskSet = useMemo(
    () => new Set(livePane?.completedTaskIds ?? []),
    [livePane?.completedTaskIds]
  );

  const doneSteps = useMemo(
    () =>
      lessons.reduce(
        (sum, l) => sum + l.miniTasks.filter((t) => completedTaskSet.has(t.id)).length,
        0
      ),
    [completedTaskSet, lessons]
  );
  const hasAnyProgress = completedLessonsCount > 0 || doneSteps > 0;
  const activeTrackBadge = activeLesson
    ? getTrackBadgeLabel(getLessonTrack(activeLesson))
    : 'Track I · Core Types';

  return (
    <main
      data-testid="course-lobby-view"
      className="flex-1 min-h-0 overflow-y-auto bg-[var(--surface-canvas)]"
    >
      <div className="max-w-5xl mx-auto px-5 sm:px-8 py-6 sm:py-8 space-y-6">
        {/* Compartment 1: Calm Course Welcome Header */}
        <header className="rounded-xl bg-[var(--surface-panel)]/75 border border-[var(--border-subtle)] overflow-hidden">
          <div className="px-6 py-3 border-b border-[var(--border-subtle)] bg-white/[0.02] flex items-center justify-between gap-x-3 gap-y-1 flex-wrap text-xs font-mono">
            <div className="flex items-center flex-wrap gap-x-2 gap-y-1 min-w-0">
              <Code2 className="w-3.5 h-3.5 shrink-0" style={{ color: course.accentColor }} aria-hidden="true" />
              <span
                className="font-semibold whitespace-nowrap shrink-0"
                style={{ color: course.accentColor }}
              >
                {course.courseCode}
              </span>
              <span aria-hidden="true" className="text-white/25">·</span>
              <span className="text-[var(--text-secondary)]">
                {totalLessonsCount} Lessons · Real Rust Compiler
              </span>
            </div>
            {hasAnyProgress && (
              <span className="text-[var(--text-muted)] tabular-nums shrink-0">
                {completedLessonsCount} of {totalLessonsCount} lessons completed
              </span>
            )}
          </div>

          <div className="p-6 space-y-5">
            <div className="space-y-2">
              <h1 className="text-2xl sm:text-[26px] font-semibold tracking-tight text-[var(--text-primary)] text-balance">
                {course.title}
              </h1>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-3xl">
                {course.tagline}
              </p>
            </div>

            {hasAnyProgress && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono text-[var(--text-muted)] tabular-nums">
                  <span>Progress</span>
                  <span className="text-[var(--text-primary)] font-medium">{pct}%</span>
                </div>
                <div
                  role="progressbar"
                  aria-label={`${course.shortTitle} progress`}
                  aria-valuenow={pct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="h-2 rounded-full bg-white/[0.07] overflow-hidden"
                >
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${pct}%`, backgroundColor: course.accentColor }}
                  />
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Compartment 2: Current Lesson Focus + Lab Overview */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <section
            aria-label="Current lesson"
            className="lg:col-span-7 rounded-xl bg-[var(--surface-panel)]/85 border border-[var(--border-subtle)] overflow-hidden flex flex-col justify-between"
          >
            <div className="px-6 py-3 border-b border-[var(--border-subtle)] bg-white/[0.02] flex items-center justify-between gap-x-2 gap-y-1 flex-wrap text-xs font-mono">
              <span className="font-semibold whitespace-nowrap" style={{ color: course.accentColor }}>
                {hasAnyProgress
                  ? `Where You Are · Lesson ${activeLessonNumber} of ${totalLessonsCount}`
                  : `Start Here · Lesson ${activeLessonNumber} of ${totalLessonsCount}`}
              </span>
              <span className="text-[var(--text-muted)] whitespace-nowrap">{activeTrackBadge}</span>
            </div>

            <div className="p-6 flex-1 flex flex-col justify-between gap-5">
              <div className="space-y-2">
                <h2 className="text-lg sm:text-xl font-semibold text-[var(--text-primary)] tracking-tight">
                  {activeLessonTitle}
                </h2>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  {activeLessonSummary}
                </p>
              </div>

              <div>
                <button
                  type="button"
                  data-testid="course-lobby-continue-btn"
                  onClick={onEnterCodeLab}
                  style={{ backgroundColor: course.accentColor, color: 'var(--course-accent-fg)' }}
                  className="tactile-primary px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold hover:brightness-110 inline-flex items-center gap-2 whitespace-nowrap transition-all"
                >
                  <span>
                    {hasAnyProgress
                      ? `Continue Lesson ${activeLessonNumber}`
                      : `Start Lesson ${activeLessonNumber}`}
                  </span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </section>

          <section
            aria-label="How this lab works"
            className="lg:col-span-5 rounded-xl bg-[var(--surface-panel)]/75 border border-[var(--border-subtle)] overflow-hidden flex flex-col justify-between"
          >
            <div className="px-5 py-3 border-b border-[var(--border-subtle)] bg-white/[0.02] text-xs font-mono uppercase tracking-wider text-[var(--text-muted)]">
              How This Lab Works
            </div>

            <div className="p-5 flex-1 flex flex-col justify-center gap-3 text-xs text-[var(--text-secondary)] leading-relaxed">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" style={{ color: course.accentColor }} aria-hidden="true" />
                <span>Edit and compile real Rust programs right next to each lesson.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" style={{ color: course.accentColor }} aria-hidden="true" />
                <span>Test your mental model with short Predict and Debugging drills.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" style={{ color: course.accentColor }} aria-hidden="true" />
                <span>Browse the full Roadmap or Rust Reference anytime inside the lab.</span>
              </div>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
});
