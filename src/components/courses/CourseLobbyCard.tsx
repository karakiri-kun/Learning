import { memo } from 'react';
import { ArrowRight, Code2, Cpu, Layers } from 'lucide-react';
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
}

/**
 * Calm Course Lobby shown when clicking into Rust or IEEE 754 from Home / Nav Rail,
 * orienting the learner ("Where you are · 1-Click Continue") before entering the 3-pane IDE.
 */
export const CourseLobbyCard = memo(function CourseLobbyCard({
  course,
  completedLessonsCount,
  totalLessonsCount,
  activeLessonNumber,
  activeLessonTitle,
  activeLessonSummary,
  onEnterCodeLab,
  onBrowseRoadmap,
}: CourseLobbyCardProps) {
  const pct = totalLessonsCount > 0 ? Math.round((completedLessonsCount / totalLessonsCount) * 100) : 0;
  const Icon = course.id === 'ieee754' ? Cpu : Code2;

  return (
    <main
      data-testid="course-lobby-view"
      className="flex-1 min-h-0 overflow-y-auto bg-[var(--surface-canvas)]"
    >
      <div className="max-w-3xl mx-auto px-5 sm:px-8 py-10 sm:py-14 space-y-6">
        <header className="space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-mono" style={{ color: course.accentColor }}>
            <Icon className="w-4 h-4" aria-hidden="true" />
            <span>{course.courseCode}</span>
          </div>
          <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-[var(--text-primary)]">
            {course.title}
          </h1>
          <p className="text-sm sm:text-[15px] text-[var(--text-secondary)] leading-relaxed">
            {course.tagline}
          </p>
        </header>

        {/* Course Progress Strip */}
        <div className="rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] p-4 sm:p-5 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-mono tabular-nums text-[var(--text-muted)]">
            <span>Course Progress</span>
            <span className="text-[var(--text-primary)]">
              {completedLessonsCount}/{totalLessonsCount} lessons verified ({pct}%)
            </span>
          </div>
          <div
            role="progressbar"
            aria-label={`${course.shortTitle} course progress`}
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

        {/* "Where You Are" Active Lesson Card */}
        <section
          aria-label="Current lesson"
          className="rounded-xl bg-[var(--surface-elevated)] border border-[var(--border-strong)] p-5 sm:p-6 space-y-4 shadow-lg"
        >
          <div className="space-y-1.5">
            <div className="text-xs font-mono uppercase tracking-wider text-[var(--text-muted)]">
              Where You Are · Lesson {activeLessonNumber} of {totalLessonsCount}
            </div>
            <h2 className="text-lg sm:text-xl font-semibold text-[var(--text-primary)] tracking-tight">
              {activeLessonTitle}
            </h2>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              {activeLessonSummary}
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap pt-1">
            <button
              type="button"
              data-testid="course-lobby-continue-btn"
              onClick={onEnterCodeLab}
              style={{ backgroundColor: course.accentColor, color: 'var(--course-accent-fg)' }}
              className="px-4 py-2.5 rounded-md text-xs sm:text-sm font-semibold hover:brightness-110 inline-flex items-center gap-1.5 whitespace-nowrap transition-all"
            >
              <span>Continue Lesson {activeLessonNumber} in Code Lab</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              data-testid="course-lobby-roadmap-btn"
              onClick={onBrowseRoadmap}
              className="px-3.5 py-2.5 rounded-md text-xs sm:text-sm font-medium text-[var(--text-secondary)] hover:text-white bg-white/[0.05] hover:bg-white/[0.1] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Layers className="w-4 h-4" aria-hidden="true" />
              <span>Browse All Lessons</span>
            </button>
          </div>
        </section>
      </div>
    </main>
  );
});
