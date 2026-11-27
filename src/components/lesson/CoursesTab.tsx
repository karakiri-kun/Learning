import { memo, useMemo } from 'react';
import { ArrowRight, CheckCircle2, Circle } from 'lucide-react';
import { normalizeRustCacheKey } from '../../utils/codeCacheKey';
import type { LessonSpec } from '../../types/workbench';

interface CoursesTabProps {
  lesson: LessonSpec;
  lessons: LessonSpec[];
  completedLessons: number[];
  completedTaskIds: string[];
  codeByLesson: Record<number, string>;
  errorCountsByLesson: Record<number, Record<string, number>>;
  onSelectLessonFromList: (lessonId: number) => void;
  onPrefetchLesson?: (lessonId: number) => void;
  onToggleLessonComplete: (lessonId: number) => void;
  onOpenMastery: () => void;
}

export const CoursesTab = memo(function CoursesTab({
  lesson,
  lessons,
  completedLessons,
  completedTaskIds,
  codeByLesson,
  errorCountsByLesson,
  onSelectLessonFromList,
  onPrefetchLesson,
  onToggleLessonComplete,
  onOpenMastery,
}: CoursesTabProps) {
  const totalPracticeTasks = useMemo(
    () => lessons.reduce((sum, item) => sum + item.miniTasks.length, 0),
    [lessons]
  );

  const completedPracticeTasks = useMemo(
    () =>
      lessons.reduce(
        (sum, item) =>
          sum + item.miniTasks.filter((t) => completedTaskIds.includes(t.id)).length,
        0
      ),
    [lessons, completedTaskIds]
  );

  const courseProgressPct =
    lessons.length > 0 ? Math.round((completedLessons.length / lessons.length) * 100) : 0;

  const nextIncompleteLesson = useMemo(
    () => lessons.find((item) => !completedLessons.includes(item.id)) ?? null,
    [lessons, completedLessons]
  );

  return (
    <div className="space-y-5">
      {/* Course Overview Card */}
      <section
        aria-labelledby="course-overview-heading"
        className="p-3.5 rounded-md bg-[#1B1E25] border border-[#2A2E38] space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono text-[#E05A2B]">
            Course Track · Rust Reference Ch. 8 &amp; 10
          </span>
          <span className="text-[11px] font-mono tabular-nums text-[#9CA3AF]">
            {courseProgressPct}%
          </span>
        </div>

        <div>
          <h1
            id="course-overview-heading"
            className="text-base font-semibold text-[#F5F7FA] tracking-tight"
          >
            Rust Types, Casts &amp; Operators
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-[#9CA3AF]">
            Master foundational Rust types, explicit `as` casts, and comparison &amp; logical operators step by step with real rustc feedback.
          </p>
        </div>

        <div className="space-y-1.5 pt-0.5">
          <div
            role="progressbar"
            aria-valuenow={courseProgressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Course lesson completion"
            className="h-1.5 w-full rounded-full bg-[#111214] border border-[#24272E] overflow-hidden"
          >
            <div
              className={`h-full transition-all duration-300 ${
                courseProgressPct === 100 ? 'bg-emerald-500' : 'bg-[#E05A2B]'
              }`}
              style={{ width: `${courseProgressPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#8B92A0]">
            <span>
              {completedLessons.length}/{lessons.length} lessons completed
            </span>
            <span>
              {completedPracticeTasks}/{totalPracticeTasks} practice steps
            </span>
          </div>
        </div>
      </section>

      {/* Interactive Lesson List */}
      <nav aria-label="Course lesson list" className="space-y-2.5">
        {lessons.map((item) => {
          const isActive = item.id === lesson.id;
          const isDone = completedLessons.includes(item.id);
          const doneSteps = item.miniTasks.filter((t) =>
            completedTaskIds.includes(t.id)
          ).length;
          const savedCode = codeByLesson[item.id];
          const isModified =
            typeof savedCode === 'string' &&
            normalizeRustCacheKey(savedCode) !== normalizeRustCacheKey(item.starterCode);
          const topErrorEntry = Object.entries(errorCountsByLesson[item.id] ?? {})
            .filter(([, count]) => count > 0)
            .sort((a, b) => b[1] - a[1])[0];

          return (
            <div
              key={item.id}
              className={`rounded-md border transition-colors ${
                isActive
                  ? 'bg-[#20242D] border-[#E05A2B]/65'
                  : 'bg-[#1A1C22] border-[#292D36] hover:bg-[#1E2129] hover:border-[#3A404F]'
              }`}
            >
              <div className="flex items-start gap-1">
                <button
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => onSelectLessonFromList(item.id)}
                  onPointerEnter={() => onPrefetchLesson?.(item.id)}
                  onFocus={() => onPrefetchLesson?.(item.id)}
                  className="flex-1 min-w-0 text-left p-3.5 pr-2 focus-visible:outline-2 focus-visible:outline-[#E05A2B] rounded-l-md"
                >
                  <div className="flex items-center gap-2 text-[11px] font-mono mb-1 flex-wrap">
                    <span className="text-[#E05A2B] tabular-nums">
                      0{item.id}.
                    </span>
                    <span className="text-[#8B92A0] truncate">
                      Ref {item.sections.join(', ')}
                    </span>
                    {isActive && (
                      <>
                        <span aria-hidden="true" className="text-[#525866]">
                          ·
                        </span>
                        <span className="text-[#F3A683]">Current</span>
                      </>
                    )}
                    {isModified && (
                      <>
                        <span aria-hidden="true" className="text-[#525866]">
                          ·
                        </span>
                        <span className="text-sky-300/90">Edited</span>
                      </>
                    )}
                  </div>

                  <div className="text-[14px] font-semibold text-[#F3F4F6] leading-snug">
                    {item.title}
                  </div>

                  <p className="mt-1.5 text-xs leading-relaxed text-[#9CA3AF] line-clamp-2">
                    {item.summary}
                  </p>

                  <div className="mt-2.5 pt-2 border-t border-[#252933] flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={
                          doneSteps === item.miniTasks.length
                            ? 'text-emerald-400'
                            : 'text-[#8B92A0]'
                        }
                      >
                        {doneSteps}/{item.miniTasks.length} steps
                      </span>
                      {topErrorEntry && (
                        <span className="text-[#F3A683] truncate">
                          · {topErrorEntry[0]} ×{topErrorEntry[1]}
                        </span>
                      )}
                    </div>
                    <span className="text-[#C4C9D4] flex items-center gap-1 shrink-0">
                      <span>{isActive ? 'Open lesson' : 'Start lesson'}</span>
                      <ArrowRight className="w-3 h-3 text-[#E05A2B]" aria-hidden="true" />
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleLessonComplete(item.id)}
                  aria-pressed={isDone}
                  aria-label={
                    isDone
                      ? `Mark Lesson ${item.id} (${item.shortLabel}) incomplete`
                      : `Mark Lesson ${item.id} (${item.shortLabel}) complete`
                  }
                  title={isDone ? 'Mark incomplete' : 'Mark complete'}
                  className="mt-3 mr-2.5 p-1.5 rounded-[4px] text-[#525866] hover:text-emerald-400 hover:bg-[#252933] transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
                >
                  {isDone ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                  ) : (
                    <Circle className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </nav>

      {nextIncompleteLesson && nextIncompleteLesson.id !== lesson.id ? (
        <div className="pt-2 border-t border-[#24272E]">
          <button
            type="button"
            onClick={() => onSelectLessonFromList(nextIncompleteLesson.id)}
            onPointerEnter={() => onPrefetchLesson?.(nextIncompleteLesson.id)}
            onFocus={() => onPrefetchLesson?.(nextIncompleteLesson.id)}
            className="w-full px-3.5 py-2.5 text-xs font-semibold text-[#F3F4F6] bg-[#20242D] hover:bg-[#2A2F3B] border border-[#323745] rounded-md transition-colors flex items-center justify-between gap-2 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
          >
            <span>
              Resume Lesson {nextIncompleteLesson.id}: {nextIncompleteLesson.shortLabel}
            </span>
            <ArrowRight className="w-4 h-4 text-[#E05A2B] shrink-0" aria-hidden="true" />
          </button>
        </div>
      ) : completedLessons.length === lessons.length ? (
        <div className="pt-2 border-t border-[#24272E]">
          <button
            type="button"
            onClick={onOpenMastery}
            className="w-full px-3.5 py-2.5 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] rounded-md transition-colors flex items-center justify-between gap-2 focus-visible:outline-2 focus-visible:outline-[#F38C63]"
          >
            <span>All {lessons.length} lessons complete — Open Mastery &amp; Sprints</span>
            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </div>
  );
});
