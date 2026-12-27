import { memo, useMemo } from 'react';
import { ArrowRight, BookOpen, UploadCloud } from 'lucide-react';
import { usePlannerTopBarState } from '../../context/WorkbenchContext';
import type { CourseCatalogEntry, CourseId } from '../../types/course';
import { AppCourseConductor } from '../guide/AppCourseConductor';

interface ComingSoonCourseViewProps {
  course: CourseCatalogEntry;
  onSwitchCourse: (courseId: CourseId) => void;
}

export const ComingSoonCourseView = memo(function ComingSoonCourseView({
  course,
  onSwitchCourse,
}: ComingSoonCourseViewProps) {
  const { onStartQuickSprint } = usePlannerTopBarState();

  const quickPrompts = useMemo(
    () => [
      {
        label: `Outline ${course.shortTitle} exam priorities`,
        prompt: `Create a high-signal exam prep checklist for ${course.title} covering ${(course.plannedTopics ?? []).join('; ')}.`,
      },
      {
        label: 'Core theorems & traps',
        prompt: `What are the top 5 exam traps and must-know theorems in ${course.title}?`,
      },
      {
        label: 'Practice problem',
        prompt: `Give me one exam-style ${course.title} practice problem to solve right now and wait for my answer before showing the solution.`,
      },
    ],
    [course.plannedTopics, course.shortTitle, course.title]
  );

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-surface-canvas">
      <AppCourseConductor
        courseTitle={course.title}
        courseCode={course.courseCode}
        accentColor={course.accentColor}
        statusLine="Ready for lecture slides · Study Plan & Guide active"
        directiveText={`Start a focused ${course.shortTitle} study sprint or schedule your weekly exam blocks while preparing your slides.`}
        primaryActionLabel="Start 25m Focus"
        onPrimaryAction={() => onStartQuickSprint(25)}
        courseContextPrefix={`${course.title} (${course.courseCode})`}
        quickPrompts={quickPrompts}
        chatPlaceholder={`Ask your Guide about ${course.title} concepts, theorems, or exam prep...`}
      />

      <main
        data-testid={`coming-soon-course-${course.id}`}
        className="flex-1 min-h-0 overflow-y-auto px-6 py-10"
      >
        <div className="max-w-3xl mx-auto space-y-8">
          <header className="space-y-2 border-b border-subtle pb-6">
            <div className="flex items-center gap-2 text-xs font-mono text-ink-muted">
              <span
                aria-hidden="true"
                className="w-2.5 h-2.5 rounded-sm shrink-0"
                style={{ backgroundColor: course.accentColor }}
              />
              <span>{course.courseCode}</span>
              <span aria-hidden="true">·</span>
              <span>Interactive Math &amp; Theory Course</span>
            </div>
            <h1 className="text-2xl font-semibold text-ink-primary tracking-tight">
              {course.title}
            </h1>
            <p className="text-sm text-ink-muted leading-relaxed">{course.tagline}</p>
          </header>

          <section className="p-5 rounded-lg bg-surface-panel border border-subtle space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink-primary">
              <UploadCloud className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              <span>Ready for your lecture materials</span>
            </div>
            <p className="text-xs leading-relaxed text-ink-secondary">
              Drop your PDFs, problem sets, or syllabus notes in chat whenever you are ready. We
              will extract the core theorems, worked examples, interactive visualizers, and
              exam-trap checks into this course track just like Probability &amp; Stochastics.
            </p>
          </section>

          {course.plannedTopics && course.plannedTopics.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">Planned Syllabus Structure</h2>
              <ol className="space-y-2">
                {course.plannedTopics.map((topic, idx) => (
                  <li
                    key={topic}
                    className="p-3.5 rounded-md bg-surface-panel border border-subtle flex items-center gap-3 text-sm text-ink-secondary"
                  >
                    <span className="font-mono text-xs text-ink-muted tabular-nums">
                      0{idx + 1}.
                    </span>
                    <span>{topic}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onSwitchCourse('probability')}
              className="px-4 py-2 rounded-md bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white inline-flex items-center gap-2 whitespace-nowrap transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Study Probability &amp; Stochastics</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onSwitchCourse('ieee754')}
              className="px-4 py-2 rounded-md bg-surface-elevated hover:bg-surface-interactive border border-strong text-xs font-medium text-ink-primary whitespace-nowrap transition-colors"
            >
              Open IEEE Std 754-2019
            </button>
            <button
              type="button"
              onClick={() => onSwitchCourse('rust')}
              className="px-4 py-2 rounded-md bg-surface-elevated hover:bg-surface-interactive border border-strong text-xs font-medium text-ink-primary whitespace-nowrap transition-colors"
            >
              Back to Rust Language
            </button>
          </div>
        </div>
      </main>
    </div>
  );
});
